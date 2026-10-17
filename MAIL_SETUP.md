# Getting contact-form messages by email

When someone fills in the Contact form (or "Join as a member"), the site:

1. checks the message and **saves it** (admin -> **Messages**, so nothing is ever lost), then
2. **emails it** to the address in admin -> **Contact & brand -> Email address**, once an email account is connected.

The visitor's email is set as *Reply-To*, so pressing Reply in your inbox answers them directly.

## Easiest way: connect the email account inside the admin

1. Admin -> **Contact & brand** -> type your real **Email address** (the one that should receive messages).
2. Admin -> **Messages** -> **Email settings**.
3. Pick **Gmail** (or Outlook / Zoho / Other), type your email and password, press **Save**.
4. Press **Send a test email** and check your inbox.

For Gmail the password must be an **App Password**, not your normal password:
Google Account -> Security -> turn on 2-Step Verification -> App passwords.

The password is stored **encrypted** and is never shown again. Leave the password box empty when you save
again to keep the old one.

## Other way: the `.env` file (your own computer) or Vercel environment variables

There is a `.env` file next to `package.json` (and a `.env.example` copy). Fill in:

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=yourname@gmail.com
SMTP_PASS=your-16-letter-app-password
```

then restart the server (`npm run server`). The `.env` file is read automatically and is listed in `.gitignore`.

On **Vercel** the `.env` file is not used. Add the same names under
Project -> Settings -> Environment Variables, then redeploy.

Settings saved in the admin win over `.env` / Vercel variables. **Remove** in the admin goes back to them.

## Notes

- The admin email must be a real address. Placeholders (`your-domain.com`, `example.com`) are ignored.
- On your computer, messages are stored in `server/data/leads.json`; on Vercel, in the Blob store.
- A visitor can send 6 messages per 10 minutes. A hidden "honeypot" field blocks simple bots.
- The four concept websites under `/showcase` have demo forms and do not send anything.
