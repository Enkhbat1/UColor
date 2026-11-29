-- Website health log, visible in the Supabase dashboard (Table Editor → site_health).
-- Every 5 minutes pg_cron calls <site_url>/api/health with pg_net and stores the result.
-- Set the URL once the site is deployed:
--   update public.site_config set value = 'https://your-domain.com' where key = 'site_url';
create extension if not exists pg_net;
create extension if not exists pg_cron;

create table if not exists public.site_config (
  key   text primary key,
  value text
);
insert into public.site_config (key, value) values ('site_url', null) on conflict do nothing;

create table if not exists public.site_health (
  id          bigserial primary key,
  checked_at  timestamptz not null default now(),
  healthy     boolean,          -- true = every check passed (HTTP 200)
  status_code int,
  database_ok boolean,
  auth_ok     boolean,
  email_ok    boolean,
  error       text,
  request_id  bigint
);
create index if not exists site_health_checked_at on public.site_health (checked_at desc);

-- Dashboard-only: no API access for site visitors.
alter table public.site_config enable row level security;
alter table public.site_health enable row level security;
revoke all on public.site_config, public.site_health from anon, authenticated;

create or replace function public.try_jsonb(t text) returns jsonb
language plpgsql immutable as $$
begin return t::jsonb; exception when others then return null; end $$;

create or replace function public.site_health_tick() returns void
language plpgsql security definer set search_path = public, net as $$
declare url text;
begin
  -- 1) Collect responses to earlier requests.
  update public.site_health h set
    status_code = r.status_code,
    healthy     = (r.status_code = 200),
    database_ok = (try_jsonb(r.content) #>> '{checks,database,ok}')::boolean,
    auth_ok     = (try_jsonb(r.content) #>> '{checks,auth,ok}')::boolean,
    email_ok    = (try_jsonb(r.content) #>> '{checks,email,ok}')::boolean,
    error       = coalesce(r.error_msg, case when r.timed_out then 'Хугацаа хэтэрсэн' end)
  from net._http_response r
  where r.id = h.request_id and h.status_code is null and h.error is null;

  -- 2) No answer at all after 2 minutes → the site is unreachable.
  update public.site_health set healthy = false, error = 'Сайт хариу өгсөнгүй'
  where status_code is null and error is null and checked_at < now() - interval '2 minutes';

  -- 3) Keep two weeks of history.
  delete from public.site_health where checked_at < now() - interval '14 days';

  -- 4) Fire the next check.
  select value into url from public.site_config where key = 'site_url';
  if coalesce(url, '') = '' then return; end if;
  insert into public.site_health (request_id)
  values (net.http_get(rtrim(url, '/') || '/api/health', timeout_milliseconds := 10000));
end $$;

revoke execute on function public.site_health_tick(), public.try_jsonb(text) from public, anon, authenticated;

select cron.schedule('site-health', '*/5 * * * *', 'select public.site_health_tick()');
