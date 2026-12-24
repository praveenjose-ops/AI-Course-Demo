-- Classroom demo: more fictional FAQ examples for Sahaay.
-- Safe to run more than once. Existing questions are left unchanged.

alter table public.faq_entries
  add column if not exists category text not null default 'support';

update public.faq_entries
set category = 'orders'
where question = 'Where is my sample order?'
  and category = 'support';

update public.faq_entries
set category = 'returns'
where question = 'How do I return an item?'
  and category = 'support';

update public.faq_entries
set category = 'support'
where question = 'When is support open?';

insert into public.faq_entries (question, answer, is_published, category)
select question, answer, is_published, category
from (
  values
    (
      'Can I download a sample invoice?',
      'Yes. Open demo order SH-2048 and use the sample invoice INV-2048. No real payment was taken.',
      true,
      'orders'
    ),
    (
      'Has my sample order been packed?',
      'Demo order SH-2048 is packed and waiting for the fictional evening van.',
      true,
      'orders'
    ),
    (
      'Can I cancel a sample order?',
      'Yes, until the demo parcel is marked packed. Use sample cancel code CX-2048. No real order is cancelled.',
      true,
      'orders'
    ),
    (
      'When will a sample refund appear?',
      'A classroom refund is marked complete 2 demo days after the sample pickup. No real money moves.',
      true,
      'returns'
    ),
    (
      'Do I need a printer for a demo return?',
      'No. Show sample pickup code RT-118 on this page. No real label is printed.',
      true,
      'returns'
    ),
    (
      'Can I exchange a sample item instead of returning it?',
      'Yes. Choose demo exchange EX-77 for a fictional replacement in the same sample size.',
      true,
      'returns'
    ),
    (
      'How long does demo delivery take?',
      'Fictional metro orders arrive in 1 to 2 demo days. Sample remote pins can take 4 demo days.',
      true,
      'delivery'
    ),
    (
      'Can I change a sample delivery address?',
      'Yes, until the demo parcel is marked out for delivery. Use fictional address 14 Sample Lane, Pune.',
      true,
      'delivery'
    ),
    (
      'What if a sample parcel is delayed?',
      'The demo tracker shows fictional delay note DL-09. No real courier is contacted.',
      true,
      'delivery'
    ),
    (
      'Do I need an account to use this demo?',
      'No. This classroom page needs no login, password, or real customer profile.',
      true,
      'account'
    ),
    (
      'How do I reset a sample password?',
      'This demo has no real accounts. A practice reset would use fictional email student@example.test.',
      true,
      'account'
    ),
    (
      'Can I change the sample display name?',
      'Yes. The classroom profile can show a fictional name such as Meera Kapoor. No real profile is stored.',
      true,
      'account'
    ),
    (
      'Which sample payment methods are shown?',
      'The demo lists fictional UPI ID demo@sahaay and sample card ending 4242. Do not enter a real card.',
      true,
      'payments'
    ),
    (
      'Was I charged for a demo order?',
      'No. Sample order SH-2048 is marked paid with fictional receipt RC-55. No real charge was made.',
      true,
      'payments'
    ),
    (
      'Can I split a sample payment?',
      'The classroom checkout can show two fictional parts: demo wallet and sample card. No real money moves.',
      true,
      'payments'
    ),
    (
      'How do I contact the demo desk?',
      'Use this sample chat. The fictional desk email is help@example.test. No real message is sent.',
      true,
      'support'
    ),
    (
      'Is this chat a live AI assistant?',
      'No. Replies come from this page only and use the fictional FAQ examples.',
      true,
      'support'
    )
) as sample_faqs (question, answer, is_published, category)
where not exists (
  select 1
  from public.faq_entries existing
  where existing.question = sample_faqs.question
);
