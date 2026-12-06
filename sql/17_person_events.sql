-- Confessions / communions (and later: any church-life event of a person).
-- `kind` says which: 'confession' | 'communion'  (family visits stay in public.visits)
create table if not exists public.person_events (
  id           uuid primary key default gen_random_uuid(),
  church_id    uuid not null references public.churches(id),
  person_id    uuid not null references public.people(id),
  kind         text not null default 'confession' check (kind in ('confession', 'communion')),
  event_on     date not null,
  confessor_id uuid references public.lookup_values(id),   -- the priest who heard it
  notes        text,
  created_by   uuid references public.members(id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  updated_by   uuid,
  deleted_at   timestamptz
);
create index if not exists person_events_person_idx on public.person_events (person_id, event_on desc);
create index if not exists person_events_church_kind_idx on public.person_events (church_id, kind, event_on desc);
create index if not exists person_events_updated_idx on public.person_events (church_id, updated_at);

alter table public.person_events enable row level security;
