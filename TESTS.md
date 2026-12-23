# Test record

## Local checks

Run `npm ci --ignore-scripts` followed by `npm test` using Node 24. The test server uses its own temporary database and simulated local email. No external services are contacted by these tests.

The release checks covered the following.

- All 33 page directories, including the root, five selectors, 24 inactive portal placeholders and three CJ account pages. Checked clean links, explicit index redirects, local assets and blocked access to backend files.
- Chromium at phone widths, using the Node demo and a static project under `/RezFlow/`. Verified selection, sign-in, direct access with a session, links back to the directory and disabled account inputs without a server.
- Progress with missing and complete answers, optional medical information and the three funding lists.
- Anonymous redirects for the portal path, slash and index variants, rejection of fake browser flags, cross-origin writes, verification and reset links, sign-out, disabling an account, private downloads and account separation.
- Reserved registration import, duplicate student numbers, restricted fields, upload types, changing funding, staff approvals, repairs, alerts, the Escort meeting point and note in the staff sheet snapshot, chat replies, transport readings, PIN release and duplicate writes.
- The four inactive n8n exports and their 23 matching paths. The sheet snapshot headers and row lengths were checked against `cjstudents/sheets/columns.json`.
- A Chromium walkthrough using synthetic data at desktop and phone sizes. The phone journey covered sign-up, the first form, saving the rest of the information, three uploads, both progress bars at 100%, refreshing, profile display, staff approval, repair logging, a change to Fixing, a security alert and a staff chat reply while a student message remained in draft. Sign-out returned the student to sign-in. The fallback map was checked with a sample position. Online tile access in the test browser encountered a certificate error.

## n8n validation

All four files passed the n8n workflow structural checker and imported into an isolated n8n 2.23.4 instance. In a disposable manual workflow, copies of all 23 Set nodes ran against synthetic bodies for a valid event, a repeat of the same event and an invalid ID. The observed accepted flags were true, true and false. A Set node maps data each time. It has no event history. No HTTP listener on the owner's server was tested.

To repeat the HTTP check on a test instance, use **Listen for test event** on `cj-log-snag` in 03-Residence before each POST. Use JSON content type and the Test URL shown in the editor.

```json
{
  "action": "snag",
  "test": true,
  "eventId": "00000000-0000-4000-8000-000000000001",
  "occurredAt": "2026-12-01T12:00:00Z"
}
```

1. Expect `accepted` true, `mode` test, `action` snag and the same ID.
2. Repeat the same body. Expect the same mapping with no external writes.
3. Change eventId to `bad`. Expect `accepted` false. Inspect the JSON field even if HTTP returns 200.
4. To check durable deduplication in the portal, run `npm test`. The integration test resubmits the same student request ID and verifies one ticket, then resubmits a staff Update_ID and verifies one reply.

## Before connecting real services

Use a separate test sheet. Confirm the Apps Script can reach the configured HTTPS origin and write one account, an Assigned repair and a staff reply. Verify an expired GPS reading is labelled correctly. Send test mail to a controlled inbox. Test the configured lease with a nonbinding sample PDF. Confirm file retention, resident isolation, proxy limits, backup restoration and monitoring before any operational use.

External SMTP, Google authorisation, a real driver feed, the hosted n8n listeners, physical devices and live dispatch have not been tested. There is no production activation in this package.
