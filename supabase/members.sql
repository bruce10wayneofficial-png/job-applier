-- Run after creating both confirmed Supabase Auth users.
-- Replace these two addresses. The transaction fails unless both users exist.
begin;
insert into public.pilot_members(slot,user_id)
values
 (1,(select id from auth.users where lower(email)=lower('first@example.com') and email_confirmed_at is not null)),
 (2,(select id from auth.users where lower(email)=lower('second@example.com') and email_confirmed_at is not null));
commit;
