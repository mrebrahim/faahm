import type Stripe from 'stripe';
import { createServiceClient } from '@/lib/supabase/server';
import { CANONICAL_URL } from '@/lib/constants';
import { emailLayout, escapeHtml, sendEmail } from '@/lib/email';
import { productById, isMembership, type PurchasableProduct } from '@/lib/catalog';
import { grantAiLabMembership, tierForProduct } from '@/lib/ai-lab';
import { recordCouponRedemption } from '@/lib/course-coupons';

/**
 * Fulfilment for one-off course purchases.
 *
 * A purchase is nothing more than a permanent `enrollments` row —
 * `canAccessCourse` already treats an enrollment as a key to a single
 * course, so buying and being hand-granted by an admin land in exactly
 * the same place. No new access path, no second thing to keep in sync.
 *
 * Everything here is idempotent. Stripe retries a webhook until it gets
 * a 2xx, so this WILL be called twice for the same payment; running it
 * twice must not double-charge the ledger or duplicate the receipt.
 */

export type GrantResult = {
  granted: string[];
  /** Slugs we could not resolve to a course row. */
  missing: string[];
  /** False when the payment was already recorded — a webhook replay. */
  firstTime: boolean;
};

/**
 * Unlock a product's courses for a user, permanently, and write the
 * matching payments row.
 *
 * `gatewayOrderId` is the idempotency key. Pass the Stripe Checkout
 * Session id (or the InstaPay reference for a manual grant); a second
 * call with the same id records nothing new but still re-asserts the
 * enrollments, so a partially-applied first attempt heals itself.
 */
export async function grantCoursePurchase(args: {
  userId: string;
  product: PurchasableProduct;
  gateway: 'stripe' | 'paypal' | 'manual';
  gatewayOrderId: string | null;
  gatewayPaymentId?: string | null;
  amountCents: number;
  currency?: string;
  notes?: string | null;
}): Promise<GrantResult> {
  const service = createServiceClient();

  // A membership grants time in the programme, not access to courses.
  // Handled here rather than at the call sites so the webhook and the
  // success page both pick it up without either knowing the difference.
  if (isMembership(args.product)) {
    const tier = tierForProduct(args.product.id);
    if (!tier) {
      console.error('[purchase] unmapped membership product', args.product.id);
      return { granted: [], missing: [args.product.id], firstTime: false };
    }

    const granted = await grantAiLabMembership({
      userId: args.userId,
      tier,
      months: args.product.accessMonths ?? undefined,
      notes: args.notes ?? `شراء ${args.product.titleAr}`,
    });

    if ('error' in granted) {
      console.error('[purchase] membership grant FAILED', {
        userId: args.userId,
        product: args.product.id,
        error: granted.error,
      });
    }

    const firstTime = await recordPayment(service, args);
    return {
      granted: 'error' in granted ? [] : [args.product.id],
      missing: [],
      firstTime,
    };
  }

  const { data: courses } = await service
    .from('courses')
    .select('id, slug, title_ar')
    .in('slug', args.product.slugs);

  const found = courses ?? [];
  const missing = args.product.slugs.filter(
    (s) => !found.some((c) => c.slug === s)
  );
  if (missing.length) {
    // Loud, because it means someone paid for a course whose slug moved.
    console.error(
      `[purchase] slugs not found for product=${args.product.id}:`,
      missing.join(', ')
    );
  }

  for (const course of found) {
    await upsertCourseEnrollment(service, {
      userId: args.userId,
      courseId: course.id,
      notes: args.notes ?? `شراء ${args.product.titleAr}`,
      accessMonths: args.product.accessMonths,
    });
  }

  const firstTime = await recordPayment(service, args);

  return {
    granted: found.map((c) => c.slug),
    missing,
    firstTime,
  };
}

/**
 * Write the payments row, once.
 *
 * Guarded on the gateway order id because Stripe retries a webhook
 * until it gets a 2xx — running twice must not inflate revenue.
 * Returns false when the payment was already recorded, which callers
 * use to avoid re-sending the receipt on a replay.
 */
async function recordPayment(
  service: ReturnType<typeof createServiceClient>,
  args: {
    userId: string;
    product: PurchasableProduct;
    gateway: 'stripe' | 'paypal' | 'manual';
    gatewayOrderId: string | null;
    gatewayPaymentId?: string | null;
    amountCents: number;
    currency?: string;
    notes?: string | null;
  }
): Promise<boolean> {
  if (args.gatewayOrderId) {
    const { data: dupe } = await service
      .from('payments')
      .select('id')
      .eq('gateway', args.gateway)
      .eq('gateway_order_id', args.gatewayOrderId)
      .maybeSingle();
    if (dupe) return false;
  }

  const { error } = await service.from('payments').insert({
    user_id: args.userId,
    amount_cents: args.amountCents,
    currency: (args.currency ?? 'USD').toUpperCase(),
    gateway: args.gateway,
    gateway_order_id: args.gatewayOrderId,
    gateway_payment_id: args.gatewayPaymentId ?? null,
    status: 'paid',
    metadata: {
      kind: isMembership(args.product) ? 'ai_lab_membership' : 'course_purchase',
      product: args.product.id,
      slugs: args.product.slugs,
      notes: args.notes ?? null,
    } as any,
  });
  if (error) {
    console.error('[purchase] payments insert failed', error.message);
  }
  return true;
}

