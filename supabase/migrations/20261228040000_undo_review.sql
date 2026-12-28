-- The last answer to a card can be taken back. Each answer keeps where its card
-- stood before it: the card's row, or a JSON null for a card that had none. An
-- answer saved before this migration has nothing there and stays as it is.
alter table public.review_log add column before jsonb;
alter table public.deck_log add column before jsonb;
grant delete on public.review_cards, public.review_log, public.deck_cards, public.deck_log to service_role;

create or replace function public.record_review(
  p_id uuid, p_word_date date, p_grade text, p_today date, p_due_on date,
  p_interval_days integer, p_ease numeric, p_reps integer, p_lapses integer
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
  insert into public.review_log (id, word_date, grade, before)
  values (p_id, p_word_date, p_grade, coalesce(v_before, 'null'::jsonb));
  return true;
end;
$$;

create or replace function public.record_deck_review(
  p_id uuid, p_deck text, p_card text, p_grade text, p_today date, p_due_on date,
  p_interval_days integer, p_ease numeric, p_reps integer, p_lapses integer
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
  insert into public.deck_log (id, deck, card, grade, before)
  values (p_id, p_deck, p_card, p_grade, coalesce(v_before, 'null'::jsonb));
  return true;
end;
$$;

-- Takes one answer back and puts its card where it stood. True once the answer
-- is not saved, so a repeated call says the same; false, with nothing changed,
-- when the card was answered again since or the answer keeps no such place.
create function public.undo_review(p_id uuid)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_word public.review_log;
  v_deck public.deck_log;
begin
  select * into v_word from public.review_log where id = p_id;
  if found then
    perform 1 from public.review_cards where word_date = v_word.word_date for update;
    if v_word.before is null or exists (
      select 1 from public.review_log
      where word_date = v_word.word_date and id <> p_id and reviewed_at >= v_word.reviewed_at
    ) then
      return false;
    end if;
    delete from public.review_log where id = p_id;
    if v_word.before = 'null'::jsonb then
      delete from public.review_cards where word_date = v_word.word_date;
    else
      update public.review_cards c set
        due_on = b.due_on, interval_days = b.interval_days, ease = b.ease,
        reps = b.reps, lapses = b.lapses
      from jsonb_populate_record(null::public.review_cards, v_word.before) b
      where c.word_date = v_word.word_date;
    end if;
    return true;
  end if;

  select * into v_deck from public.deck_log where id = p_id;
  if found then
    perform 1 from public.deck_cards
    where deck = v_deck.deck and card = v_deck.card for update;
    if v_deck.before is null or exists (
      select 1 from public.deck_log
      where deck = v_deck.deck and card = v_deck.card and id <> p_id
        and reviewed_at >= v_deck.reviewed_at
    ) then
      return false;
    end if;
    delete from public.deck_log where id = p_id;
    if v_deck.before = 'null'::jsonb then
      delete from public.deck_cards where deck = v_deck.deck and card = v_deck.card;
    else
      update public.deck_cards c set
        due_on = b.due_on, interval_days = b.interval_days, ease = b.ease,
        reps = b.reps, lapses = b.lapses
      from jsonb_populate_record(null::public.deck_cards, v_deck.before) b
      where c.deck = v_deck.deck and c.card = v_deck.card;
    end if;
  end if;
  return true;
end;
$$;

revoke all on function public.undo_review(uuid) from public, anon, authenticated;
grant execute on function public.undo_review(uuid) to service_role;
