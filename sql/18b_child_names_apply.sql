-- تطبيق: بيضيف اسم رب الأسرة (الفرد رقم 1) لاسم الأبناء (رقم 3+، صلتهم فاضية أو ابن/ابنة) لو الاسم كلمة واحدة بس. شغّلي 18a الأول وراجعيه.
-- بيعمل نسخة احتياطية في people_names_backup. آمن لو اتشغّل مرتين. الأجهزة هتشوف الأسماء الجديدة في أول مزامنة (updated_at).
create table if not exists public.people_names_backup (
  person_id uuid, old_name text, new_name text, changed_at timestamptz default now()
);
alter table public.people_names_backup enable row level security;

with head as (          -- رب الأسرة = الفرد رقم 1 في الأسرة
  select distinct on (p.family_id) p.family_id, btrim(regexp_replace(p.full_name, '\s+', ' ', 'g')) as head_name
  from public.people p
  where p.deleted_at is null and p.family_id is not null and p.person_no ~ '^[0-9]+$' and p.person_no::int = 1
  order by p.family_id, p.created_at
),
todo as (
  select p.id, btrim(p.full_name) as old_name, btrim(p.full_name) || ' ' || h.head_name as new_name
  from public.people p
  join head h on h.family_id = p.family_id and array_length(regexp_split_to_array(h.head_name, ' '), 1) >= 2
  where p.deleted_at is null and p.family_id is not null
    and p.person_no ~ '^[0-9]+$' and p.person_no::int >= 3                      -- رقم 3 وما بعده (2 = الزوج/ة)
    and (p.relation_id is null or exists (select 1 from public.lookup_values l where l.id = p.relation_id and l.label = 'ابن'))
    and btrim(coalesce(p.full_name, '')) <> '' and btrim(p.full_name) !~ '\s'  -- اسمه كلمة واحدة بس
),
bak as (insert into public.people_names_backup (person_id, old_name, new_name) select id, old_name, new_name from todo returning 1)
update public.people p set full_name = t.new_name, updated_at = now()
from todo t where p.id = t.id;

-- للرجوع في أي وقت:
-- update public.people p set full_name = b.old_name, updated_at = now()
-- from public.people_names_backup b where b.person_id = p.id and p.full_name = b.new_name;
