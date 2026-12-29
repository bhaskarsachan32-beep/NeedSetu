# NeedSetu Service Booking Platform

A runnable Node.js + SQLite starter for the NeedSetu business.

## Included
- Responsive homepage with all six service categories
- Customer registration, login and logout
- Service booking requests (guest booking is allowed)
- Booking ID + phone number status tracking
- Customer booking history
- Service-partner application form
- Admin dashboard for booking and partner-request status updates
- Online/cash payment preference capture (no money is collected by this starter)

## Run locally
1. Install Node.js 20 or newer.
2. Extract this ZIP and open a terminal in this folder.
3. Run `npm install`.
4. Copy `.env.example` to `.env`.
5. Change `SESSION_SECRET` and `ADMIN_PASSWORD` in `.env`.
6. Run `npm start`.
7. Open http://localhost:3000

Default admin email is `sachana703@gmail.com`. Set a strong admin password in `.env` before running. The default password shown in `.env.example` is only a setup placeholder and must be changed.

## Important before public launch
- Deploy behind HTTPS and set `NODE_ENV=production`.
- Use a strong, private `SESSION_SECRET` and admin password.
- Add privacy policy, terms, refund/cancellation policy and consent/retention practices.
- Configure a real payment gateway (for example, a supported Indian payment provider) using its official server-side SDK and verified webhook flow. Do not collect or store card/UPI PIN/OTP details in this app. Online payment is currently a preference only; no payment is processed.
- Add provider verification, service-area/availability management, customer notifications, backups and monitoring.
- Confirm service coverage and operational capacity before advertising all-district coverage.
- Have a responsible adult/business operator handle merchant onboarding, contracts, customer data and public deployment where required.

This is a functional starter application, not a production-audited marketplace. It does not automatically assign technicians, calculate live quotes, or process payments.