/**
 * What the new expiry should be, given whatever the student already
 * has. Permanent access stays permanent, a later end date stays, and
 * anything shorter (or absent) is extended to the new term.
 */
async function resolveExpiry(
  service: ReturnType<typeof createServiceClient>,
  args: { userId: string; courseId: string; accessMonths: number | null }
): Promise<string | null> {
  if (args.accessMonths === null) return null; // granting forever

  const { data: existing } = await service
    .from('enrollments')
    .select('expires_at')
    .eq('user_id', args.userId)
    .eq('course_id', args.courseId)
    .maybeSingle();

  // Already permanent — a new purchase must not take that away.
  if (existing && existing.expires_at === null) return null;

  const base = new Date();
  const current = existing?.expires_at ? new Date(existing.expires_at) : null;
  // Still running? Add the new term on top instead of restarting it,
  // so renewing early is never worse than renewing late.
  const from = current && current > base ? current : base;

  const end = new Date(from);
  end.setMonth(end.getMonth() + args.accessMonths);
  return end.toISOString();
}

/**
 * Write the access grant.
 *
 * `source` is written as 'purchase'. Production's
 * enrollments_source_check accepts that value as of the
 * allow_purchase_as_enrollment_source migration (2026-09-07) — before
 * it did not, and every purchase silently landed as an admin grant.
 *
 * The retry is kept for environments whose constraint predates that
 * migration: a rejected insert here would mean a paying customer gets
 * nothing, so it falls back to 'manual' with the real story in `notes`.
 * Access is what matters; the label is bookkeeping.
 *
 * The grant can only ever lengthen access, never shorten it. This
 * upserts on (user_id, course_id), so without that rule a student who
 * bought before 19 Dec 2026 — when a purchase was permanent — would
 * have their access cut to a year by buying the bundle that contains
 * a course they already own. Taking away something already paid for,
 * as a reward for spending more.
 */
async function upsertCourseEnrollment(
  service: ReturnType<typeof createServiceClient>,
  args: { userId: string; courseId: string; notes: string; accessMonths: number | null }
) {
  const expiresAt = await resolveExpiry(service, args);

  const row = {
    user_id: args.userId,
    course_id: args.courseId,
    // null = never expires. Only pre-2026-12-19 purchases carry it now.
    expires_at: expiresAt,
    granted_by: null,
    notes: args.notes,
  };

  const { error } = await service
    .from('enrollments')
    .upsert({ ...row, source: 'purchase' }, { onConflict: 'user_id,course_id' });

  if (!error) return;

  console.warn(
    `[purchase] source='purchase' rejected (${error.message}) — retrying as 'manual'`
  );
  const { error: retryError } = await service
    .from('enrollments')
    .upsert(
      { ...row, source: 'manual', notes: `${args.notes} (شراء)` },
      { onConflict: 'user_id,course_id' }
    );

  if (retryError) {
    // Nothing left to try. Surfacing it is the only way the merchant
    // finds out before the customer emails them.
    console.error('[purchase] enrollment grant FAILED', {
      userId: args.userId,
      courseId: args.courseId,
      error: retryError.message,
    });
  }
}

/**
 * Turn a paid Stripe Checkout Session into access.
 *
 * Called from BOTH the webhook and /purchase/success. The webhook is
 * the reliable path; the success page is the fast one, and it means a
 * misconfigured webhook secret degrades to "access on redirect" rather
 * than "customer paid and got nothing". Running both is safe: the
 * enrollment upsert converges and the payments row is deduped on the
 * session id.
 *
 * Returns null when the session isn't a paid course purchase.
 */
