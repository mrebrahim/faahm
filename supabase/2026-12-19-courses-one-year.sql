-- الوصول الدائم → سنة من تاريخ الشراء
-- ١٩ ديسمبر ٢٠٢٦
--
-- الكود بقى بيدي سنة لأي شراء جديد. ده بيطبّق نفس القاعدة على اللي
-- اشتروا قبل كده، عشان النظام يبقى واحد للكل زي ما اتقال للناس.
--
-- الوضع ساعة الكتابة: ١٢٤٨ تسجيل دائم لـ٩٥ طالب.
--   منح إدارية (manual): ١٢٠٢ تسجيل / ٧١ طالب
--   شراء أونلاين:          ٢٣ تسجيل / ١٣ طالب
--   عروض (promo):          ٢٣ تسجيل / ١٤ طالب
--
-- أقدم شراء: ٣١ مايو ٢٠٢٦. يعني **محدش هيتقفل عليه دلوقتي** — أول
-- انتهاء هيبقى آخر مايو ٢٠٢٧. ده مقصود: نفس الغلطة حصلت قبل كده في
-- سبتمبر لما اتقفل على ناس فجأة، ومينفعش تتكرر.
--
-- نفّذ الخطوات بالترتيب في Supabase → SQL Editor.

-- ═══════════════════════════════════════════════════════════════
-- خطوة ١ — نسخة احتياطية. متعدّيهاش.
-- ═══════════════════════════════════════════════════════════════
-- من غيرها مفيش رجوع: بعد التحديث مش هتعرف مين كان وصوله دائم.
create table if not exists enrollments_permanent_backup_20261219 as
select id, user_id, course_id, source, granted_by, expires_at, created_at
from enrollments
where expires_at is null;

-- لازم يطلع 1248
select count(*) as backed_up from enrollments_permanent_backup_20261219;

-- ═══════════════════════════════════════════════════════════════
-- خطوة ٢ — شوف الناتج قبل ما تغيّر
-- ═══════════════════════════════════════════════════════════════
select
  date_trunc('month', created_at + interval '12 months')::date as هينتهي_في,
  count(*)                                                     as تسجيلات,
  count(distinct user_id)                                      as طلاب
from enrollments
where expires_at is null
group by 1
order by 1;

-- ═══════════════════════════════════════════════════════════════
-- خطوة ٣ — التحديث
-- ═══════════════════════════════════════════════════════════════
update enrollments
set expires_at = created_at + interval '12 months'
where expires_at is null;

-- ═══════════════════════════════════════════════════════════════
-- خطوة ٤ — تأكيد
-- ═══════════════════════════════════════════════════════════════
-- permanent_left لازم يبقى 0، و earliest_expiry آخر مايو ٢٠٢٧.
select
  count(*) filter (where expires_at is null) as permanent_left,
  count(*) filter (where expires_at is not null) as with_expiry,
  min(expires_at)::date                      as earliest_expiry
from enrollments;

-- ═══════════════════════════════════════════════════════════════
-- للرجوع (لو احتجت)
-- ═══════════════════════════════════════════════════════════════
-- update enrollments e
-- set expires_at = null
-- from enrollments_permanent_backup_20261219 b
-- where e.id = b.id;
