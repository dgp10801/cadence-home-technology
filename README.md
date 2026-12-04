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
