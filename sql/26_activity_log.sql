-- Activity feed for the admins' bell: who moved / deleted a family, building, street, area or person (filled by core/activity.py).
create table if not exists public.activity_log (
  id uuid primary key,
  church_id uuid not null,
  actor_id uuid,
  action text not null,
  kind text not null,
  entity_id uuid not null,
  label text not null default '',
  detail text not null default '',
  source text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists activity_log_church_time on public.activity_log (church_id, created_at desc);
-- like the other tables: only the backend (service role / direct connection) reads it
alter table public.activity_log enable row level security;
