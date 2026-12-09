-- 24: نوع موعد جديد «اعتراف» في المواعيد
alter table public.appointments drop constraint if exists appointments_kind_check;
alter table public.appointments
  add constraint appointments_kind_check check (kind in ('visit', 'meeting', 'communion', 'confession'));
