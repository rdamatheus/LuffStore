create table luff.store_tasks (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null references luff.tenants(id),
 created_by uuid not null, created_at timestamptz not null default now(),
 title text not null check(length(trim(title)) between 1 and 160),
 instructions text not null default '', due_at timestamptz not null,
 product_id uuid references luff.products(id), campaign_id uuid references luff.marketing_campaigns(id),
 content_id uuid references luff.marketing_content(id),
 checklist text[] not null default '{}', checked integer[] not null default '{}',
 status text not null default 'open' check(status in ('open','submitted','returned','approved')),
 feedback text not null default '', revision integer not null default 0,
 updated_at timestamptz not null default now(), updated_by uuid not null,
 unique(tenant_id,id)
);
create index store_tasks_due on luff.store_tasks(tenant_id,due_at);
create table luff.store_submissions (
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null references luff.tenants(id),
 product_id uuid references luff.products(id), campaign_id uuid references luff.marketing_campaigns(id),
 task_id uuid, foreign key(tenant_id,task_id) references luff.store_tasks(tenant_id,id),
 created_by uuid not null,created_at timestamptz not null default now(),
 observation text not null default '', object_path text not null unique,
 sha256 text not null, status text not null default 'submitted' check(status in ('submitted','returned','approved')),
 feedback text not null default '', reviewed_at timestamptz, reviewed_by uuid,
 unique nulls not distinct(tenant_id,created_by,product_id,campaign_id,task_id,sha256)
);
create index store_submissions_recent on luff.store_submissions(tenant_id,created_at desc);
alter table luff.store_tasks enable row level security;
alter table luff.store_submissions enable row level security;
revoke all on luff.store_tasks,luff.store_submissions from public,anon,authenticated;
grant select,insert,update on luff.store_tasks,luff.store_submissions to service_role;
notify pgrst,'reload schema';
