# Public product demonstrations

The landlord explorer opens three departments for Adowa Living (applications, occupancy and maintenance) and the same departments plus housekeeping for CJ Students. The student explorer opens the original resident home, service tabs and room information for either configuration. The selection is visible in the tour URL, so links can be shared or opened in a separate tab.

## Source and isolation

The previous homepage pointed visitors straight into operational environments. The administration shell and student portals in the baseline use external n8n webhooks. The resident portals also read a browser session shared under the original operational storage key. Those URLs and that storage are unsuitable for a publicly accessible demonstration.

The tour at `/demo/tour/` uses copies of the existing management shell, its occupancy, maintenance and student-hub modules, the CJ Students housekeeping module and both existing resident portal layouts. The demo copies use the original local artwork and styling. Four department screens share two residence configurations. The resident screens retain their existing distinct service layouts.

The screens read invented records from an in-memory fixture in `demo/tour/screens/sample.js`. No network service supplies them. The fixture rooms determine demo bed capacity. Production webhook calls and browser persistence have been removed from the demo copies. Submissions, uploads and dispatch actions are unavailable in the tours. The host uses an opaque-origin sandbox without form, pop-up, location or same-origin permissions. Each screen also sets a restrictive content policy including `connect-src 'none'` and `form-action 'none'`. Core styles, fonts and icons are local, with third-party licenses beside them. The public sign-in links stay in Residence access.

Nine screen captures under `public-assets/previews/` are taken from the rendered sample screens. These include residence-specific captures for departments that share a module. The optional onboarding poster is an additional frame taken from the supplied MP4.

## Verification

Chromium opened all seven residence-and-department combinations and both student tours. In the sample occupancy screens, the initial table contained A-104 and the Block B filter removed it. Selecting Maintenance through the native sidebar opened that department. Both maintenance queues contained fictional ticket DEMO-R23. Applications showed two pending records. The CJ housekeeping ledger contained B-208. Both student portals showed the sample resident and opened their maintenance service tab. Request recording registered zero external requests, and the exercised paths produced zero uncaught JavaScript exceptions.

The demo room exposes all three original local MP4 files with player controls and a direct-file link. The student film is 90 seconds, the management film is approximately 105 seconds, and onboarding is approximately 16 seconds. Browser checks exercised the video panels and confirmed the previously opened panel closed. No human-reviewed dialogue captions accompanied these files. The text beside the films summarises their content.

## Updating the demos

Keep changes to the demo screens separate from their operational source files. When a source interface changes, compare its markup, styling and read model with its tour copy. Wire new read-only views to fixtures, and exercise them with external networking blocked. Keep transactions in the operational environment only. Re-capture the selected sample screens after changing the UI.
