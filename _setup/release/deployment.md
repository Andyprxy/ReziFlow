# Deployment and rollback

## Extract into the Pages source

1. Check out a fresh branch of the existing GitHub Pages repository. Identify the publishing folder in GitHub **Settings → Pages**. For the supplied RezFlow structure it is the repository root containing CNAME. Preserve any changes made after revision `3a983d527ec64dff04e31150e08c0c347c5d587a`.
2. Extract **one** archive directly into that folder and allow replacement of matching files. Both archives use root-relative repository entries. After extraction, `index.html`, `CNAME`, `platform/`, `phumelela/` and `_setup/` must be siblings. Keep the existing .git directory, repository settings and deployment history.
3. Review the resulting Git diff against `file-changes.csv`. The complete archive can also populate an empty checkout using the same layout. The changes archive requires the specified baseline or a reviewed compatible revision.
4. Run a local static server from that directory, for example `python3 -m http.server 8000 --bind 127.0.0.1`. Open the site from its HTTP root to exercise absolute links and ES modules. No dependency installation or page generation is needed for the website.
5. Back up the live n8n workflows, current webhook bindings, credential assignments, sheet structure and response data under the operator’s approved access controls. Keep these backups outside the public repository. Use the separate operational instructions in ../operations/. Test with a separate Google Sheet and staging webhooks. Verify server-side authorization for each staff scope, preflight from the Pages origin, duplicate retries and legacy row reads.
6. Schedule the questionnaire client and backend cutover together. An old client, an old append-only workflow or missing staff credentials can prevent a valid receipt or limit staff access. The release includes an inactive workflow template. A GitHub Pages deployment cannot activate it.
7. Review and merge the branch. Keep the original CNAME value, rezflow.co.za. Enable HTTPS in the existing Pages configuration. Retain the branch-root publishing configuration. Default Pages/Jekyll excludes underscore-prefixed setup folders. If using an artifact deployment, explicitly exclude all _setup directories, tests and reports from the published artifact while retaining them in source control.
8. Check direct HTTP responses at /, /platform/, /landlords/, /students/, /how-we-work/, /about/, /residences/, /demo/, /contact/ and /privacy/. Verify a missing route returns status 404 with the custom page. Open both questionnaires and the protected admin screens with approved staging credentials. Start Search Console submission using seo.md once the production URL checks pass.

The email enquiry form prepares a draft in the visitor’s email client. It does not operate a booking calendar or dispatch a message on the visitor’s behalf.

## Rollback

Revert the release commit through Git and redeploy the prior Pages revision. This removes newly introduced routes and restores overwritten files, including the previous homepage. Simply extracting the old tree over the new one would leave new files behind. If the release was mixed with newer work, revert the specific release changes from the file comparison.

For a questionnaire rollback, coordinate the frontend revision with its previously exported backend configuration during an agreed capture pause. Recheck webhook paths, credential bindings and CORS after switching. Retain successful records and reconcile submission IDs before reopening capture. Restoring application code does not require deleting existing responses. The source includes the historical Phumelela-only export; use the operator’s actual backup to restore the former live configuration.
