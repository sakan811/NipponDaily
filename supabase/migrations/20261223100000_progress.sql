-- What the saved answers add up to, for the owner's progress page. It only
-- reads. A day is a day in Japan, as everywhere in the app.
create function public.review_progress(
  p_today date, p_days integer, p_ahead integer, p_hard integer
)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with answers as (
    select word_date, grade, (reviewed_at at time zone 'Asia/Tokyo')::date as day
    from public.review_log
  )
  select jsonb_build_object(
    'words', coalesce((
      select jsonb_agg(jsonb_build_array(word_date, interval_days) order by word_date)
      from public.review_cards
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
    -- A word already late is waiting today.
    'due', coalesce((
      select jsonb_agg(jsonb_build_object('date', d.day, 'count', d.words) order by d.day)
      from (
        select greatest(due_on, p_today) as day, count(*) as words
        from public.review_cards where due_on < p_today + p_ahead group by 1
      ) d
    ), '[]'::jsonb),
    'hard', coalesce((
      select jsonb_agg(jsonb_build_object('date', h.word_date, 'times', h.times) order by h.times desc, h.word_date)
      from (
        select word_date, count(*) as times from answers
        where grade = 'again' group by word_date having count(*) > 1
        order by times desc, word_date limit p_hard
      ) h
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.review_progress(date, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.review_progress(date, integer, integer, integer) to service_role;
