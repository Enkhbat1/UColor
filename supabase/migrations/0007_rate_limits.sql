-- Shared rate limits for costly API routes (PDF, email, payments, contact form).
-- In-memory limits only count per server instance; this one counts across all of them.
create table if not exists public.rate_hits (
  key text not null,
  at timestamptz not null default now()
);
create index if not exists rate_hits_key_at on public.rate_hits (key, at);
alter table public.rate_hits enable row level security;
revoke all on public.rate_hits from public, anon, authenticated;

-- Records a hit for p_key and returns true if the key is over p_max hits in the last p_window seconds.
create or replace function public.rate_hit(p_key text, p_max int, p_window int)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare n int;
begin
  perform pg_advisory_xact_lock(hashtext(p_key));
  delete from public.rate_hits where key = p_key and at < now() - make_interval(secs => p_window);
  select count(*) into n from public.rate_hits where key = p_key;
  if n >= p_max then return true; end if;
  insert into public.rate_hits (key) values (p_key);
  -- Occasionally sweep keys nobody has touched for a day.
  if random() < 0.01 then delete from public.rate_hits where at < now() - interval '1 day'; end if;
  return false;
end $$;
revoke execute on function public.rate_hit(text, int, int) from public, anon, authenticated;
grant execute on function public.rate_hit(text, int, int) to service_role;
