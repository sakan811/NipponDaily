-- An answer that waited in the page over midnight in Japan counts for the day
-- it was given. The function gains the time of the answer; without it, as
-- before, that is now. It is replaced and not added beside the old one, or the
-- API could not tell which of the two a call without a time means.
drop function public.record_practice(uuid, text, text, boolean);

create function public.record_practice(
  p_id uuid, p_deck text, p_card text, p_knew boolean,
  p_answered_at timestamptz default now()
)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  insert into public.practice_log (id, deck, card, knew, answered_at)
  values (p_id, p_deck, p_card, p_knew, p_answered_at)
  on conflict (id) do nothing;
  return found;
end;
$$;

revoke all on function public.record_practice(uuid, text, text, boolean, timestamptz) from public, anon, authenticated;
grant execute on function public.record_practice(uuid, text, text, boolean, timestamptz) to service_role;
