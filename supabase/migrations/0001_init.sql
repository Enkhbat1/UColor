-- Ucolor Phase 3 schema. No photos are ever stored: only computed numbers and color codes.

-- Per-user settings, including explicit consent to keep analysis history.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  history_consent boolean not null default false,
  consent_at timestamptz,
  created_at timestamptz not null default now()
);

-- Saved analysis results (numbers only).
create table if not exists public.analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  season text not null,
  runner_up text not null,
  skin_hex text not null check (skin_hex ~ '^#[0-9A-Fa-f]{6}$'),
  undertone text not null,
  depth_label text not null,
  confidence real,
  traits jsonb,
  created_at timestamptz not null default now()
);
create index if not exists analyses_user_idx on public.analyses (user_id, created_at desc);

-- Starred colors.
create table if not exists public.saved_colors (
  user_id uuid not null references auth.users (id) on delete cascade,
  hex text not null check (hex ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default now(),
  primary key (user_id, hex)
);

-- Wardrobe: the user's own clothes, described by a color code.
create table if not exists public.wardrobe_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  category text not null,
  hex text not null check (hex ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default now()
);
create index if not exists wardrobe_user_idx on public.wardrobe_items (user_id, created_at desc);

-- Product catalog for ΔE-based recommendations (public read, admin write).
create table if not exists public.products (
  id text primary key,
  name text not null,
  brand text not null,
  category text not null check (category in ('clothing', 'makeup', 'accessory')),
  kind text not null,
  hex text not null check (hex ~ '^#[0-9A-Fa-f]{6}$'),
  url text,
  active boolean not null default true
);

-- Row Level Security: every user sees and changes only their own rows.
alter table public.profiles enable row level security;
alter table public.analyses enable row level security;
alter table public.saved_colors enable row level security;
alter table public.wardrobe_items enable row level security;
alter table public.products enable row level security;

create policy "own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

-- History can only be written once the user has explicitly consented.
create policy "read own analyses" on public.analyses
  for select using (auth.uid() = user_id);
create policy "insert own analyses with consent" on public.analyses
  for insert with check (
    auth.uid() = user_id
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.history_consent)
  );
create policy "delete own analyses" on public.analyses
  for delete using (auth.uid() = user_id);

create policy "own saved colors" on public.saved_colors
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own wardrobe" on public.wardrobe_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "anyone reads active products" on public.products
  for select using (active);
