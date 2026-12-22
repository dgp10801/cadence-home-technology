# Cadence Home Technology

Website for [cadencehometech.com](https://cadencehometech.com). A single static page (`index.html`) hosted on Azure Static Web Apps.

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
