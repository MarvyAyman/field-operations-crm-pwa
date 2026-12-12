-- «افتقاد الأسر» (call desk): a phone call can now also end as «informed» (the family was told the priest is coming).
-- Drops whatever CHECK limits call_logs.outcome and puts it back with the new value.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.call_logs'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%outcome%'
  loop
    execute format('alter table public.call_logs drop constraint %I', c.conname);
  end loop;
  alter table public.call_logs add constraint call_logs_outcome_check
    check (outcome in ('updated','callback','busy','no_answer','informed'));
end $$;
