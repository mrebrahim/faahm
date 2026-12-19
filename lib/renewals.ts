/**
 * Renewal reminders.
 *
 * A course now buys a year, and before this nothing told the student
 * the year was ending. They opened a lesson one ordinary day and found
 * themselves outside it. 239 students are already in that position and
 * about 30 more join them every month, which is both a support problem
 * and the cheapest renewal list فاهم has — these are people who already
 * paid once.
 *
 * Two notices: fourteen days out, and two. Fourteen is far enough to
 * act on without being forgettable; two catches whoever meant to and
 * didn't.
 *
 * One email per student per stage, not one per course. A student with
 * the bundle has three enrolments ending the same day and does not
 * need three identical emails on the same morning.
 */

import { createServiceClient } from '@/lib/supabase/server';
import { emailLayout, escapeHtml, sendEmail } from '@/lib/email';
import { CANONICAL_URL } from '@/lib/constants';
import { productForCourseSlug, checkoutHrefFor, AI_BUNDLE } from '@/lib/catalog';

/** Days before expiry that a notice goes out. */
export const REMINDER_STAGES = [14, 2] as const;
export type ReminderStage = (typeof REMINDER_STAGES)[number];

/**
 * Reminders are logged to admin_audit_log rather than a table of their
 * own. It already records things that happened to a student's account,
 * the row is the thing that makes a second send impossible, and adding
 * a table would have meant a migration run by hand before any reminder
 * could go out at all.
 */
const AUDIT_ACTION = 'renewal_reminder_sent';

type ExpiringRow = {
  id: string;
  user_id: string;
  expires_at: string;
  courses: { slug: string; title_ar: string } | null;
};

