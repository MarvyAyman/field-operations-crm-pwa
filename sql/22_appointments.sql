-- مواعيدي: أجندة شخصية (زيارة / اجتماع / مناولة). كل خادم يشوف مواعيده هو بس.
create table if not exists public.appointments (
  id          uuid primary key default gen_random_uuid(),
  church_id   uuid not null references public.churches(id),
  kind        text not null check (kind in ('visit', 'meeting', 'communion')),
  starts_on   date not null,
  starts_time time,
  family_id   uuid references public.families(id),
  person_id   uuid references public.people(id),
  title       text,                 -- الاسم اللي بيظهر على الكارت (الأسرة / الشخص / عنوان الاجتماع)
  place       text,                 -- مكان الاجتماع
  note        text,
  status      text not null default 'planned' check (status in ('planned', 'done')),
  done_at     timestamptz,
  created_by  uuid references public.members(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  updated_by  uuid,
  deleted_at  timestamptz
);
create index if not exists appointments_owner_idx on public.appointments (created_by, starts_on);
create index if not exists appointments_updated_idx on public.appointments (church_id, updated_at);

alter table public.appointments enable row level security;
