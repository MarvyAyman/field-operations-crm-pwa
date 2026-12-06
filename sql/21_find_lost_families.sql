-- للقراءة فقط (مفيش أي تعديل). بيدوّر على أسرة "اختفت" بعد نقلها. شغّلي كل استعلام لوحده في Supabase -> SQL Editor.

-- 1) أسر موجودة لكن المبنى بتاعها محذوف أو مش موجود (هي دي اللي بتختفي من الشاشة)
select f.id, f.family_name, f.floor_no, f.apartment_no, f.updated_at, f.building_id, b.deleted_at as building_deleted_at
from public.families f
left join public.buildings b on b.id = f.building_id
where f.deleted_at is null and (b.id is null or b.deleted_at is not null)
order by f.updated_at desc;

-- 2) أسر اتحذفت (soft delete) في آخر 3 أيام
select f.id, f.family_name, f.deleted_at, f.updated_at, s.name as street, b.house_no
from public.families f
left join public.buildings b on b.id = f.building_id
left join public.streets s on s.id = b.street_id
where f.deleted_at is not null and f.deleted_at > now() - interval '3 days'
order by f.deleted_at desc;

-- 3) كل الأسر اللي اتعدّلت في آخر 3 أيام ومكانها الحالي (عشان تلاقي الأسرة اللي اتنقلت)
select f.id, f.family_name, f.updated_at, a.area_no, s.name as street, b.house_no, b.direction, b.deleted_at as building_deleted_at
from public.families f
left join public.buildings b on b.id = f.building_id
left join public.streets s on s.id = b.street_id
left join public.areas a on a.id = s.area_id
where f.deleted_at is null and f.updated_at > now() - interval '3 days'
order by f.updated_at desc;

-- 4) المباني اللي اتعملت في آخر 3 أيام (وكام أسرة جواها) — عشان تلاقي المبنى الغلط اللي اتكتب بالغلط
select b.id, a.area_no, s.name as street, b.house_no, b.direction, b.created_at, b.deleted_at,
       (select count(*) from public.families f where f.building_id = b.id and f.deleted_at is null) as families_inside
from public.buildings b
left join public.streets s on s.id = b.street_id
left join public.areas a on a.id = s.area_id
where b.created_at > now() - interval '3 days'
order by b.created_at desc;

-- للاسترجاع بعد ما تعرفي الـ id (شغّليه بس بعد ما تتأكدي):
--   أسرة محذوفة:        update public.families set deleted_at = null, updated_at = now() where id = '<id الأسرة>';
--   أسرة بمبنى ضايع:    update public.families set building_id = '<id المبنى الصح>', updated_at = now() where id = '<id الأسرة>';
