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