export type ReminderOutcome = {
  stage: ReminderStage;
  students: number;
  sent: number;
  skippedAlreadySent: number;
  skippedNoEmail: number;
  failed: number;
  previews?: { email: string; courses: string[]; expiresOn: string }[];
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('ar-EG', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Where to send someone who wants to carry on. A single course points
 * at that course's checkout; several at once means the bundle is both
 * cheaper and what they already have.
 */
function renewalUrl(slugs: string[]): string {
  if (slugs.length === 1) {
    const product = productForCourseSlug(slugs[0]);
    if (product) return CANONICAL_URL + checkoutHrefFor(product);
  }
  return CANONICAL_URL + checkoutHrefFor(AI_BUNDLE);
}

function buildEmail(args: {
  courseTitles: string[];
  expiresOn: string;
  daysLeft: number;
  url: string;
}): { subject: string; html: string } {
  const many = args.courseTitles.length > 1;
  const list = args.courseTitles
    .map((t) => `<li style="margin:4px 0;">${escapeHtml(t)}</li>`)
    .join('');

  const subject =
    args.daysLeft <= 2
      ? many
        ? 'كورساتك في فاهم بيخلصوا بعد يومين'
        : 'كورسك في فاهم بيخلص بعد يومين'
      : many
        ? `كورساتك في فاهم بيخلصوا بعد ${args.daysLeft} يوم`
        : `كورسك في فاهم بيخلص بعد ${args.daysLeft} يوم`;

  const body = `
    <p style="margin:0 0 12px;">
      ${many ? 'سنة وصولك للكورسات دي' : 'سنة وصولك للكورس ده'}
      بتخلص يوم <strong>${escapeHtml(args.expiresOn)}</strong>:
    </p>
    <ul style="margin:0 0 16px; padding-inline-start:20px;">${list}</ul>
    <p style="margin:0 0 12px;">
      مفيش أي خصم تلقائي، ومحدش هياخد منك فلوس من غير ما تطلب انت.
      لو مش هتجدّد، مش محتاج تعمل حاجة.
    </p>
    <p style="margin:0 0 12px;">
      ولو حابب تكمّل: <strong>لو جدّدت قبل ما سنتك تخلص، الأيام
      الباقية بتتضاف لسنتك الجديدة</strong> — مش هتخسر يوم واحد.
    </p>`;

  return {
    subject,
    html: emailLayout({
      heading: subject,
      body,
      ctaLabel: 'جدّد دلوقتي',
      ctaUrl: args.url,
      footer: 'لو عندك أي سؤال، رد على الإيميل ده على طول.',
    }),
  };
}

/**
 * Run one stage. `dryRun` reports exactly who would be emailed and
 * writes nothing — the first run against 239 lapsed students and a
 * live Resend key is not the moment to find out the query was wrong.
 */
export async function sendRenewalReminders(
  stage: ReminderStage,
  opts: { dryRun?: boolean } = {}
): Promise<ReminderOutcome> {
  const service = createServiceClient();

  // Exactly that day, not "within N days" — a range would re-send to
  // the same student every morning until the date passed.
  const target = new Date();
  target.setDate(target.getDate() + stage);
  const dayStart = new Date(target);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(target);
  dayEnd.setHours(23, 59, 59, 999);

  const { data, error } = await service
    .from('enrollments')
    .select('id, user_id, expires_at, courses ( slug, title_ar )')
    .gte('expires_at', dayStart.toISOString())
    .lte('expires_at', dayEnd.toISOString());

  if (error) {
    console.error('[renewals] query failed', error.message);
    return {
      stage,
      students: 0,
      sent: 0,
      skippedAlreadySent: 0,
      skippedNoEmail: 0,
      failed: 1,
    };
  }

  const rows = (data ?? []) as unknown as ExpiringRow[];

  // One email per student, listing everything of theirs that ends.
  const byUser = new Map<string, ExpiringRow[]>();
  for (const row of rows) {
    const list = byUser.get(row.user_id) ?? [];
    list.push(row);
    byUser.set(row.user_id, list);
  }

  const outcome: ReminderOutcome = {
    stage,
    students: byUser.size,
    sent: 0,
    skippedAlreadySent: 0,
    skippedNoEmail: 0,
    failed: 0,
    ...(opts.dryRun ? { previews: [] } : {}),
  };

  for (const [userId, userRows] of byUser) {
    // Already told, at this stage, about this enrolment.
    const { data: already } = await service
      .from('admin_audit_log')
      .select('id')
      .eq('action', AUDIT_ACTION)
      .eq('resource_id', userRows[0].id)
      .contains('metadata', { stage })
      .limit(1);

    if (already && already.length) {
      outcome.skippedAlreadySent += 1;
      continue;
    }

    const { data: authUser } = await service.auth.admin.getUserById(userId);
    const email = authUser?.user?.email;
    if (!email) {
      outcome.skippedNoEmail += 1;
      continue;
    }

    const titles = userRows.map((r) => r.courses?.title_ar || r.courses?.slug || 'كورس');
    const slugs = userRows.map((r) => r.courses?.slug).filter(Boolean) as string[];
    const expiresOn = formatDate(userRows[0].expires_at);

    if (opts.dryRun) {
      outcome.previews?.push({ email, courses: titles, expiresOn });
      continue;
    }

    const { subject, html } = buildEmail({
      courseTitles: titles,
      expiresOn,
      daysLeft: stage,
      url: renewalUrl(slugs),
    });

    const result = await sendEmail({ to: email, subject, html });
    if (!result.sent) {
      outcome.failed += 1;
      continue;
    }
    outcome.sent += 1;

    // Logged per enrolment, so a student who buys another course later
    // still gets a notice when that one ends.
    await service.from('admin_audit_log').insert(
      userRows.map((r) => ({
        user_id: userId,
        user_email: email,
        action: AUDIT_ACTION,
        resource_type: 'enrollment',
        resource_id: r.id,
        result: 'sent',
        metadata: { stage, expires_at: r.expires_at, course: r.courses?.slug },
      }))
    );
  }

  return outcome;
}
