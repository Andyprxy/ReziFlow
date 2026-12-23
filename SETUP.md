# RezFlow setup guide

Start at the repository root where `index.html`, `server.js` and `package.json` sit side by side. The home page and selectors need no credentials. Only CJ Students has an account service. The n8n sets below are optional for testing. Leave `TEST_HOOKS` blank for local demonstrations.

See [GitHub and directory structure](README.md) and [hosting](#run-on-rezflowcoza).

## Connect the four n8n sets

These are fresh n8n exports made from the calls in the supplied pages. They use the **Webhook → Edit Fields (Set)** pattern. The webhook returns the first JSON item from Set. No downstream writes or credentials are attached. Each path is a POST to `https://engine.automania.cloud/webhook-test/` followed by the path in the table.

1. In the n8n editor choose **Import from File** for each file in `cjstudents/workflows/import/`. Save each separately and leave it unpublished. Do not import `paths.json`. It is the server lookup table.
2. Open **03-Residence** and select **cj-log-snag**. The Method should be **POST**. The Path field should contain only `cj-log-snag`. Check that Test URL shows `https://engine.automania.cloud/webhook-test/cj-log-snag`. If the public host differs, have the n8n administrator check its public webhook URL and reverse proxy.
3. Select **Listen for test event**. From the repository root run `npm run hook -- cj-log-snag`. Check the Set output for `accepted: true`, `mode: test`, `action: snag` and the same event ID. No student, password or document is sent.
4. To trigger the same check from the portal, put `TEST_HOOKS=cj-log-snag` in `.env`, restart with `npm start` and listen again immediately before submitting a snag. Use a verified, approved test student. A successful check prints `n8n test received` in the server terminal. Use a comma-separated list to test several paths. Clear the setting when done. The isolated demo intentionally ignores this setting.
5. The listener is temporary and can stop after a request or timeout. Start it again for the next attempt. A 404 or timeout usually means the listener is no longer waiting or the URL is wrong. Check the saved request before trying another submission. The portal commits its own work even when a test listener is unavailable.

| Import file | Path field in Webhook | When it fires |
|---|---|---|
| 01-Accounts.json | `cj-signup` | Sign-up request handled |
| 01-Accounts.json | `cj-verify` | Email verified |
| 01-Accounts.json | `cj-signin` | Sign-in accepted |
| 01-Accounts.json | `cj-signout` | Sign-out handled |
| 01-Accounts.json | `cj-forgot-password` | Reset requested |
| 01-Accounts.json | `cj-reset-password` | Password changed |
| 02-Profile.json | `cj-init-profile` | Welcome form saved |
| 02-Profile.json | `cj-update-profile` | Personal information saved |
| 02-Profile.json | `cj-funding` | Funding selected |
| 02-Profile.json | `cj-documents` | Document stored |
| 02-Profile.json | `cj-profile-photo` | Profile picture stored |
| 02-Profile.json | `cj-sign-lease` | Lease accepted |
| 02-Profile.json | `cj-portal-state` | Initial portal data loaded |
| 03-Residence.json | `cj-request` | Office request created |
| 03-Residence.json | `cj-visitor-pin` | Visitor request saved |
| 03-Residence.json | `cj-log-snag` | Repair or common area issue saved |
| 03-Residence.json | `cj-housekeeping` | Housekeeping issue and photo saved |
| 03-Residence.json | `cj-maintenance-chat` | Student message to maintenance |
| 03-Residence.json | `cj-staff-sync` | Staff sheet sync completed |
| 04-Security-Transport.json | `cj-security-alert` | Security alert or test SOS recorded |
| 04-Security-Transport.json | `cj-security-chat` | Student message to security |
| 04-Security-Transport.json | `cj-driver-message` | Driver request recorded |
| 04-Security-Transport.json | `cj-shuttle-position` | GPS update processed |

The browser uses the protected same-origin API. The server sends only `eventId`, `action`, `occurredAt` and `test` to enabled webhook listeners. Set checks the action, UUID, time and test flag. A repeated valid ID is valid again in Set. Before adding any future downstream writes, add a durable unique event constraint or destination idempotency key, authenticate the webhook, and test duplicate delivery. Never place passwords, reset links or API credentials in Set fields.

The **Escort** request uses the existing `cj-security-alert` path. In the staff sheet, look for `Escort` under `Alert_Type` in `Security_Alerts`. This means the resident wants security to meet a visitor at the specified `Location` and walk them to the exit. The request is standard priority. The optional note appears under `Notes`. A test request does not dispatch a guard.

## Run on rezflow.co.za

The package contains a Node 24 server with SQLite. Run one instance with persistent storage. Serve the directory and CJ Students on the same origin. The Node server only exposes the registered pages, public assets and the CJ API with its protected downloads. Leave the source tree, database and server settings outside any static document root. GitHub Pages alone can preview the directory but cannot authenticate students.

1. Put the package outside the public web root. Run `npm ci --omit=dev --ignore-scripts`. Run as an unprivileged service user. Create a protected persistent data directory writable by that user. Use an encrypted disk and encrypted backups. Avoid network filesystems for SQLite.
2. Copy `.env.example` to `.env`. Set `ORIGIN=https://rezflow.co.za` without a trailing slash or path. For a local reverse proxy set `HOST=127.0.0.1` and `PORT=3000`. Set `DATA_DIR` to that private directory. Do not commit or upload the environment file or the database.
3. Enter your mail provider's `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and verified `MAIL_FROM`. Port 465 uses TLS and port 587 requires STARTTLS. HTTPS and real mail settings are mandatory for nonlocal use. Test delivery with a controlled mailbox first. Verification and reset links expire after 30 minutes. Sign-in sessions last eight hours. Sign-out, password reset and disabling an account revoke access.
4. Set `INVITE_ONLY=true` if only students on the CJ list may register. Reserve them before opening sign-up. Enter an approved on-site security number in `SECURITY_PHONE` if available. Set `LEASE_PDF` to a private local PDF up to 15 MB only when the residence has authorised its use.
5. Run `npm start` under your normal service manager. The optional Dockerfile uses `/data` for storage. In a container set `HOST=0.0.0.0` and `DATA_DIR=/data`, mount a persistent volume writable by the node user and bind the published port to the proxy only. Mount a lease file read-only if needed.
6. For a dedicated RezFlow host, forward requests to the app in your HTTPS nginx server. Merge this example with your existing configuration. Preserve the original host and browser Origin. Set `TRUST_PROXY=true` only if the Node service is private and the proxy always overwrites X-Real-IP. Preserve any more specific routes for unrelated sites or services. Disable CDN caching here and remove any old cached portal pages or service workers.

```nginx
location / {
    client_max_body_size 8m;
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $http_host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-Proto https;
    proxy_cache off;
}
```

7. Open `/`, select CJ Students and check the five portal entries. Verify that `/cjstudents/api/ready` returns a JSON reply with `service` set to `cjstudents`. Check `/cjstudents/portal/` in a private window. It must redirect to `/cjstudents/signin/`. Check that `/cjstudents/api/state` returns 401 while signed out. Confirm sign-up, mailbox verification, room approval, a private upload and sign-out before admitting students.

**Before live use**, agree who handles messages, gate access, urgent incidents and repair requests. Test mail delivery, file scanning, permissions, retention and backup recovery with the residence. The current setup records requests and exposes them to authorised staff. It has no automatic emergency dispatch, access-control integration, driver notifications or router management. A staff command can approve a partly completed profile for testing or an existing resident. Approval is a manual decision.

## Bring across existing registrations

Keep the original workbook private and unchanged. The new template contains no people. Do not paste the existing workbook into the sync tabs, which are refreshed from the database.

1. Have an authorised staff member check the email, student number and room for every record. Export only `Registration_Hub` as a UTF-8 CSV in a private folder. Keep student numbers and phone numbers as text. Remove password, verification and reset columns from this working copy. Keep the original header names, particularly `Email_Address`, `Student_Number`, `First_Name`, `Surname` and `Account_Status`.
2. Back up the new database. Run the first command for a dry run. Resolve conflicts before the second command. Use the correct database environment.

```sh
npm run migrate -- /private/Registration_Hub.csv
npm run migrate -- /private/Registration_Hub.csv --apply
```

3. Only unique, active rows with valid identities are reserved. The tool skips ambiguous duplicates, inactive records and existing accounts. It carries over supported profile fields, funding and approved rooms. It excludes passwords, old tokens, document links, signatures, chat and ticket history. Only run the import on reviewed records. Delete the working CSV securely after reconciliation.
4. These students must use **Create account** with the reserved email, set a new password, verify the email and sign in. No bulk email is sent. They will see their saved details and must upload new documents. Old passwords never authenticate against this installation. To reserve one email instead, use `npm run staff -- invite student@example.test 01234`.

## Connect the staff sheet

1. Upload `cjstudents/sheets/RezFlow-CJ-Template.xlsx` as a new private workbook to your own Drive and convert it to Google Sheets. Keep names and row 1 headers intact. Excel alone can display the template. Automatic synchronisation uses the included Google Apps Script.
2. Generate a secret on the server with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Put the result in `SHEET_KEY` in the server environment and restart. Never put it in a cell.
3. On the new Google Sheet open **Extensions → Apps Script**. Replace the editor's starter code with the contents of `cjstudents/sheets/Sync.gs`. Under **Project Settings → Script properties**, add `PORTAL_ORIGIN` with `https://rezflow.co.za` and `SHEET_KEY` with that same secret. Use the actual HTTPS test origin if testing elsewhere. Restrict spreadsheet and script editing to trusted staff. Editors have access to student information and privileged operations.
4. Run `syncRezFlow` once and authorise it under the intended account. Reload the sheet and choose **RezFlow → Sync now**. Confirm a test profile appears in Registration_Hub. To repeat automatically, add a time-driven trigger for `syncRezFlow` every minute. Monitor Apps Script quotas and execution errors. The script requires a reachable HTTPS server.
5. Only **Staff_Updates** and **Live_Telemetry** are staff inputs. The sync refreshes the other data tabs from SQLite and can clear their existing rows. The START.HERE instructions are left alone. The original housekeeping reports share Maintenance_Logs under Housekeeping. Security and maintenance use separate channels in Messages.

### Enter staff actions

Add one row in `Staff_Updates`. Use columns A–D for Action, Target, Value and Note. Leave Update_ID and Result blank. Run Sync now. Read Result. After an error correct the issue in a new row. A retry of an already saved Update_ID does not repeat that action. Process up to 100 new rows per sync.

| Action | Target | Value | Note |
|---|---|---|---|
| `invite` | Email | Optional student number | Student still needs to sign up |
| `approve` | Student number | Room, e.g. B-204 | Optional message |
| `review` | Student number | Requested correction | Optional detail |
| `snag` | Ticket_ID | Logged, Assigned, Fixing or Resolved | Visible repair update |
| `alert` | Alert_ID | Recorded, Acknowledged, On the way or Resolved | Visible security update |
| `Security` | Student number | Reply text | Leave blank |
| `Maintenance` | Student number | Reply text | Leave blank |
| `driver` | Message_ID | Seen, Accepted or Declined | Optional reply |
| `visitor` | Visit_ID | Approved, Declined or Used | Optional reply |
| `request` | Request_ID | Approved, Declined or Closed | Optional reply |
| `notice` | Leave blank | Title | Announcement for all students |
| `disable` or `enable` | Email | Leave blank | Revokes existing sessions |

Use the exact spelling and case shown. Marking a room change request approved records the office response. Update the actual room separately with `approve`. Reply only after checking the student and request ID.

The same actions work locally with `npm run staff -- ACTION TARGET VALUE NOTE`. Use quotes around text with spaces. Set an individual network and password using the local `wifi` action, with the student number as Target, network as Value and password as Note. Use a private administrative environment. Avoid keeping sensitive arguments in shell history or logs.

The legacy Doc URL columns show private file references. To retrieve an authorised copy on the server use `npm run staff -- export ACCOUNT_ID SLOT /private/unused-filename`. Get Account_ID from Registration_Hub. Slots are `id`, `reg`, `fund`, `payslip`, `avatar`, `lease`, `signature`, or a full ticket ID for a repair photo. The tool prints the file type and refuses to overwrite a file. Treat attachments as untrusted and scan them before opening.

## Connect transport

The map opens over Pretoria and waits for actual coordinates. Location permission is optional and used to show the student on the device. The map shows straight-line distance when available. A reading older than two minutes is marked as the last known location. The bundled central Pretoria map covers gaps in online tiles.

- **Sheet option.** Use only row 2 of `Live_Telemetry`. Enter driver ID, latitude, longitude, speed in km/h and the GPS reading time in A–E. Example values are `TEST01`, `-25.748`, `28.220`, `23` and an ISO timestamp with timezone such as `2026-06-01T07:30:00+02:00`. Use the actual reading time. Run Sync now. For automatic sync, allow up to the sheet trigger interval plus one portal refresh.
- **Direct GPS option.** Generate a second random key, set `POSITION_KEY` and restart. Have the trusted driver backend send HTTPS POST requests to `/cjstudents/api/position` on the portal host with the header `X-Position-Key` and a JSON object containing `Driver_ID`, `Latitude`, `Longitude`, `Speed` and `Timestamp`. Use the same field meanings as the sheet. Never give the driver the staff sheet secret or put either secret in browser code. The endpoint only accepts positions and returns an acknowledgement. The current version shows one residence shuttle, using the newest valid reading. No live feed is supplied.
