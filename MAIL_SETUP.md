# Getting contact-form messages by email

When someone fills in the Contact form (or "Join as a member"), the site:

1. checks the message and **saves it** (admin → **Messages**, so nothing is ever lost), then
2. **emails it** to the address in admin → **Contact & brand → Email address**, if mail is set up below.

The visitor's email is set as *Reply-To*, so pressing Reply in your inbox answers them directly.

## Set up the mail (one time)

You need an email account that can send mail by SMTP. The easiest is Gmail with an **App Password**
(Google Account → Security → 2-Step Verification → App passwords).

Add these settings where the site runs:

| Setting | Gmail example |
|---|---|
| `SMTP_HOST` | `smtp.gmail.com` |
| `SMTP_PORT` | `465` |
| `SMTP_USER` | `yourname@gmail.com` |
| `SMTP_PASS` | the 16 letter App Password |
| `MAIL_FROM` *(optional)* | `"Creator Souls website" <yourname@gmail.com>` |
| `CONTACT_TO` *(optional)* | forces the receiving address (otherwise the admin email is used) |

- **On Vercel:** Project → Settings → Environment Variables → add them → Redeploy.
  Messages are stored in the same Blob store the admin already uses.
- **On your own computer:** start the server with them, for example
  `SMTP_HOST=smtp.gmail.com SMTP_PORT=465 SMTP_USER=you@gmail.com SMTP_PASS=xxxx node server/index.js`.
  Messages are stored in `server/data/leads.json`.

The **Messages** tab in the admin tells you whether mail is currently being sent.

## Notes

- The admin email must be a real address. Placeholder addresses (`your-domain.com`, `example.com`) are ignored.
- A visitor can send 6 messages per 10 minutes. Hidden "honeypot" field blocks simple bots.
- The four concept websites under `/showcase` have demo forms and do not send anything.
