-- Newer Supabase projects no longer auto-grant table privileges to the API roles.
-- Grant only what the app uses; row-level security (0001) still limits each user to their own rows.
grant usage on schema public to anon, authenticated;

grant select on public.products to anon, authenticated;

grant select, insert, update, delete on public.profiles       to authenticated;
grant select, insert, update, delete on public.analyses       to authenticated;
grant select, insert, update, delete on public.saved_colors   to authenticated;
grant select, insert, update, delete on public.wardrobe_items to authenticated;
