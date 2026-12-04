# Public release verification

## Browser and route coverage

Tested the assembled static site with Chromium 156, Playwright and Python’s local HTTP server. The checks used the custom-domain directory layout at the server root, with outbound requests to other hosts blocked. The following results apply to the packaged frontend and its local sample records.

| Check | Result |
| --- | --- |
| Rendered public pages | The 12 sitemap destinations and custom 404 document loaded directly. Each had one H1, a unique title and description, a canonical, Open Graph image metadata and parseable JSON-LD. All images in the public pages had an alt attribute. |
| Links and asset references | 682 same-origin href, src, srcset, poster or form-action references resolved across the public pages, separate tour wrapper and Adowa entry page. All 44 fragment references pointed to existing IDs. All visible public navigation links used directory URLs or fragments. |
| Residence and department routes | All 51 source-index routes and the extensionless admin asset included in the operational route check returned HTTP 200 locally. This verifies file preservation and routability. Backend authorization and service actions require separate tests. |
| Responsive layout | 13 public documents at 320, 390, 768 and 1440 CSS pixels. All 52 checks passed with no document-level horizontal overflow. No unhandled JavaScript exceptions appeared during page loads. |
| Progressive enhancement | With JavaScript disabled, every public document contained readable content, including 520 visible words on the homepage. The demo tour wrapper offers a link to recorded walkthroughs when scripting is disabled. |
| Browser navigation and focus | Mobile menu opening, initial link focus, Escape, focus restoration, current-page indication, refresh, browser back/forward and Ctrl-click to open a separate tab passed. The footer returned the viewport to the top. |
| Motion and storytelling | Verified the native cross-document transition in Chromium, the footer wordmark reveal, scroll-driven connection illustration, keyboard step selection, timed workflow progression, replay and pause. The reduced-motion run disabled the observed animation effects while the controls remained usable. |
| Enquiry and FAQ | Confirmed required-field validation, locally prepared mailto draft, manual-copy content and clearing a stale draft when an input changed. No message was sent. FAQs opened with a click and closed using the keyboard. |
| Department and student selectors | Selected all seven property/department combinations and both resident portals. Each preview image decoded, the URL matched the selection and the full isolated tour loaded a corresponding interface with readable content. Tested the last methodology stage and its active link. |
| Walkthrough playback | Chromium played all three bundled MP4s from localhost. Their durations were approximately 90, 105 and 16 seconds. All used native controls and deferred loading. |
| External requests | The exercised marketing pages, selectors, nine sample tours and videos made no external-host requests. |
| Automated accessibility | axe-core 4.14.1 reported zero WCAG 2.0/2.1 A/AA rule violations on the 13 public documents at 1440 pixels with reduced motion enabled. Manual keyboard interaction checks covered the menu, workflow steps and FAQ. |

## Lighthouse measurements

Lighthouse 13.7.0 ran once per scenario against the local static server using Chromium 156. The mobile rows use Lighthouse’s simulated mobile defaults. The desktop row uses the desktop preset. LCP is measured in seconds, TBT in milliseconds.

| Scenario | Performance | Accessibility | Best practices | SEO | LCP | TBT | CLS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Home, mobile | 98 | 100 | 100 | 100 | 2.33 | 18 | 0 |
| Home, desktop | 100 | 100 | 100 | 100 | 0.75 | 0 | 0 |
| Students, mobile | 100 | 100 | 100 | 100 | 1.80 | 0 | 0.003 |

GitHub Pages caching, network latency, real-device input responsiveness and field Core Web Vitals require post-deployment measurements. Search Console and a real mobile device provide complementary launch checks.

## Verification boundaries

- The release uses local browser tests and a pinned public repository comparison. The original attachment could not be byte-compared. See the operational inventory for provenance.
- Production credentials, n8n workflows, Google Sheets, live records, email delivery, physical devices and other browser engines were outside the local checks. See the separate questionnaire and backend verification notes.
- The custom 404 document renders correctly when opened directly. GitHub Pages must serve it with HTTP 404 for a missing URL after deployment.
- Automated accessibility checks do not certify complete accessibility. The supplied student and management walkthroughs have audio tracks. No separate captions were supplied. Review their audio and caption requirements before making a conformance claim.

## Reproducing the public checks

Serve the publishing root with Python’s static HTTP server. Open each clean URL directly in Chromium. Repeat the responsive checks at the four widths above. Turn on reduced motion and disable JavaScript for a second pass. In each property selector, switch residences and open each available department or student view. Use demo fixtures and avoid entering real resident information. Use Lighthouse’s mobile defaults and desktop preset against the same origin to compare results.
