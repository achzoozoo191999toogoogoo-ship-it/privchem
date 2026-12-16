-- PrivChem public submissions for a NEW Supabase project.
-- Run once in SQL Editor as the project owner. No existing records are imported.
-- GitHub Pages reserves FIDs through 10317795 and 100000000–245999999.
-- Only public submissions belong in this table.
begin;

create schema privchem_internal;
revoke all on schema privchem_internal from public, anon, authenticated;

-- A transactional counter avoids skipping FIDs after validation failures.
-- This is for interactive submissions, not bulk generation.
create table privchem_internal.fid_counter (
  singleton boolean primary key default true check (singleton),
  last_fid bigint not null check (last_fid >= 10317795)
);
insert into privchem_internal.fid_counter (last_fid) values (10317795);
revoke all on privchem_internal.fid_counter from public, anon, authenticated;

create table public.privchem_submissions (
  fid bigint primary key check (fid > 10317795 and fid not between 100000000 and 245999999),
  creator_id uuid default auth.uid() references auth.users(id) on delete set null,
  submission_key uuid not null default gen_random_uuid(),
  title text not null check (length(btrim(title)) > 0),
  formula text,
  smiles text,
  systematic_name text,
  component_name text,
  diagram jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  revision bigint not null default 1,
  unique (creator_id, submission_key),
  constraint valid_diagram check (diagram is null or (
    jsonb_typeof(diagram) = 'object'
    and diagram ?& array['atoms','bonds','particles']
    and jsonb_typeof(diagram->'atoms') = 'array'
    and jsonb_typeof(diagram->'bonds') = 'array'
    and jsonb_typeof(diagram->'particles') = 'array'
  )),
  constraint has_structure check (
    coalesce(length(btrim(smiles)),0) > 0 or
    coalesce(jsonb_array_length(diagram->'atoms'),0) > 0 or
    coalesce(jsonb_array_length(diagram->'particles'),0) > 0
  )
);
alter table public.privchem_submissions enable row level security;
revoke all on public.privchem_submissions from public, anon, authenticated;
grant select on public.privchem_submissions to authenticated;
grant insert (submission_key,title,formula,smiles,systematic_name,component_name,diagram)
  on public.privchem_submissions to authenticated;
grant update (title,formula,smiles,systematic_name,component_name,diagram)
  on public.privchem_submissions to authenticated;

create policy own_submissions on public.privchem_submissions
  for select to authenticated using (creator_id = (select auth.uid()));
create policy create_own on public.privchem_submissions
  for insert to authenticated with check (
    creator_id = (select auth.uid()) and
    coalesce((select auth.jwt()->>'is_anonymous')::boolean,false) = false
  );
create policy update_own on public.privchem_submissions
  for update to authenticated using (creator_id = (select auth.uid()))
  with check (creator_id = (select auth.uid()));
-- No client delete privilege or policy. Creator, FID and timestamps are server-managed.

create function privchem_internal.assign_fid() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if TG_OP = 'INSERT' then
    update privchem_internal.fid_counter set last_fid =
      case when last_fid = 99999999 then 246000000 else last_fid + 1 end
      where singleton returning last_fid into strict new.fid;
  else
    new.revision := old.revision + 1;
    new.updated_at := now();
  end if;
  return new;
end;
$$;
revoke all on function privchem_internal.assign_fid() from public, anon, authenticated;
create trigger privchem_assign_fid before insert or update on public.privchem_submissions
  for each row execute function privchem_internal.assign_fid();

-- This view intentionally reads all published rows using the project owner's
-- privileges. Never add drafts, creator IDs, emails or private columns here.
create view public.privchem_catalog with (security_barrier = true) as
 select fid, title, formula, smiles, systematic_name, component_name, diagram,
        created_at, updated_at, revision,
        coalesce(creator_id = (select auth.uid()),false) as can_edit
 from public.privchem_submissions;
revoke all on public.privchem_catalog from public, anon, authenticated;
grant select on public.privchem_catalog to anon, authenticated;
commit;
