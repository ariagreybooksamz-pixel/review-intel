alter table public.products
  add column if not exists title text;

create table if not exists public.reviews (
  asin text not null,
  source_id text not null,
  title text,
  body text not null,
  rating numeric,
  reviewed_at text,
  verified boolean,
  raw jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (asin, source_id),
  foreign key (asin) references public.products(asin) on delete cascade
);

create index if not exists reviews_asin_idx on public.reviews(asin);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_reviews_updated_at on public.reviews;
create trigger set_reviews_updated_at
before update on public.reviews
for each row execute function public.set_updated_at();

alter table public.reviews enable row level security;
