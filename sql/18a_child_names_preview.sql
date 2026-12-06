-- معاينة فقط (مفيش أي تعديل): الأفراد رقم 3 وما بعده (الأبناء) واسمهم كلمة واحدة، والاسم الجديد = اسم الفرد + اسم رب الأسرة (الفرد رقم 1).
-- بيتخطى اللي صلتهم متسجلة غير "ابن/ابنة". ملاحظة: لو في الأسرة أب أو أخ أو حفيد برقم 3+ هيظهروا هنا، فراجعي القايمة.
with head as (          -- رب الأسرة = الفرد رقم 1 في الأسرة
  select distinct on (p.family_id) p.family_id, btrim(regexp_replace(p.full_name, '\s+', ' ', 'g')) as head_name
  from public.people p
  where p.deleted_at is null and p.family_id is not null and p.person_no ~ '^[0-9]+$' and p.person_no::int = 1
  order by p.family_id, p.created_at
),
child as (
  select p.id, p.family_id, p.person_no, btrim(p.full_name) as child_name
  from public.people p
  where p.deleted_at is null and p.family_id is not null
    and p.person_no ~ '^[0-9]+$' and p.person_no::int >= 3                      -- رقم 3 وما بعده (2 = الزوج/ة)
    and (p.relation_id is null or exists (select 1 from public.lookup_values l where l.id = p.relation_id and l.label = 'ابن'))
    and btrim(coalesce(p.full_name, '')) <> '' and btrim(p.full_name) !~ '\s'  -- اسمه كلمة واحدة بس
)
select c.person_no as "رقم الفرد", c.child_name as "الاسم الحالي", h.head_name as "رب الأسرة",
       c.child_name || ' ' || h.head_name as "الاسم الجديد",
       case when array_length(regexp_split_to_array(h.head_name, ' '), 1) < 2 then 'رب الأسرة اسمه ناقص (هيتخطى)' else 'هيتعدل' end as "الحالة"
from child c join head h on h.family_id = c.family_id
order by 5, 4;

-- ملخص
with head as (          -- رب الأسرة = الفرد رقم 1 في الأسرة
  select distinct on (p.family_id) p.family_id, btrim(regexp_replace(p.full_name, '\s+', ' ', 'g')) as head_name
  from public.people p
  where p.deleted_at is null and p.family_id is not null and p.person_no ~ '^[0-9]+$' and p.person_no::int = 1
  order by p.family_id, p.created_at
)
select
  count(*) filter (where h.family_id is not null and array_length(regexp_split_to_array(h.head_name, ' '), 1) >= 2) as "هيتعدلوا",
  count(*) filter (where h.family_id is not null and array_length(regexp_split_to_array(h.head_name, ' '), 1) < 2) as "رب الأسرة اسمه ناقص",
  count(*) filter (where h.family_id is null) as "أسرة بدون فرد رقم 1"
from public.people p left join head h on h.family_id = p.family_id
where p.deleted_at is null and p.family_id is not null
    and p.person_no ~ '^[0-9]+$' and p.person_no::int >= 3                      -- رقم 3 وما بعده (2 = الزوج/ة)
    and (p.relation_id is null or exists (select 1 from public.lookup_values l where l.id = p.relation_id and l.label = 'ابن'))
    and btrim(coalesce(p.full_name, '')) <> '' and btrim(p.full_name) !~ '\s'  -- اسمه كلمة واحدة بس
;
