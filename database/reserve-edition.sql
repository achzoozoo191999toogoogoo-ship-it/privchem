-- Existing installations only. Skip the static allocation when reached.
-- Nothing is renumbered and the current counter is left in place.
begin;
do $$
begin
  if exists (select from public.privchem_submissions where fid between 100000000 and 245999999)
    or exists (select from privchem_internal.fid_counter where last_fid between 100000000 and 245999999)
  then raise exception 'Static edition FID range already in use';
  end if;
end;
$$;
create or replace function privchem_internal.assign_fid() returns trigger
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
commit;
