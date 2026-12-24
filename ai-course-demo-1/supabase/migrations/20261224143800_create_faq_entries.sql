-- Classroom demo: fictional FAQ table for Sahaay.
-- Paste this whole file into the Supabase Dashboard SQL Editor and run it.
-- Do not use a service role key or any secret key for this step.

create table if not exists public.faq_entries (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  answer text not null,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.faq_entries enable row level security;

revoke all on table public.faq_entries from anon, authenticated;
grant select on table public.faq_entries to anon, authenticated;

drop policy if exists "Public can read published FAQ entries" on public.faq_entries;

create policy "Public can read published FAQ entries"
  on public.faq_entries
  for select
  to anon, authenticated
  using (is_published = true);

insert into public.faq_entries (question, answer, is_published)
select question, answer, is_published
from (
  values
    (
      'Where is my sample order?',
      'Demo order SH-2048 left the fictional Pune warehouse this morning and is due tomorrow.',
      true
    ),
    (
      'How do I return an item?',
      'Open a demo return within 7 days. Use sample pickup code RT-118. No real parcel is collected.',
      true
    ),
    (
      'When is support open?',
      'This classroom demo is always open. The fictional desk hours are 9:00 to 18:00 IST, Monday to Friday.',
      true
    )
) as sample_faqs (question, answer, is_published)
where not exists (
  select 1
  from public.faq_entries existing
  where existing.question = sample_faqs.question
);
