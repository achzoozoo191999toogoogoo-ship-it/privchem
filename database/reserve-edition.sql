-- Existing installations only. Undo the old static range reservation.
-- The website maps submission keys to public FIDs. Preserve all rows and
-- the counter, and stop for manual review if the old jump already occurred.
begin;
lock table public.privchem_submissions in access exclusive mode;
do $$
begin
  if exists (select from privchem_internal.fid_counter where last_fid >= 246000000)
    and not exists (select from public.privchem_submissions where fid = 100000000)
  then raise exception 'Submission counter already skipped the range. Review existing keys before migrating.';
  end if;
end;
$$;
alter table public.privchem_submissions
  drop constraint if exists privchem_submissions_fid_check,
  add constraint privchem_submissions_fid_check check (fid > 10317795);

create or replace function privchem_internal.assign_fid() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if TG_OP = 'INSERT' then
    update privchem_internal.fid_counter set last_fid = last_fid + 1
      where singleton returning last_fid into strict new.fid;
  else
    new.revision := old.revision + 1;
    new.updated_at := now();
  end if;
  return new;
end;
$$;
revoke all on function privchem_internal.assign_fid() from public, anon, authenticated;
commit;
