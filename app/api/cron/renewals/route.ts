import { NextRequest, NextResponse } from 'next/server';
import { REMINDER_STAGES, sendRenewalReminders } from '@/lib/renewals';

/**
 * Daily trigger for the renewal notices.
 *
 * Called once a day by n8n, which already runs the other daily jobs on
 * this server. Each stage matches a single calendar day, so running
 * once a day reaches every student exactly once; running twice is
 * caught by the audit-log check rather than by luck.
 *
 * `?dry=1` reports who would be emailed and sends nothing. Worth using
 * the first time — there are 239 lapsed students in this table and a
 * live Resend key.
 */
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;

  // Fail closed. An unprotected endpoint that emails hundreds of
  // customers is worse than one that does not run: a missing variable
  // is noticed when no reminders arrive, a public one is noticed when
  // someone has sent the list a few thousand emails.
  if (!secret) {
    console.error('[cron/renewals] CRON_SECRET is not set — refusing to run');
    return NextResponse.json(
      { ok: false, error: 'not_configured' },
      { status: 503 }
    );
  }

  const given =
    req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ??
    req.headers.get('x-cron-secret');

  if (given !== secret) {
    return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  }

  const dryRun = req.nextUrl.searchParams.get('dry') === '1';

  const results = [];
  for (const stage of REMINDER_STAGES) {
    results.push(await sendRenewalReminders(stage, { dryRun }));
  }

  return NextResponse.json({ ok: true, dryRun, results });
}
