-- Only the LUFF store. No changes to shared auth configuration.
create table luff.store_access (
 tenant_id uuid primary key references luff.tenants(id),
 owner_id uuid not null,
 staff_id uuid unique,
 session_digest text,
 expires_at timestamptz,
 revision uuid not null default gen_random_uuid(),
 foreign key(tenant_id,owner_id) references luff.members(tenant_id,user_id),
 foreign key(tenant_id,staff_id) references luff.members(tenant_id,user_id),
 check (staff_id is distinct from owner_id)
);
alter table luff.store_access enable row level security;
revoke all on luff.store_access from public, anon, authenticated;
grant select,update on luff.store_access to service_role;
do $$
declare selected_tenant uuid; selected_owner uuid;
begin
 select t.id,m.user_id into strict selected_tenant, selected_owner
 from luff.members m join luff.tenants t on m.tenant_id=t.id join auth.users u on u.id=m.user_id
 where t.slug='luff-store' and m.role='owner' and m.status='active'
 and lower(u.email) like 'ad%@gmail.com' and lower(m.email)=lower(u.email);
 insert into luff.store_access(tenant_id,owner_id) values(selected_tenant,selected_owner);
end $$;
-- Staff must not inherit legacy member read policies, even via a direct API request.
create function luff_private.is_store_staff() returns boolean language sql stable security definer
set search_path=pg_catalog as $$
 select exists(select 1 from luff.members m join luff.tenants t on m.tenant_id=t.id
 where t.slug='luff-store' and m.user_id=auth.uid() and m.role='staff')
 or exists(select 1 from luff.store_access where staff_id=auth.uid())
$$;
revoke all on function luff_private.is_store_staff() from public,anon;
grant execute on function luff_private.is_store_staff() to authenticated;
do $$
declare r record;
begin
 for r in select tablename from pg_tables where schemaname='luff' and rowsecurity and tablename<>'store_access' loop
 execute format('create policy store_staff_guard on luff.%I as restrictive for all to authenticated using (not (select luff_private.is_store_staff())) with check (not (select luff_private.is_store_staff()))', r.tablename);
 end loop;
end $$;
create policy luff_store_staff_guard on storage.objects as restrictive for all to authenticated
using (case when bucket_id='luff-marketing-media' then not (select luff_private.is_store_staff()) else true end)
with check (case when bucket_id='luff-marketing-media' then not (select luff_private.is_store_staff()) else true end);
-- A store account cannot be promoted by an ordinary membership update.
create function luff_private.store_member_guard() returns trigger language plpgsql security definer
set search_path=pg_catalog as $$
begin
 if exists(select 1 from luff.store_access where staff_id=old.user_id and tenant_id=old.tenant_id) then
   if new.role<>'staff' or new.user_id<>old.user_id or new.tenant_id<>old.tenant_id then raise exception 'Perfil da loja reservado'; end if;
   if new.status is distinct from old.status then
    update luff.store_access set session_digest=null,expires_at=null,revision=gen_random_uuid() where staff_id=old.user_id;
   end if;
 end if;
 return new;
end $$;
revoke all on function luff_private.store_member_guard() from public,anon,authenticated;
create trigger store_member_guard before update on luff.members for each row execute function luff_private.store_member_guard();
alter table luff.store_access add column window_start timestamptz not null default now(), add column attempts integer not null default 0;
create function luff.store_login_slot(store_id uuid) returns boolean language plpgsql security invoker set search_path=pg_catalog as $$
begin
 update luff.store_access set
 attempts=case when window_start<now()-interval '5 minutes' then 1 else attempts+1 end,
 window_start=case when window_start<now()-interval '5 minutes' then now() else window_start end
 where tenant_id=store_id and (attempts<10 or window_start<now()-interval '5 minutes');
 return found;
end $$;
revoke all on function luff.store_login_slot(uuid) from public,anon,authenticated;
grant execute on function luff.store_login_slot(uuid) to service_role;
