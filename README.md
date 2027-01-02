# Cadence Home Technology

Website for [cadencehometech.com](https://cadencehometech.com). Static pages and a managed Functions API hosted on Azure Static Web Apps.

Cadence Home Technology is a DBA of ILO Innovations LLC.

## Contact form

The consult form posts to `/api/contact`, an Azure Function in `api/` that emails each request to the shared mailbox through Microsoft Graph.

Set these in the Static Web App under **Settings → Environment variables**:

| Name | Value |
| --- | --- |
| `TENANT_ID` | Entra tenant ID |
| `CLIENT_ID` | App registration (client) ID |
| `CLIENT_SECRET` | App registration client secret |
| `MAILBOX` | `hello@cadencehometech.com` |

The app registration needs permission to send mail as the shared mailbox only (Exchange RBAC for Applications, `Application Mail.Send` scoped to that mailbox).

## Walkthrough and search checks

Run `node --test api/test/*.test.cjs` from the repository root. Tests stub Microsoft Graph and require no credentials. The browser check uses Playwright Core with Chrome and intercepts every request. It never submits a real inquiry. See the website checks workflow for the command.

The six service descriptions and questions live in the HTML. Keep the service headings, anchors, structured data and contact details consistent. Only canonical public pages belong in the sitemap. The wildcard crawler rule allows public content including search crawlers. No service-area street address is published.

Before release, verify both test suites and the preview. After production approval, confirm the canonical, robots file and sitemap on the custom domain. Check ownership and submit the sitemap in Google Search Console and Bing Webmaster Tools. Check live indexing separately. For an authorized end-to-end inbox test, use a clearly labeled internal inquiry and verify receipt and Reply-To. A Graph 202 response means the mail service accepted the request. It does not prove inbox delivery.

## Production monitoring

Run `node .github/scripts/monitor.cjs` locally or open Actions → Public site health.
After merge, the workflow checks the production domain every six hours at minute 17 UTC.
A failed endpoint is retried once. Persistent failures turn the run red and use GitHub's
normal Actions notifications. Check subscription preferences for the scheduled workflow owner.
For a failure, open the failed step, compare with the last successful run, check the Azure
deployment and repeat the workflow after fixing the issue. The timing is from the runner.

The contact probe submits an empty JSON object that validation rejects before Graph.
It cannot verify mailbox credentials, delivery, reply routing or a phone call. Never
replace it with a valid inquiry. Run an authorized labeled test separately after mail changes.

### Search baseline

Use the run summary for public discovery prerequisites. A crawlable page is not proof of indexing.
For the verified domain, record the following for the last 28 complete days and compare the
next 28 days on the same property, country, search type and time basis. Keep these metrics private.

| Engine | Dates | Sitemap last read | Homepage index status | Impressions | Clicks | CTR | Avg position | Non-brand queries |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Google Search Console | Pending verified access | Unknown | Unknown | — | — | — | — | — |
| Bing Webmaster Tools | Pending verified access | Unknown | Unknown | — | — | — | — | — |

Inspect https://cadencehometech.com/ in each console. Confirm the chosen canonical, check
https://cadencehometech.com/sitemap.xml and investigate exclusions. Keep missing metrics
unknown. A public site search is a spot check only.

## Sprint 3 release checks

Keep the pull request in draft until Daniel approves production. The PR workflow creates
a preview. Merging to main deploys the live domain.

- Review privacy and terms against actual mailbox access, data sharing, retention, design fees and fee credits. Confirm coverage before reintroducing an insurance claim.
- In Entra and Exchange check the Graph app secret expiration, rotation owner and effective send scope. Verify the shared mailbox is allowed and an unrelated mailbox is denied. Check for tenant-wide permissions that would bypass a scope. Keep credentials out of source control.
- Check the preview for Node 22 startup, canonical links, page navigation, content policy, fonts, gallery, redirects and form validation. Do not submit customer information in preview.
- After approval and deployment check the apex, www and cadencehometechnology.com redirects, plus live phone/email links. Use a separately authorized test for inbox delivery.
- In Google Search Console and Bing Webmaster Tools verify ownership for cadencehometech.com. Use the production property only. Submit https://cadencehometech.com/sitemap.xml after deployment and inspect each of the five listed URLs. Use the baseline table above. Never submit preview URLs.

### Measuring inquiries

The Azure counters use same-origin events without analytics cookies or client IDs. Browsers exposing
Global Privacy Control or Do Not Track are excluded. Optional source tag for the Google
Business Profile website link after approval: https://cadencehometech.com/?src=gbp
The source label follows internal links. Untagged traffic without a known referrer is other.
The mail API records accepted only after Graph returns 202. Clicks are intent and views
are page loads, not distinct visitors. Blockers, bots, duplicates, sampling, shared links
and client-supplied labels can skew counts. Reconcile with the inbox before using for sales.

Check the production Static Web App's Application Insights connection, cost, access,
sampling and retention before relying on reports. No browser SDK or new resource is required
by the site code. Use a separate production resource or filter by deployment in shared logs.
In Application Insights Logs, check for events with this query:

```kusto
traces
| where timestamp > ago(28d)
| where message startswith "cadence.web "
| parse message with "cadence.web " action:string " " page:string " " source:string
| summarize events=sum(itemCount) by bin(timestamp,1d), action, page, source
| order by timestamp desc
```

Event labels are fixed. No form values, raw referrers or raw query strings are included in
these events. Platform request logs are separate. Review retention and avoid personal
data in URLs. The contact burst limit is local to a worker, so it cannot stop distributed
abuse. Monitor volume and add edge controls if needed.

### Optional Google Analytics 4

The Google tag `GTM-5CS3C9VT` initializes the GA4 stream `G-PQZM5KK91P` automatically.
Use the supplied gtag.js loader once. A second config or GTM snippet can duplicate events.
Only the canonical HTTPS site can load the Google tag. Preview deployments and local
builds never send GA4 traffic. Do not put an API secret or Google credentials in the site.

1. Use the Cadence property and web stream for `https://cadencehometech.com` (Central time, USD).
   Leave Form interactions enabled for
   `form_start`. The site explicitly sends one page view and suppresses the automatic load
   event before tag initialization. Disable Site search and history-based page views in
   Admin if available. The site skips GA4 on URLs with search parameters. Keep user-provided data collection,
   Google signals and advertising features off. Enable email redaction in the web stream.
2. Mark `generate_lead` as a key event. For service breakdowns register the event-scoped
   custom dimension `service`. Keep `form_submit` out of key events.
3. Run `node --test api/test/*.test.cjs` and `node api/test/browser.cjs` with Playwright Core
   installed and CHROME_BIN set if needed. Browser tests intercept all requests, using a
   stubbed Google tag and simulated contact responses. Check the diff and preview before release.
4. On production check that no Google Analytics tag loads before Allow. Use a clean browser,
   grant consent and check Realtime for a single page view, a walkthrough click and a
   gallery view. Verify withdrawal in Analytics settings. Confirm a real lead against the
   inbox with the next customer inquiry. Never send a test inquiry without authorization.
5. For team devices choose Decline in each regular browser. This excludes the browser
   from GA4 for 180 days. For network-wide exclusions, configure and test a GA4 internal
   traffic filter using verified office IPs in Admin before activating it. Azure counts
   remain independent. Global Privacy Control and Do Not Track suppress both systems.

The site sends one `page_view` per consented page load, `view_gallery` on first visibility,
`click_to_call` and `click_to_email` on link clicks, `walkthrough_cta_click` on contact links,
`form_start` through enhanced measurement, `select_service` with a fixed service label per selection, and
`generate_lead` only after the contact API confirms acceptance. A lead does not prove inbox
delivery, qualification or a booked walkthrough. Only compare consented traffic in GA4.

Use `?src=gbp` for the Business Profile. Other examples include
`?utm_source=facebook&utm_medium=social&utm_campaign=launch`. Extend the fixed lists in
`attribution()` for new campaigns. Do not use customer data in tags. Page URLs are canonical,
referrers are restricted to known origins and unrecognized campaign names are omitted.

## Accessibility release checks

Use [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/) as the engineering target. Passing automated checks covers only part of it.

- With a fresh browser profile, tab forward and backward from the skip link through the menu, gallery, form and footer. Leave the analytics notice open. Check phone and desktop widths, 200% and 400% zoom, increased text spacing, forced colors and reduced motion. Ensure the focused control remains visible.
- Try both analytics choices, change them in the footer and check focus returns there. The notice only runs on the canonical origin. The isolated browser suite simulates this origin and intercepts requests. On Azure preview, expect no Google tag or notice.
- In NVDA on Windows and VoiceOver on iPhone, check the skip link, headings, form labels, errors, retained entries on failure and confirmation using a mocked contact endpoint. Verify the brand link by voice. Record browser, device, result and any remaining barriers.
- Before release, check the preview and obtain production approval. After deployment, recheck all eight routes, the notice, privacy signals and the contact links. Use an empty form for client validation. An actual mail submission needs separate authorization.
