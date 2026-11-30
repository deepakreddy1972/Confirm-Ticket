-- ConfirmTicket database verification/reference SQL
-- Run only if you need to inspect the existing setup. Do not blindly recreate
-- policies or functions that already exist.

-- 1) Check columns
select table_name, column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and table_name in ('customers','events','bookings','payments')
order by table_name, ordinal_position;

-- 2) Check whether the booking RPC exists
select n.nspname as schema_name, p.proname as function_name,
       pg_get_function_identity_arguments(p.oid) as arguments
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'create_confirmticket_booking';

-- 3) Check RLS state
select relname as table_name, relrowsecurity as rls_enabled
from pg_class
where relname in ('customers','events','bookings','payments')
  and relnamespace = 'public'::regnamespace;

-- Expected RPC call from the browser:
-- supabase.rpc('create_confirmticket_booking',
--              { p_event_id: <event_id>, p_tickets: <1..10> });

-- 4) Security hardening for the booking RPC.
-- The function body must independently verify auth.uid() and customer ownership.
-- This prevents anonymous/public callers from invoking the SECURITY DEFINER RPC.
revoke all on function public.create_confirmticket_booking(bigint, integer) from public;
revoke all on function public.create_confirmticket_booking(bigint, integer) from anon;
grant execute on function public.create_confirmticket_booking(bigint, integer) to authenticated;
