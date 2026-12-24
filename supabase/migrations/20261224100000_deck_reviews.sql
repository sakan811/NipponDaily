-- Spaced repetition for the kanji and the kana, beside the words' own tables,
-- which stay as they are. A card is a kanji or a kana. Only the server's
-- secret key may reach any of it.
create table public.deck_cards (
  deck text not null check (deck in ('kanji', 'kana')),
  card text not null check (char_length(card) between 1 and 10),
  due_on date not null,
  interval_days integer not null check (interval_days >= 0),
  ease numeric(4, 2) not null check (ease >= 1.3),
  reps integer not null check (reps >= 0),
  lapses integer not null check (lapses >= 0),
  introduced_on date not null,
  primary key (deck, card)
);
create index deck_cards_due_on_idx on public.deck_cards (deck, due_on, card);

create table public.deck_log (
  id uuid primary key,
  deck text not null,
  card text not null,
  grade text not null check (grade in ('again', 'good')),
  reviewed_at timestamptz not null default now(),
  foreign key (deck, card) references public.deck_cards (deck, card)
);
create index deck_log_card_idx on public.deck_log (deck, card);

alter table public.deck_cards enable row level security;
alter table public.deck_log enable row level security;
revoke all on public.deck_cards, public.deck_log from public, anon, authenticated;
grant select, insert, update on public.deck_cards, public.deck_log to service_role;

-- The three functions below answer in the shape of review_state, record_review
-- and review_progress, key for key ("words" and "date" hold the cards), for
-- one deck, so the server reads every deck alike.
create function public.deck_review_state(p_deck text, p_today date, p_limit integer)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with cards as (select * from public.deck_cards where deck = p_deck)
  select jsonb_build_object(
    'due', coalesce((
      select jsonb_agg(d.card order by d.due_on, d.card)
      from (
        select card, due_on from cards
        where due_on <= p_today order by due_on, card limit p_limit
      ) d
    ), '[]'::jsonb),
    'dueCount', (select count(*) from cards where due_on <= p_today),
    'seen', coalesce((select jsonb_agg(card) from cards), '[]'::jsonb),
    'introducedToday', (select count(*) from cards where introduced_on = p_today),
    'nextDue', (select min(due_on) from cards where due_on > p_today)
  );
$$;

create function public.record_deck_review(
  p_id uuid, p_deck text, p_card text, p_grade text, p_today date, p_due_on date,
  p_interval_days integer, p_ease numeric, p_reps integer, p_lapses integer
)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from public.deck_log where id = p_id) then
    return false;
  end if;
  insert into public.deck_cards
    (deck, card, due_on, interval_days, ease, reps, lapses, introduced_on)
  values (p_deck, p_card, p_due_on, p_interval_days, p_ease, p_reps, p_lapses, p_today)
  on conflict (deck, card) do update set
    due_on = excluded.due_on, interval_days = excluded.interval_days,
    ease = excluded.ease, reps = excluded.reps, lapses = excluded.lapses;
  insert into public.deck_log (id, deck, card, grade) values (p_id, p_deck, p_card, p_grade);
  return true;
end;
$$;

create function public.deck_review_progress(
  p_deck text, p_today date, p_days integer, p_ahead integer, p_hard integer
)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with answers as (
    select card, grade, (reviewed_at at time zone 'Asia/Tokyo')::date as day
    from public.deck_log where deck = p_deck
  )
  select jsonb_build_object(
    'words', coalesce((
      select jsonb_agg(jsonb_build_array(card, interval_days) order by card)
      from public.deck_cards where deck = p_deck
    ), '[]'::jsonb),
    'answers', (select count(*) from answers),
    'studiedDays', (select count(distinct day) from answers),
    'days', coalesce((
      select jsonb_agg(jsonb_build_object('date', d.day, 'answers', d.answers, 'knew', d.knew) order by d.day)
      from (
        select day, count(*) as answers, count(*) filter (where grade <> 'again') as knew
        from answers where day > p_today - p_days and day <= p_today group by day
      ) d
    ), '[]'::jsonb),
    -- A card already late is waiting today.
    'due', coalesce((
      select jsonb_agg(jsonb_build_object('date', d.day, 'count', d.cards) order by d.day)
      from (
        select greatest(due_on, p_today) as day, count(*) as cards
        from public.deck_cards
        where deck = p_deck and due_on < p_today + p_ahead group by 1
      ) d
    ), '[]'::jsonb),
    'hard', coalesce((
      select jsonb_agg(jsonb_build_object('date', h.card, 'times', h.times) order by h.times desc, h.card)
      from (
        select card, count(*) as times from answers
        where grade = 'again' group by card having count(*) > 1
        order by times desc, card limit p_hard
      ) h
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.deck_review_state(text, date, integer) from public, anon, authenticated;
revoke all on function public.record_deck_review(uuid, text, text, text, date, date, integer, numeric, integer, integer) from public, anon, authenticated;
revoke all on function public.deck_review_progress(text, date, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.deck_review_state(text, date, integer) to service_role;
grant execute on function public.record_deck_review(uuid, text, text, text, date, date, integer, numeric, integer, integer) to service_role;
grant execute on function public.deck_review_progress(text, date, integer, integer, integer) to service_role;
