-- قائمة المتناولين (متابعة المناولة). كل مناولة بتتسجل في جدول person_events بنوع 'communion' (موجود من 17).
-- هنا بس: مين في القائمة، وهل هو نشط أو مؤرشف وسبب الأرشفة.
create table if not exists public.communion_members (
  id             uuid primary key default gen_random_uuid(),
  church_id      uuid not null references public.churches(id),
  person_id      uuid not null references public.people(id),
  note           text,
  status         text not null default 'active' check (status in ('active', 'archived')),
  archive_reason text check (archive_reason in ('deceased', 'recovered')),  -- تنيح / خف ونزل للكنيسة
  archived_on    date,
  created_by     uuid references public.members(id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  updated_by     uuid,
  deleted_at     timestamptz
);
-- الفرد مرة واحدة بس في القائمة
create unique index if not exists communion_members_person_uq on public.communion_members (person_id) where deleted_at is null;
create index if not exists communion_members_updated_idx on public.communion_members (church_id, updated_at);

alter table public.communion_members enable row level security;
