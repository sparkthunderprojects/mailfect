/*
# Consent records for double opt-in (GDPR / PECR / CAN-SPAM proof of consent)

- contacts.consented_at may be null while a sign-up is waiting for confirmation.
- contacts: consent_ip, consent_user_agent, consent_text, consent_url (what they saw, where),
  confirmation_sent_at, confirmed_ip, confirmed_user_agent.
- forms: consent_text (wording shown under the button), privacy_url.
*/
alter table public.contacts alter column consented_at drop not null;
alter table public.contacts
  add column if not exists consent_ip text,
  add column if not exists consent_user_agent text,
  add column if not exists consent_text text,
  add column if not exists consent_url text,
  add column if not exists confirmation_sent_at timestamptz,
  add column if not exists confirmed_ip text,
  add column if not exists confirmed_user_agent text;
alter table public.forms
  add column if not exists consent_text text,
  add column if not exists privacy_url text;