export async function fulfilCoursePurchaseSession(
  session: Stripe.Checkout.Session
): Promise<(GrantResult & { userId: string; product: PurchasableProduct }) | null> {
  if ((session.metadata?.service as string | undefined) !== 'course') return null;

  // Never grant on an unpaid session. `payment_status` is the field that
  // survives a session the buyer abandoned at the card form.
  if (session.payment_status !== 'paid') {
    console.warn(
      `[purchase] session=${session.id} not paid (${session.payment_status}) — skipping`
    );
    return null;
  }

  const product = productById(session.metadata?.product as string | undefined);
  if (!product) {
    console.error(
      `[purchase] unknown product on session=${session.id}:`,
      session.metadata?.product
    );
    return null;
  }

  const email =
    session.customer_email ??
    session.customer_details?.email ??
    null;

  // A signed-in buyer carries their id on the session. A guest is
  // provisioned from the email Stripe collected, exactly as the
  // subscription funnel does — they set a password on the success page.
  let userId = (session.metadata?.supabase_user_id as string | undefined) ?? null;
  if (!userId && email) {
    const { ensureUserForEmail } = await import('@/lib/billing');
    const created = await ensureUserForEmail(email);
    userId = created?.userId ?? null;
  }

  if (!userId) {
    console.error(
      `[purchase] cannot resolve a user for session=${session.id} (email=${email ?? 'none'})`
    );
    return null;
  }

  const result = await grantCoursePurchase({
    userId,
    product,
    gateway: 'stripe',
    gatewayOrderId: session.id,
    gatewayPaymentId:
      typeof session.payment_intent === 'string'
        ? session.payment_intent
        : session.payment_intent?.id ?? null,
    amountCents: session.amount_total ?? product.priceUsd * 100,
    currency: session.currency ?? 'usd',
  });

  // Only on the first pass — a webhook replay must not re-send the receipt.
  if (result.firstTime && email) {
    const { data: profile } = await createServiceClient()
      .from('profiles')
      .select('full_name')
      .eq('id', userId)
      .maybeSingle();

    await sendPurchaseReceipt({
      email,
      fullName: profile?.full_name ?? null,
      product,
      amountCents: session.amount_total ?? product.priceUsd * 100,
      currency: session.currency ?? 'usd',
    });
  }

  // Burn the coupon only now, with money actually taken. Doing it at
  // checkout would let an abandoned session eat a seat on a capped code.
  const couponId = session.metadata?.coupon_id as string | undefined;
  if (result.firstTime && couponId) {
    await recordCouponRedemption({ couponId, userId, email });
  }

  console.log(
    `[purchase] session=${session.id} product=${product.id} user=${userId} ` +
      `granted=${result.granted.join(',') || 'none'} firstTime=${result.firstTime}` +
      (couponId ? ` coupon=${session.metadata?.coupon_code}` : '')
  );

  return { ...result, userId, product };
}

/** Receipt + "start here" link. Best-effort — never blocks fulfilment. */
export async function sendPurchaseReceipt(args: {
  email: string;
  fullName?: string | null;
  product: PurchasableProduct;
  amountCents: number;
  currency?: string;
}) {
  const membership = isMembership(args.product);
  const isBundle = args.product.slugs.length > 1;
  const amount = (args.amountCents / 100).toFixed(0);
  const currency = (args.currency ?? 'USD').toUpperCase() === 'USD' ? '$' : '';

  await sendEmail({
    to: args.email,
    subject: `تم تفعيل ${args.product.titleAr} ✅`,
    html: emailLayout({
      heading: `مبروك ${args.fullName?.split(' ')[0] ?? ''} 🎉`,
      body: `
        <p style="margin:0 0 12px;">تم تفعيل <strong>${escapeHtml(
          args.product.titleAr
        )}</strong> على حسابك — ${
          membership
            ? 'عضويتك شغالة لمدة سنة كاملة من دلوقتي.'
            : 'الوصول سنة كاملة، من غير تجديد تلقائي.'
        }</p>
        <p style="margin:0 0 16px;color:#6b7280;font-size:13px;">
          المبلغ المدفوع: <strong dir="ltr">${currency}${amount}</strong>
        </p>
        ${
          membership
            ? `<div style="padding:16px;background:#f0fdf4;border-radius:12px;border-right:4px solid #16a34a;">
                 <p style="margin:0 0 8px;font-weight:bold;">اللي بيبدأ معاك دلوقتي:</p>
                 <ul style="margin:0;padding-right:18px;color:#374151;">
                   <li>مسار ١٢ أسبوع على التلات كورسات بجدول ثابت</li>
                   <li>لايف أسبوعي مع أسئلة مباشرة</li>
                   <li>مراجعة مشاريعك</li>
                   <li>شهادة إتمام</li>
                 </ul>
                 <p style="margin:12px 0 0;font-size:13px;color:#6b7280;">
                   هنبعتلك مواعيد اللايفات على واتساب قبل أول جلسة.
                 </p>
               </div>`
            : isBundle
              ? `<div style="padding:16px;background:#f0fdf4;border-radius:12px;border-right:4px solid #16a34a;">
                 <p style="margin:0 0 8px;font-weight:bold;">الكورسات اللي اتفتحت:</p>
                 <ul style="margin:0;padding-right:18px;color:#374151;">
                   <li>أتمتة n8n</li>
                   <li>AI Video Master</li>
                   <li>Vibe Coding</li>
                 </ul>
               </div>`
              : ''
        }`,
      ctaLabel: membership ? 'ادخل على AI Lab' : 'ابدأ التعلم دلوقتي',
      ctaUrl: `${CANONICAL_URL}${membership ? '/ai-lab' : '/dashboard'}`,
      footer: 'ضمان استرداد ٧ أيام — لو مش راضي كلّمنا وهنرجّعلك المبلغ.',
    }),
  });
}
