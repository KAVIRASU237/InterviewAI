create table public.organization_ai (
 organization_id uuid primary key references public.organizations(id) on delete cascade,
 provider text not null check(provider in ('openai','ollama')), model text not null, credential text,
 check ((provider='openai')=(credential is not null))
);
alter table public.organization_ai enable row level security;
revoke all on public.organization_ai from public, anon, authenticated;
grant select,insert,update,delete on public.organization_ai to service_role;
