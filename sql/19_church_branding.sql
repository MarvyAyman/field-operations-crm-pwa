-- اسم وشعار مخصص لكل كنيسة: بيظهر لأعضاء الكنيسة بدل الاسم والشعار الافتراضيين.
-- شغّليه في Supabase -> SQL Editor. آمن لو اتشغّل أكتر من مرة.
alter table public.churches add column if not exists app_name text;
alter table public.churches add column if not exists logo_url text;

-- الرابط جاهز (Supabase Storage)
update public.churches
   set app_name = 'شعبك',
       logo_url = 'https://eocijpfjvxwlatbjabka.supabase.co/storage/v1/object/public/church%20metadata/photo_2026-12-05_15-05-53.jpg',
       updated_at = now()
 where id = (select id from public.churches order by created_at limit 1);

-- لكنيسة تانية بعدين:  update public.churches set app_name = '...', logo_url = '...' where id = '...';
-- للرجوع للافتراضي:    update public.churches set app_name = null, logo_url = null where id = '...';
