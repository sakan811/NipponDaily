-- The owner's answers on the free flashcards. They only say what was practised:
-- they never move a word in the review schedule. A card is a word's day, a
-- kanji or a kana. Only the server's secret key may reach any of it.
create table public.practice_log (
  id uuid primary key,
  deck text not null check (deck in ('word', 'kanji', 'kana')),
  card text not null check (char_length(card) between 1 and 10),
  knew boolean not null,
  answered_at timestamptz not null default now()
);
create index practice_log_card_idx on public.practice_log (deck, card);

alter table public.practice_log enable row level security;
revoke all on public.practice_log from public, anon, authenticated;
grant select, insert on public.practice_log to service_role;

-- One answer. A repeated id (a retry after a lost connection) changes nothing
-- and returns false.
create function public.record_practice(
  p_id uuid, p_deck text, p_card text, p_knew boolean
)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  insert into public.practice_log (id, deck, card, knew)
  values (p_id, p_deck, p_card, p_knew)
  on conflict (id) do nothing;
  return found;
end;
$$;

-- What those answers add up to: the days with any, and every card with its
-- answers, how many were right and whether the last was, newest first. A day
-- is a day in Japan, as everywhere in the app.
create function public.practice_progress(p_today date, p_days integer)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with answers as (
    select deck, card, knew, answered_at,
      (answered_at at time zone 'Asia/Tokyo')::date as day
    from public.practice_log
  )
  select jsonb_build_object(
    'days', coalesce((
      select jsonb_agg(jsonb_build_object('date', d.day, 'answers', d.answers, 'knew', d.knew) order by d.day)
      from (
        select day, count(*) as answers, count(*) filter (where knew) as knew
        from answers where day > p_today - p_days and day <= p_today group by day
      ) d
    ), '[]'::jsonb),
    'cards', coalesce((
      select jsonb_agg(jsonb_build_array(c.deck, c.card, c.answers, c.knew, c.last_knew) order by c.last_at desc, c.deck, c.card)
      from (
        select deck, card, count(*) as answers, count(*) filter (where knew) as knew,
          (array_agg(knew order by answered_at desc))[1] as last_knew,
          max(answered_at) as last_at
        from answers group by deck, card
      ) c
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.record_practice(uuid, text, text, boolean) from public, anon, authenticated;
revoke all on function public.practice_progress(date, integer) from public, anon, authenticated;
grant execute on function public.record_practice(uuid, text, text, boolean) to service_role;
grant execute on function public.practice_progress(date, integer) to service_role;
