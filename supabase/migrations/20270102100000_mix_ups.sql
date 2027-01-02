-- A wrong answer keeps which choice was picked for the right one, so the card
-- can offer the two together again. It is part of the answer: undoing the
-- answer takes it back too. Both functions gain it, and may be called without
-- it as before. They are replaced and not added beside the old ones, or the API
-- could not tell which of the two a call without a mix-up means.
alter table public.review_log add column mix_up jsonb;
alter table public.deck_log add column mix_up jsonb;

drop function public.record_review(uuid, date, text, date, date, integer, numeric, integer, integer);
drop function public.record_deck_review(uuid, text, text, text, date, date, integer, numeric, integer, integer);

create function public.record_review(
  p_id uuid, p_word_date date, p_grade text, p_today date, p_due_on date,
  p_interval_days integer, p_ease numeric, p_reps integer, p_lapses integer,
  p_mix_up jsonb default null
)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_before jsonb;
begin
  if exists (select 1 from public.review_log where id = p_id) then
    return false;
  end if;
  select to_jsonb(c) into v_before from public.review_cards c
  where word_date = p_word_date for update;
  insert into public.review_cards
    (word_date, due_on, interval_days, ease, reps, lapses, introduced_on)
  values (p_word_date, p_due_on, p_interval_days, p_ease, p_reps, p_lapses, p_today)
  on conflict (word_date) do update set
    due_on = excluded.due_on, interval_days = excluded.interval_days,
    ease = excluded.ease, reps = excluded.reps, lapses = excluded.lapses;
  insert into public.review_log (id, word_date, grade, before, mix_up)
  values (p_id, p_word_date, p_grade, coalesce(v_before, 'null'::jsonb), p_mix_up);
  return true;
end;
$$;

create function public.record_deck_review(
  p_id uuid, p_deck text, p_card text, p_grade text, p_today date, p_due_on date,
  p_interval_days integer, p_ease numeric, p_reps integer, p_lapses integer,
  p_mix_up jsonb default null
)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_before jsonb;
begin
  if exists (select 1 from public.deck_log where id = p_id) then
    return false;
  end if;
  select to_jsonb(c) into v_before from public.deck_cards c
  where deck = p_deck and card = p_card for update;
  insert into public.deck_cards
    (deck, card, due_on, interval_days, ease, reps, lapses, introduced_on)
  values (p_deck, p_card, p_due_on, p_interval_days, p_ease, p_reps, p_lapses, p_today)
  on conflict (deck, card) do update set
    due_on = excluded.due_on, interval_days = excluded.interval_days,
    ease = excluded.ease, reps = excluded.reps, lapses = excluded.lapses;
  insert into public.deck_log (id, deck, card, grade, before, mix_up)
  values (p_id, p_deck, p_card, p_grade, coalesce(v_before, 'null'::jsonb), p_mix_up);
  return true;
end;
$$;

revoke all on function public.record_review(uuid, date, text, date, date, integer, numeric, integer, integer, jsonb) from public, anon, authenticated;
revoke all on function public.record_deck_review(uuid, text, text, text, date, date, integer, numeric, integer, integer, jsonb) from public, anon, authenticated;
grant execute on function public.record_review(uuid, date, text, date, date, integer, numeric, integer, integer, jsonb) to service_role;
grant execute on function public.record_deck_review(uuid, text, text, text, date, date, integer, numeric, integer, integer, jsonb) to service_role;
