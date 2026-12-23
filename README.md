# RezFlow

Open the home page, choose a residence, then choose a portal. **CJ Students → Student portal** is the only active portal. A signed-out visitor reaches sign-in and can choose **Create an account**. A signed-in student goes straight to their dashboard. The other portals have a short status page and a link back.

## Add this release to your GitHub repository

1. Extract the ZIP into a temporary directory. Its top level is the repository root. Place `index.html`, `assets/`, the five residence folders and the other supplied files alongside the existing `.git/` folder in your local checkout. Include the dotfiles. There is no extra `RezFlow/` parent folder to upload.
2. If you are updating an existing checkout, review the differences before committing. Preserve unrelated files, existing domain settings such as `CNAME`, and private server configuration. Keep credentials, student data and live workbooks outside the repository. The included `.env.example` and empty spreadsheet template are safe examples.
3. From the repository root run `npm ci --ignore-scripts` and `npm test` with Node 24. Review `git status` and the staged changes, then commit and push to the intended branch. The ZIP contains no Git history, remote settings or deployment credentials.

**Hosting** — GitHub stores the source. For working accounts, connect your Node 24 host to the repository root. Install with `npm ci --omit=dev --ignore-scripts`, start with `npm start`, supply the environment variables and use persistent storage. The included Dockerfile is another option. See [Set up rezflow.co.za](SETUP.md#run-on-rezflowcoza) for the steps.

GitHub Pages can preview the directory and account layouts at a custom domain or under a project path such as `/RezFlow/`. Pages cannot run the account service. On a static preview, the student portal redirects to sign-in and forms stay disabled. Use the Node server on the same origin for verification, sign-in, private uploads and student data. Do not publish a live data folder.

## Where each page lives

Each public folder contains its own `index.html`. Use the folder URL in links.

| Address | Page |
|---|---|
| `/` | Residence names |
| `/cjstudents/` | CJ Students portal selection |
| `/cjstudents/portal/` | Student portal, protected by a server session |
| `/cjstudents/signin/` | Sign-in and password reset |
| `/cjstudents/signup/` | Registration and verification |
| `/cjstudents/admin/` | Management portal, coming soon |
| `/cjstudents/maintenance/`, `/cjstudents/security/`, `/cjstudents/transport/` | Future staff portals |
| `/adowa/`, `/tkc/`, `/umojaresidence/`, `/billiongroup/` | Residence selectors with placeholder pages for all five roles |

The staff placeholders are separate from the working **Snags**, **Security** and **Transport** tabs in the CJ student portal. The student pages retain Nunito, the blue gradient and the visitor Escort request.

The directory uses shared files under `assets/`. CJ Students keeps its portal code, server modules, workbook and n8n imports in `cjstudents/assets/`, `cjstudents/lib/`, `cjstudents/sheets/` and `cjstudents/workflows/`. Commands run from the repository root. When upgrading from the earlier single-residence package, deploy this whole revision together and restart the Node service. Reuse your private `.env` and existing data volume. No new workbook or webhook import is needed for this directory change.

To add another residence later, add its folder name and display name to `directory.json`, run `npm run directory`, review the generated HTML, then commit it. Include the new folder in the Dockerfile if you use Docker. The directory generator manages the root, selectors and marked placeholder pages. It leaves the active CJ portal and hand-written portal replacements alone. There is no required build step for the supplied pages.

## 1. Try the portal with fictional data

Use Node.js **24.11 or newer in the 24 series** and npm. Open a terminal at the repository root.

```sh
npm ci --ignore-scripts
npm run demo
```

Open [the residence list](http://127.0.0.1:3030/) and choose **CJ Students → Student portal**. Use `nandi@example.test` and `MeetRezFlow!`. The demo creates a new temporary database and a sample shuttle location each time. It runs on the local computer only, with email delivery, sheet sync and webhook sending off. The example GPS reading ages just like a real reading. Stop it with Ctrl+C. Never enter real information into the demo.

## 2. Start an empty test installation

Copy `.env.example` to `.env`. On macOS or Linux use `cp .env.example .env`. Run `npm start`. With the default settings use [sign-up](http://127.0.0.1:3000/cjstudents/signup/) in the browser on that computer. The URL must use the same host and port as ORIGIN.

1. Create an account and choose a password of at least 10 characters. On the local loopback server with no SMTP host, the verification link appears in the server terminal. Open it, confirm the password and sign in. The same terminal receives test reset links. Treat them as private.
2. Enter first name, surname and student number once. Personal information asks for the remaining answers. Save partial answers any time. Medical information is optional. Open Documents, choose a funding source and upload the required files. Each file can be a JPG, PNG or PDF up to 5 MB.
3. To open residence services, approve the student and assign a room. In a second terminal in the same folder run the example below with the actual test number and room. You can also use Staff_Updates in the connected sheet.
4. Refresh the portal. Open Snags, choose a service and submit a request. Copy its full ticket ID. Change the repair status using the staff command or the sheet. The portal checks for changes every 10 seconds while visible.

```sh
npm run staff -- approve 01234 A-01
npm run staff -- snag S-REPLACE_WITH_TICKET_ID Assigned "A plumber has been assigned."
npm run staff -- Security 01234 "What floor are you on?"
npm run staff -- shuttle -25.748 28.220 23
```

The shuttle example writes **sample coordinates** to your own test database. Run these examples against an empty test installation, away from real operations.

**Next** — [Setup, all 23 webhook paths, staff actions and GPS](SETUP.md). The workbook is in `cjstudents/sheets/RezFlow-CJ-Template.xlsx`. Import only the four JSON files under `cjstudents/workflows/import/` into n8n. All are inactive.

## What to expect

- Signed-out visits to the portal redirect to sign-in. Browser storage flags do not grant access. Only verified, active accounts can start a session. By default anyone with a verified email can complete the initial application. Set `INVITE_ONLY=true` and reserve approved email addresses first to limit registration to your list.
- Home, My profile, Documents and lease information are available to signed-in students. Snags, security chat and alerts, transport, visitor requests and Wi-Fi details need residence approval and a room. The phone emergency option remains available from Security before approval.
- Snags include common areas, required photos for housekeeping, optional photos for other repairs, a history and maintenance chat. The progress line follows staff updates. Security has separate messages and alerts. Choose **Escort** to ask security to walk a visitor to the exit. Confirm the meeting point and add a note if needed. Test alerts do not contact emergency services. The phone links use the device dialler.
- Staff can respond by command or through the sheet. Visitor PINs only display after approval and expire 24 hours from the request. Test passes are not connected to a physical gate. Wi-Fi details come from the office. There is no router control.
- A lease needs a real PDF provided by the office. The original PDF, its checksum, the student's drawn signature and the acceptance time are stored separately. This does not stamp a PDF or certify legal validity.
- The local database is authoritative. The optional sheet is a staff copy with a queue for changes. The test webhooks only confirm receipt of test metadata. No live alerting, driver dispatch, production webhooks or mail credentials are supplied.

## Checks and maintenance

Run `npm test` for local tests using temporary data. See [TESTS.md](TESTS.md) for the checks and remaining integration work. All source is editable. There is no browser build step. Use `cjstudents/assets/style.css` for styling, `model.js` for field names and options, `portal.js` for portal screens and `cjstudents/lib/` for server logic. Keep the corresponding validations in sync. See [NOTICES.md](NOTICES.md) for asset sources and licences.
