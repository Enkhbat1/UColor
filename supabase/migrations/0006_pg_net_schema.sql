-- pg_net can't be relocated, so recreate it outside the public schema (its functions stay in schema "net").
create schema if not exists extensions;
drop extension if exists pg_net;
create extension pg_net schema extensions;
revoke execute on all functions in schema net from public, anon, authenticated;
revoke usage on schema net from public, anon, authenticated;
-- Health checks follow the new domain.
update public.site_config set value = 'https://ucolor.mn' where key = 'site_url';
