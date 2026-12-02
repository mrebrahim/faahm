-- migration: office_wa_watch — سيف ما يعملش مهام "عميل مستني" على رسايل سبام/متجاهلة
-- المهمة: 40b497fb-24cb-4249-be92-c4fedf2109f4
-- المشكلة: ٢/١٢ الساعة ٦ص (أول نافذة شغل) سيف عمل ٣ مهام (44c0d59d، c3619ec6، 9fff6dc1)
--   لـ ٣ رسايل من نفس الرقم 201097222267 على instance heba، والرقم ده الليد بتاعه lost وكل رسايله سبام.
--   السبب: الجزء ٣ بيعمل مهمة لكل رسالة (مش لكل رقم)، وما بيبصّش على رسايل الرقم القديمة المتجاهلة ولا حالة الليد.
-- التعديل (الجزء ٣ بس، الباقي زي ما هو بالحرف):
--   (أ) مهمة واحدة بالكتير لكل رقم (distinct on الرقم) + كل رسايل الرقم المستنية بتتعلّم [سيف] بنفس المهمة.
--   (ب) الرقم اللي ليه رسالة status=ignored في آخر ٧ أيام، أو الليد بتاعه stage=lost ← مفيش مهمة.
--   (ج) instance heba كله: متأجل لحد تأكيد كريم (ذاكرة المكتب #19 بتقول هبة لسه شغالة) — سطر جاهز جوه office_wa_skip.
--   (د) لو فيه مهمة مفتوحة لنفس الرقم (inbox فيه [سيف] ومهمتها مش done) ← مفيش مهمة جديدة.
-- الرجوع: شغّل تعريف office_wa_watch القديم (pg_get_functiondef قبل التطبيق محفوظ في result المهمة 40b497fb).
-- التحقق بعد التطبيق:
--   select prosrc like '%office_wa_skip%' from pg_proc where proname='office_wa_watch';  -- true
--   select office_wa_skip('201097222267','heba');  -- true

create or replace function public.office_wa_skip(p_phone text, p_inst text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  with d as (select regexp_replace(coalesce(p_phone,''),'\D','','g') ph)
  select
    -- رقم اتجاهل قبل كده (سبام/مش عميل) في آخر ٧ أيام
    exists (select 1 from office_wa_inbox w, d where regexp_replace(coalesce(w.phone,''),'\D','','g') = d.ph
              and w.status = 'ignored' and w.received_at > now()-interval '7 days')
    -- الليد lost
    or exists (select 1 from office_leads l, d where regexp_replace(coalesce(l.phone,''),'\D','','g') = d.ph and l.stage = 'lost')
    -- (ج) رقم هبة كله: مش متطبق هنا — ذاكرة المكتب (#19) لسه بتقول هبة شغالة على تفاوض الدكاترة.
    --     لو كريم أكّد إن الدكاترة متوقف من ٢٤/١١ ضيف: or p_inst = 'heba'
    -- فيه مهمة مفتوحة لنفس الرقم
    or exists (select 1 from office_wa_inbox w join d on regexp_replace(coalesce(w.phone,''),'\D','','g') = d.ph
              join office_tasks t on w.notes like '%[سيف] اتعملت مهمة '||t.id::text||'%'
              where t.status not in ('done','cancelled') and w.received_at > now()-interval '2 days')
$$;

create or replace function public.office_wa_watch()
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare n_new int := 0; n_rep int := 0; n_late int := 0; n_skip int := 0; n_fail int := 0; r record; lid uuid; tid uuid; h int;
begin
  perform office_check_secret();
  h := extract(hour from now() at time zone 'Africa/Cairo');
  -- ١) عميل جديد
  for r in select distinct on (regexp_replace(w.phone,'\D','','g')) w.* from office_wa_inbox w
           where w.received_at > now()-interval '2 days' and w.status in ('new','claimed','drafted')
             and coalesce(w.phone,'') <> '' and w.phone !~ '@'
             and not exists (select 1 from office_leads l where regexp_replace(coalesce(l.phone,''),'\D','','g') = regexp_replace(w.phone,'\D','','g'))
           order by regexp_replace(w.phone,'\D','','g'), w.received_at loop
    insert into office_leads (contact_name, business_name, phone, source, sector, package_interest, owner, stage, whatsapp_opt_in, notes, replied_at, next_step, next_step_at)
    values (r.push_name, r.push_name, regexp_replace(r.phone,'\D','','g'), 'whatsapp', case when r.instance='bond-khaled' then 'education' else 'medical' end,
            case when r.instance='bond-khaled' then null else 'content' end, office_wa_owner_for(r.instance), 'new', true,
            'سيف: عميل جديد بعت على '||office_wa_label(r.instance)||' — أول رسالة: '||left(r.text,200), r.received_at, 'رد على أول رسالة', now());
    n_new := n_new + 1;
  end loop;
  -- ٢) عميل رد علينا
  for r in select l.id, max(w.received_at) as at from office_leads l
           join office_wa_inbox w on regexp_replace(coalesce(w.phone,''),'\D','','g') = regexp_replace(coalesce(l.phone,''),'\D','','g') and coalesce(l.phone,'') <> ''
           where w.received_at > coalesce(l.replied_at, '2000-01-01') and w.received_at > coalesce(l.last_contact_at, '2000-01-01') and w.received_at > now()-interval '2 days'
           group by l.id loop
    update office_leads set replied_at=r.at, next_step='العميل رد — لازم نرد عليه', next_step_at=now(),
           stage = case when stage in ('new','prospect','contacted') then 'interested' else stage end where id=r.id;
    update office_outbox set status='blocked', error='اتلغت: العميل رد — هيتبعتله رد على كلامه بدل المتابعة'
     where lead_id=r.id and status='queued' and kind in ('followup','cold');
    n_rep := n_rep + 1;
  end loop;
  -- ٣) رسالة مستنية رد أكتر من ١٥ دقيقة (في ساعات الشغل بس) — مهمة واحدة لكل رقم بالكتير
  if h >= 6 then
    for r in select * from (
               select distinct on (regexp_replace(coalesce(w.phone, w.remote_jid,''),'\D','','g')) w.*,
                      regexp_replace(coalesce(w.phone, w.remote_jid,''),'\D','','g') as ph,
                      count(*) over (partition by regexp_replace(coalesce(w.phone, w.remote_jid,''),'\D','','g')) as n_msgs
               from office_wa_inbox w where w.status in ('new','claimed') and w.received_at < now()-interval '15 minutes'
                 and w.received_at > now()-interval '2 days' and coalesce(w.notes,'') not like '%[سيف]%'
               order by regexp_replace(coalesce(w.phone, w.remote_jid,''),'\D','','g'), w.received_at desc) x
             order by x.received_at limit 20 loop
      if office_wa_skip(r.ph, r.instance) then
        update office_wa_inbox set notes = coalesce(notes,'')||' [سيف] من غير مهمة: رقم متجاهل/lost/رقم هبة من غير تفاوض أو ليه مهمة مفتوحة'
         where status in ('new','claimed') and coalesce(notes,'') not like '%[سيف]%'
           and regexp_replace(coalesce(phone, remote_jid,''),'\D','','g') = r.ph;
        n_skip := n_skip + 1;
        continue;
      end if;
      insert into office_tasks (assignee, subject, body, status, priority)
      values (office_wa_owner_for(r.instance), 'رد على عميل مستني على '||office_wa_label(r.instance)||': '||coalesce(r.push_name, right(r.phone,4)),
        'سيف (مراقب الواتساب): العميل ده بعت '||r.n_msgs||' رسالة، آخرها من '||round(extract(epoch from now()-r.received_at)/60)||' دقيقة ومحدش رد.'||E'\n'||
        'آخر رسالة: '||left(r.text,800)||E'\n'||'الرقم/JID: '||coalesce(r.remote_jid, r.phone)||' — inbox id: '||r.id||E'\n'||
        'اقرا الشات كله (WA_HISTORY) واكتب رد واحد مخصوص لكلامه هو، واتبع قواعد الرد العادية (موافقة المدير + outbox + حدّث كل رسايله في office_wa_inbox).', 'queued', 0)
      returning id into tid;
      update office_wa_inbox set notes = coalesce(notes,'')||' [سيف] اتعملت مهمة '||tid
       where status in ('new','claimed') and coalesce(notes,'') not like '%[سيف]%'
         and regexp_replace(coalesce(phone, remote_jid,''),'\D','','g') = r.ph;
      n_late := n_late + 1;
    end loop;
  end if;
  -- ٤) فشل إرسال
  select count(*) into n_fail from office_outbox where channel='whatsapp' and status='failed' and coalesce(sent_at, claimed_at, created_at) > now()-interval '5 minutes';
  if n_fail > 0 then
    insert into office_task_log (task_id, actor, action, detail, is_error) values (null,'wa-monitor','wa_send_failed', n_fail||' رسالة واتساب ما اتبعتتش في آخر ٥ دقايق — بشيّك على الأرقام.', true);
  end if;
  if n_new + n_rep + n_late + n_skip > 0 then
    insert into office_task_log (task_id, actor, action, detail, is_error) values (null,'wa-monitor','wa_watch',
      'عملاء جداد: '||n_new||' · عملاء ردوا علينا: '||n_rep||' · أرقام مستنية رد واتعملها مهمة: '||n_late||' · أرقام اتجاهلت (سبام/lost/مهمة مفتوحة): '||n_skip, false);
  end if;
  return jsonb_build_object('new',n_new,'replied',n_rep,'late',n_late,'skipped',n_skip,'failed',n_fail);
end $function$;
