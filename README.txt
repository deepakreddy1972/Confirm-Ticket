CONFIRMTICKET — AUTHENTICATION & BOOKING VERSION
================================================

Included files
- index.html       Main website
- style.css        Website styling
- script.js        Supabase login, registration, events, booking and history
- DATABASE_SETUP.sql  SQL function reference / checks

Supabase project configured
- Project URL: https://iwghecxsrhrqachnbmwv.supabase.co
- Browser key: Supabase publishable key (safe to include in a browser app)
- Do NOT add a service_role key or secret key to frontend files.

HOW TO OPEN
1. Extract this ZIP.
2. Open the ConfirmTicket folder.
3. Double-click index.html (internet connection is required for Supabase and CDN).
4. Register with your email and password, then login.
5. Open an event and try booking 1 ticket.

IMPORTANT DATABASE REQUIREMENTS
This frontend expects:
- customers: customer_id, full_name, email, phone, auth_user_id
- events: event_id, event_name, venue, event_date, available_seats, ticket_price
- bookings: booking_id, customer_id, event_id, tickets, booking_date, status, total_amount
- payments: payment_id, booking_id, amount, payment_method, payment_status, payment_date
- RPC function public.create_confirmticket_booking(p_event_id bigint, p_tickets integer)

The function should create the booking and its demo payment in one transaction, decrement
available_seats only when enough seats exist, and require an authenticated user. It must
not be executable by anon/public users. The site uses only the publishable key.

If signup asks you to confirm email:
- Open the confirmation email and click its link.
- Return to index.html and login.
For a classroom demo, you may disable email confirmation temporarily in Supabase
Authentication settings, if your instructor permits.

PAYMENT NOTE
This is a college project demonstration. The booking function records a demo UPI payment
entry only. It does not connect to a payment gateway and does not collect real money.

TROUBLESHOOTING
- "function not found": the RPC function name/signature is not deployed.
- "permission denied" / "row-level security": review table grants and RLS policies.
- "No customer profile": check the customers insert policy for authenticated users.
- Event list empty: confirm the events table has records and authenticated/anon SELECT
  access is allowed by its RLS policy.

Before final submission, test with a new student account and verify:
1. Registration/login works.
2. Events load.
3. Booking succeeds only when logged in.
4. Available seats decrease after booking.
5. Booking history shows only the signed-in customer's bookings.
