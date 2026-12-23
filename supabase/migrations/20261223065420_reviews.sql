-- The owner's spaced repetition. A word is named by its day (`/words/<date>`);
-- its text stays in the app. Only the server's secret key may reach any of it.

create table public.review_cards (
  word_date date primary key,
  due_on date not null,
  interval_days integer not null check (interval_days >= 0),
  ease numeric(4, 2) not null check (ease >= 1.3),
  reps integer not null check (reps >= 0),
  lapses integer not null check (lapses >= 0),
  introduced_on date not null
);
create index review_cards_due_on_idx on public.review_cards (due_on, word_date);

-- Every answer, kept so the schedule can be worked out again by another method.
create table public.review_log (
  id uuid primary key,
  word_date date not null references public.review_cards (word_date),
  grade text not null check (grade in ('again', 'hard', 'good', 'easy')),
  reviewed_at timestamptz not null default now()
);
create index review_log_word_date_idx on public.review_log (word_date);

alter table public.review_cards enable row level security;
alter table public.review_log enable row level security;
revoke all on public.review_cards, public.review_log from public, anon, authenticated;
grant select, insert, update on public.review_cards, public.review_log to service_role;

-- What a session needs, in one answer (a plain select stops at the API's row cap).
create function public.review_state(p_today date, p_limit integer)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'due', coalesce((
      select jsonb_agg(d.word_date order by d.due_on, d.word_date)
      from (
        select word_date, due_on from public.review_cards
        where due_on <= p_today order by due_on, word_date limit p_limit
      ) d
    ), '[]'::jsonb),
    'dueCount', (select count(*) from public.review_cards where due_on <= p_today),
    'seen', coalesce((select jsonb_agg(word_date) from public.review_cards), '[]'::jsonb),
    'introducedToday', (select count(*) from public.review_cards where introduced_on = p_today),
    'nextDue', (select min(due_on) from public.review_cards where due_on > p_today)
  );
$$;

-- One answer, saved whole or not at all. A repeated id (a retry after a lost
-- connection) changes nothing and returns false.
create function public.record_review(
  p_id uuid, p_word_date date, p_grade text, p_today date, p_due_on date,
  p_interval_days integer, p_ease numeric, p_reps integer, p_lapses integer
)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from public.review_log where id = p_id) then
    return false;
  end if;
  insert into public.review_cards
    (word_date, due_on, interval_days, ease, reps, lapses, introduced_on)
  values (p_word_date, p_due_on, p_interval_days, p_ease, p_reps, p_lapses, p_today)
  on conflict (word_date) do update set
    due_on = excluded.due_on, interval_days = excluded.interval_days,
    ease = excluded.ease, reps = excluded.reps, lapses = excluded.lapses;
  insert into public.review_log (id, word_date, grade) values (p_id, p_word_date, p_grade);
  return true;
end;
$$;

revoke all on function public.review_state(date, integer) from public, anon, authenticated;
revoke all on function public.record_review(uuid, date, text, date, date, integer, numeric, integer, integer) from public, anon, authenticated;
grant execute on function public.review_state(date, integer) to service_role;
grant execute on function public.record_review(uuid, date, text, date, date, integer, numeric, integer, integer) to service_role;
