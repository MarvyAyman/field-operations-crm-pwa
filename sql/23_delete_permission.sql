-- 23: صلاحية حذف الشوارع والمباني (حتى لو فيها أسر) لعدد محدود من الـ admins
-- 1) الأعمدة
alter table public.members add column if not exists can_delete_locations boolean not null default false;
alter table public.members add column if not exists delete_mode boolean not null default false;

-- 2) امنحي الصلاحية لنفسك وللاتنين الآخرين (غيّري الإيميلات)؛ لازم يكونوا admin
update public.members
set can_delete_locations = true
where role = 'admin'
  and lower(email) in (lower('YOU@example.com'), lower('ADMIN2@example.com'), lower('ADMIN3@example.com'));

-- لسحب الصلاحية من أي شخص:
-- update public.members set can_delete_locations = false, delete_mode = false where lower(email) = lower('x@example.com');
