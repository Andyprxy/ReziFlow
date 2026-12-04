# Release change log

## Public website

The original homepage is replaced by the new residence story. The public release has 12 indexable destinations and a custom 404. Platform, landlords, students, implementation, about, residence access, demo room, contact and privacy have dedicated URLs. Two capability pages cover occupancy and maintenance in detail.

The marketing pages share locally hosted typography, a navigation and footer system, CSS and vanilla JavaScript. Each destination has its own complete HTML document, descriptive metadata and canonical URL. A new XML sitemap lists the 12 public destinations. The existing enquiry channel remains admin@rezflow.co.za.

The demo room retains the student, management and onboarding videos. The landlord and student selectors open read-only tours of the original interfaces using local fictional records. The original portal routes remain available under their existing paths. The residence directory links to genuine source routes, including the two questionnaire hubs. The formerly empty /adowa/ root now leads to its existing sign-in screen.

## Operational changes

The release comparison covers all 128 files in the approved source revision. It preserves every original path. Of those files, 96 are byte-identical and 19 differ only by a search-indexing meta tag. The remaining 13 are the redesigned homepage and the targeted questionnaire/admin changes listed below.

For **each** of phumelela/ and ekaya/:

- assets/device.js and assets/student.js handle the response ID, tab-scoped retry state, matching backend receipt and new-response reset.
- students/index.html adds the consecutive capture action and updates completion instructions.
- assets/config.js and assets/admin.js support scoped staff feeds and host-residence defaults.
- admin/index.html supplies the required dashboard controls. The eKaya repair restores the controls expected by its existing JavaScript. Both residences retain their own identity.

The live CNAME and original media remain byte-identical. The admin, maintenance, security, Adowa and CJ portal application logic is retained. No integration endpoint was called to capture screenshots. The added _setup/operations/ material supplies a staging template, private sheet writer and isolated tests. The old Phumelela setup export stays in its original location for comparison.

The file comparison lists every new or changed release file with its baseline and release digest, except the manifest’s own digest. The changes ZIP is checked by applying its file contents to the pinned baseline and comparing the resulting file map to the complete ZIP.
