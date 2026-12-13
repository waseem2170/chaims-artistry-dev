# Google Calendar → booking sync

This separate scheduled Cloudflare Worker complements the booking email Worker, which writes approved appointments to Google Calendar. No public endpoint accepts calendar sync changes. The signed payment-report endpoint can only add an unverified payment report to an existing pending reservation.

## Modes and deployment

The checked-in configuration starts disabled. `SYNC_ENABLED=true` enables scheduled processing.

- `SYNC_MODE=dev` processes only `TEST_BOOKING_IDS` (maximum 20), requires `calendarSyncTest: true` on each booking, and restricts recipients to `TEST_RECIPIENTS`.
- `SYNC_MODE=bookings` discovers confirmed bookings automatically. It scans 20 documents per scheduled run, ordered by start time and document ID, and checkpoints its cursor in `calendarSyncHealth/scan`. It includes appointments from the preceding 24 hours onward. A separate query retries pending email outbox entries, including cancelled bookings.

The cron runs once per minute. Larger lists take multiple runs to cycle through. Firestore reads, Worker invocations and Resend delivery count towards their respective quotas. Billing is not enabled by this code.

## Credentials and IAM

Encrypted secrets on `chaims-calendar-sync-dev`:

- `FIRESTORE_SYNC_SERVICE_ACCOUNT`: JSON for `chaims-calendar-sync-data@chaims-artistry.iam.gserviceaccount.com`.
- `GOOGLE_CALENDAR_SERVICE_ACCOUNT`: JSON for `chaims-calendar-sync@chaims-artistry.iam.gserviceaccount.com`, which has access to the CHAIMS Appointments calendar.
- `RESEND_API_KEY`: sending key for the verified domain.

The data account uses the custom role in `firestore-role.yaml`. Automatic discovery additionally requires `datastore.entities.list`. These IAM credentials bypass Firestore client security rules and are project-scoped, not restricted to the collections used by this application. No Authentication administration or billing rights are required. Calendar OAuth access is read-only in this Worker. Keep credentials out of GitHub, website files and chat.

Configure `FIREBASE_PROJECT_ID`, `GOOGLE_CALENDAR_ID`, `FROM_EMAIL`, `ADMIN_EMAIL` and `SITE_URL`. The website and sync currently share the same Firebase project and appointment calendar at the owner's request.

## Verification and behaviour

`SYNC_VALIDATE_ONLY=true` performs a read-only credential check on scheduled invocation, without booking changes or emails. Restore it to false for processing. This check does not verify query permission, database writes or email delivery.

A controlled live test verified a reschedule, cancellation, released locks and delivered customer emails on 27 October 2026. That deployment used the explicit test allowlist. Automatic discovery is a separate rollout: verify successful query logs after granting list permission and deploying the updated Worker.

Move an approved event to a future hourly start between 09:00 and 19:00 Belgium time, keeping its duration unchanged. Guest makeup takes 60 minutes and bridal 90 minutes per person; legacy bookings without a duration retain 180 minutes. Availability maintains one shared hour between appointments. Explicit cancellation releases the booking's locks. A missing/404 event is not interpreted as cancellation.

Unrelated, recurring, all-day, resized, conflicting and vacation-overlapping moves are rejected. Google Calendar cannot prevent the original UI edit; rejected moves require manual correction. Errors are recorded in `calendarSyncErrors`. With `SYNC_BUSY_EVENTS=true`, unrelated Busy events (including expanded recurrence and all-day events) block new bookings for the next 366 days. Free, cancelled and declined events are ignored. Only anonymous blocked hours are stored publicly. The existing travel buffer is retained. Removing or changing an event updates its blocks without removing website vacation blocks. Personal events never cancel or email existing customers. Unpaid requests are not approved by this Worker.

Booking changes, locks and email outbox are written together in a Firestore transaction. Emails use a saved appointment snapshot and a stable Resend idempotency key. Unchanged events do not resend emails. Retries older than 23 hours move to review rather than risk sending outside the provider's deduplication window. Inspect `calendarSyncOutbox` and `calendarSyncErrors` when troubleshooting.

Run local checks with `node --test calendar-sync/*.test.mjs *.test.mjs email-worker/*.test.mjs`.

Reference: https://firebase.google.com/docs/firestore/security/iam

Busy availability must be enabled in the deployed Worker using `SYNC_BUSY_EVENTS=true` with `SYNC_MODE=bookings`. Use the connected CHAIMS Appointments calendar. A complete Calendar snapshot is required before replacing blocks; failed reads retain existing blocks.

## December 2026 notification updates

Appointment sync now runs every minute, including minutes when unpaid holds are checked separately. A complete Calendar `updatedMin` feed prioritises recently changed owned events before the rolling 20-booking scan. The feed overlaps the previous successful checkpoint by two minutes; the rolling scan remains a fallback, including cancelled events whose ownership metadata is absent. This is polling, not an instant push notification: normally detection is on the next minute, followed by provider/inbox delivery. Conflicts still require manual resolution and do not send a false success email.

New Calendar changes create version-2 outbox records. Customer and owner notifications use distinct stable idempotency keys and persist each provider acceptance separately. Owner delivery retries do not resend accepted customer mail. Legacy pending notifications retain their original payload/key. A successful provider response is acceptance, not proof of inbox delivery; retries still stop for review after 23 hours. No new secrets or permissions are required.

### Rescheduling reliability update (8 December 2026)

Owner moves may use a future time today. Whole-hour starts (09:00–19:00), unchanged service duration and conflict checks remain required. A failed busy-period import retains existing availability blocks and no longer prevents appointment reconciliation. A conflicting appointment keeps the recent-change checkpoint from advancing, so it is retried. These changes require deploying the calendar-sync Worker bundle with its existing environment and secrets preserved; a GitHub Pages deployment alone does not activate the Worker.

## Customer payment reports

Deploy the updated email Worker and calendar-sync Worker together. On the email Worker set `PAYMENT_REPORT_ENDPOINT=https://chaims-calendar-sync-dev.waseem-malik1999.workers.dev/payment-report` (use the actual calendar-sync Worker URL if different). Enable `global_fetch_strictly_public` in both Workers’ compatibility flags (Settings → Runtime → Compatibility flags) for calls between their workers.dev addresses. The calendar Worker validates payment signatures through the email Worker’s read-only `/payment-link/verify` endpoint. The two Workers do not need matching Resend API keys. Do not copy any service-account key into the email Worker.

The email Worker first asks the calendar-sync Worker to record `paymentReportedAt`, then notifies the owner. The route validates the signed booking reference and expiry, reads the pending reservation, and uses the document version to avoid overwriting concurrent approval/cancellation. It never writes payment confirmation or booking status. The admin snapshot moves reported requests into Queued with a Payment reported label; manual review remains available. Existing 48-hour reservation expiry is unchanged.
