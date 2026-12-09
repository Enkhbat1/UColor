-- Security hardening (2026-12-07).
-- TRUNCATE ignores RLS: browser roles never need it (nor REFERENCES/TRIGGER).
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke truncate, references, trigger on tables from anon, authenticated;
-- Signed-out visitors never write; signed-in users keep their RLS-limited access.
revoke insert, update, delete on all tables in schema public from anon;
-- Outgoing HTTP from the database is for server jobs only.
revoke execute on all functions in schema net from anon, authenticated;
-- Fixed search_path for the helper function.
alter function public.try_jsonb(text) set search_path = pg_catalog, public;
