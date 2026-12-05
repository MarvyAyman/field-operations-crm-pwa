-- Call center: one row per phone call (the daily report is computed from this table).
create table if not exists public.call_logs (
  id          uuid primary key default gen_random_uuid(),
  church_id   uuid not null references public.churches(id),
  family_id   uuid not null references public.families(id),
  outcome     text not null check (outcome in ('updated', 'callback', 'busy', 'no_answer')),
  note        text,
  callback_on date,
  created_by  uuid references public.members(id),
  created_at  timestamptz not null default now()
);
create index if not exists call_logs_church_created_idx on public.call_logs (church_id, created_at desc);
create index if not exists call_logs_family_idx on public.call_logs (family_id);

-- same protection as the other tables (the Django server connects with a role that bypasses RLS)
alter table public.call_logs enable row level security;

-- the new role: members.role may now be 'caller' (call center). No schema change is needed:
-- update public.members set role = 'caller' where email = 'caller@example.com';
