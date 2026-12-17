# Rengini Method

The Rengini Method website (masteringkriah.com): the public homepage with its consultation booking calendar and contact form, and the admin back office for students, parents, consultations, leads, invoices, payment plans, the lesson calendar, booking settings, pricing and site traffic.

Built with Next.js 15, Postgres (Neon) through Drizzle ORM, and NextAuth for the admin login. Emails go out over SMTP.

## What's where

| Path | What it is |
| --- | --- |
| `app/page.tsx`, `app/_home/`, `app/home.css` | The homepage |
| `app/admin/` | The admin back office (sign in at `/login`) |
| `app/api/` | API routes used by the homepage and the admin |
| `app/book/[token]` | The page behind the "cancel or reschedule" link in booking emails |
| `db/schema.ts` | Database tables |
| `drizzle/` | Database migrations (`0000_baseline.sql` creates everything) |
| `lib/email/` | Every email the site sends |
| `lib/invoices/` | Invoice PDFs |
| `.github/workflows/booking-reminders-cron.yml` | Sends booking reminder emails every 10 minutes |

## Environment variables

Set these in Vercel (Project → Settings → Environment Variables) and, for local work, in a `.env.local` file.

| Name | What it is |
| --- | --- |
| `DATABASE_URL` | Neon Postgres connection string |
| `NEXTAUTH_SECRET` | Any long random string; signs admin logins. Generate with `openssl rand -base64 32` |
| `NEXTAUTH_URL` | The site's address, e.g. `https://masteringkriah.com` |
| `SMTP_HOST` | Mail server, e.g. `smtp.gmail.com` for Google Workspace |
| `SMTP_USER` | The mailbox emails are sent from, e.g. `malky@masteringkriah.com` |
| `SMTP_PASS` | That mailbox's password (for Google Workspace, an app password) |
| `CRON_SECRET` | Any long random string; protects the booking-reminder endpoint |

`CRON_SECRET` must also be added in GitHub (repository → Settings → Secrets and variables → Actions) with the same value, so the reminder workflow can call the site.

## First-time setup

1. **Database.** Create a Neon project, put its connection string in `.env.local` as `DATABASE_URL`, then create the tables:

   ```bash
   npm install
   npm run db:migrate
   ```

2. **Your existing data.** If you were given a `business-data.sql` file, load it into the new, empty database once:

   ```bash
   psql "$DATABASE_URL" -f business-data.sql
   ```

3. **Your admin login.**

   ```bash
   DATABASE_URL="..." npm run admin:create -- you@example.com "a-strong-password" "Your Name"
   ```

   Run it again with the same email to reset the password.

4. **Hosting.** Import the repository into Vercel, add the environment variables above, and deploy.

5. **Domain.** Add the domain to the Vercel project and point DNS at it. Keep the mail (MX) and Google verification records, or email stops arriving.

6. **Reminders.** Add `CRON_SECRET` to GitHub as described above. If the domain ever changes, update the URL in `.github/workflows/booking-reminders-cron.yml`.

## Everyday commands

```bash
npm run dev            # local site at http://localhost:3000
npm run build          # production build
npm run db:generate    # after editing db/schema.ts: write a new migration
npm run db:migrate     # apply migrations to DATABASE_URL
```

## Things that are hard-coded

The domain `masteringkriah.com`, the address `malky@masteringkriah.com` and the phone number appear in the email templates (`lib/email/`), the homepage and the reminder workflow. Search for them if any of these change.

Testimonial videos are YouTube embeds; their video IDs are in `app/_components/testimonialsData.ts`.
