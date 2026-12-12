-- Private media, isolated by LUFF tenant and editorial content.
create table luff.marketing_media (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null,
 content_id uuid not null,
 file_name text not null check (length(file_name) between 1 and 255),
 mime_type text not null check (mime_type in ('image/jpeg','image/png','image/webp','video/mp4','video/webm')),
 byte_size bigint not null check (byte_size between 1 and 52428800),
 sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
 object_path text not null unique,
 category text not null default 'reference' check (category in ('reference','draft','final')),
 sort_order integer not null default 0 check (sort_order >= 0),
 created_at timestamptz not null default now(),
 created_by uuid default auth.uid(),
 constraint marketing_media_content_fk foreign key (content_id,tenant_id) references luff.marketing_content(id,tenant_id) on delete restrict,
 constraint marketing_media_hash_unique unique(content_id,sha256),
 constraint marketing_media_path_check check (object_path=tenant_id::text||'/'||content_id::text||'/'||sha256||case mime_type when 'image/jpeg' then '.jpg' when 'image/png' then '.png' when 'image/webp' then '.webp' when 'video/mp4' then '.mp4' when 'video/webm' then '.webm' end)
);
create index marketing_media_tenant_content_order_idx on luff.marketing_media(tenant_id,content_id,sort_order);
alter table luff.marketing_media enable row level security;
revoke all on luff.marketing_media from public,anon,authenticated;
grant select on luff.marketing_media to authenticated;
grant insert (tenant_id,content_id,file_name,mime_type,byte_size,sha256,object_path,category,sort_order) on luff.marketing_media to authenticated;
grant update (category,sort_order) on luff.marketing_media to authenticated;
grant all on luff.marketing_media to service_role;
create policy marketing_media_member_read on luff.marketing_media for select to authenticated using (luff_private.has_luff_role(tenant_id,array['owner','manager','staff']));
create policy marketing_media_manager_insert on luff.marketing_media for insert to authenticated with check (
 luff_private.has_luff_role(tenant_id,array['owner','manager'])
 and exists (select 1 from storage.objects o where o.bucket_id='luff-marketing-media' and o.name=object_path)
);
create policy marketing_media_manager_update on luff.marketing_media for update to authenticated using (luff_private.has_luff_role(tenant_id,array['owner','manager'])) with check (luff_private.has_luff_role(tenant_id,array['owner','manager']));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('luff-marketing-media','luff-marketing-media',false,52428800,array['image/jpeg','image/png','image/webp','video/mp4','video/webm']);
create policy luff_marketing_media_read on storage.objects for select to authenticated using (
 bucket_id='luff-marketing-media' and exists (
 select 1 from luff.marketing_content c where c.tenant_id::text=(storage.foldername(name))[1] and c.id::text=(storage.foldername(name))[2]
 and luff_private.has_luff_role(c.tenant_id,array['owner','manager','staff'])
 ));
create policy luff_marketing_media_upload on storage.objects for insert to authenticated with check (
 bucket_id='luff-marketing-media' and array_length(storage.foldername(name),1)=2 and storage.filename(name) ~ '^[0-9a-f]{64}\.(jpg|png|webp|mp4|webm)$'
 and exists (select 1 from luff.marketing_content c where c.tenant_id::text=(storage.foldername(name))[1] and c.id::text=(storage.foldername(name))[2]
 and luff_private.has_luff_role(c.tenant_id,array['owner','manager']))
);
-- Only unlinked failed uploads may be removed. No deletion of linked originals in this phase.
create policy luff_marketing_media_cleanup on storage.objects for delete to authenticated using (
 bucket_id='luff-marketing-media' and exists (select 1 from luff.marketing_content c where c.tenant_id::text=(storage.foldername(name))[1] and c.id::text=(storage.foldername(name))[2]
 and luff_private.has_luff_role(c.tenant_id,array['owner','manager']))
 and not exists (select 1 from luff.marketing_media m where m.object_path=name)
);
