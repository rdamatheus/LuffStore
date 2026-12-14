-- Run only after retiring the linked account and reviewing all staff memberships.
begin;
do $$
begin
 if exists(select 1 from luff.members where role='staff') or exists(select 1 from luff.store_access where staff_id is not null)
 then raise exception 'Keep guards until account retirement is complete'; end if;
end $$;
drop trigger store_member_guard on luff.members;
drop function luff_private.store_member_guard();
drop policy luff_store_staff_guard on storage.objects;
do $$
declare r record;
begin
 for r in select tablename from pg_policies where schemaname='luff' and policyname='store_staff_guard' loop
 execute format('drop policy store_staff_guard on luff.%I',r.tablename);
 end loop;
end $$;
drop function luff_private.is_store_staff();
drop function luff.store_login_slot(uuid);
drop table luff.store_access;
commit;
