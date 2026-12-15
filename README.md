# BookCircle

A local book-sharing app for a neighbourhood reading group. Members can find offered copies, record a checkout and due date, and join a waitlist for an unavailable book. Admins can review current loans, identify overdue books, and manage waitlist entries.

## Run locally

Requirements: Node.js 18+ and npm. MongoDB is optional for a quick demo.

```bash
npm install
```

On Windows PowerShell, if `npm` is blocked by script policy, use `npm.cmd install` and `npm.cmd run dev`.

Copy `.env.example` to `.env`. Generate a private admin PIN hash and paste the complete `scrypt$...$...` output into `ADMIN_PASSCODE_HASH`:

```bash
node server/make-pin-hash.js
```

For PowerShell, copy the environment template with `Copy-Item .env.example .env`. Keep `MONGODB_URI` unset for the in-memory demo. Then start both the API and Vite frontend:

```bash
npm run dev
```

Open the Vite URL printed in the terminal, usually http://localhost:5173. The API listens on http://localhost:4000. The sample shelf contains demo records; when using memory storage, additions and waitlist entries reset when the server restarts.

For persistent local storage, start MongoDB with Docker:

```bash
docker compose up -d mongo
```

Uncomment `MONGODB_URI=mongodb://127.0.0.1:27017/bookcircle` in `.env`, then restart the app. On first launch against an empty database, the server seeds the demo shelf and three example loans. To start clean, stop MongoDB and remove the `bookcircle-data` volume with `docker compose down -v`.

The API starts listening immediately and reports storage as `starting` while MongoDB connects. If MongoDB is unavailable, it falls back to memory after a short timeout; the frontend retries startup reads automatically.

## Member and admin flows

Members can search by book, author, owner or neighbourhood; offer a copy; record a borrower and due date; and add their name to the waitlist for an unavailable copy. A duplicate name cannot join the same copy's queue twice.

The member page contains Discover and All books, plus a **Login Admin** link. Admin pages stay under the `/admin` URL prefix: `/admin` asks for the shared PIN, `/admin/loan` shows current loans and overdue status, and `/admin/waitlist` manages the waitlist. A successful PIN entry opens the requested admin page; the server also checks a short-lived session token on every admin API request. There are no member accounts, as required. Admins should contact the next reader outside the app when a copy returns; the prototype does not connect to WhatsApp or send notifications.

## Stack and choices

- **MongoDB + Mongoose** store books, loan events and waitlist entries. This keeps the catalogue and handoff history as separate, simple records.
- **Express** exposes JSON endpoints for books, loans, returns, admin sessions and waitlist operations.
- **React + Vite** power the member catalogue and separate PIN-gated admin portal. Vite proxies local API requests to Express.
- **Lucide React** supplies interface icons.

## Data model

`Book` represents one offered copy: title, author, owner, neighbourhood, availability and creation time. Copies with the same title remain separate.

`Loan` records a handoff: book, lender, borrower, checkout date, due date and optional return date. Active loans have no return date; overdue status is calculated from the due date.

`WaitlistEntry` records a book, member name and join time. A normalized name plus book index prevents the same named member from joining one copy repeatedly. Admins see the queue in join order and can remove an entry after contacting that person.

## Limitations

- The email supplied the assignment brief but no group-post export. Demo records are fictional and are not parsed from WhatsApp history; no import parser has been added without the source file.
- There are no member accounts. Names are free text, and the shared admin PIN is a local prototype gate rather than individual identity or production authorization.
- Borrowing immediately creates a loan because there is no owner-approval or handoff-confirmation channel. Members should coordinate the real handoff directly.
- Waitlist follow-up is manual. There are no WhatsApp connections, automatic notifications, queue promotion, or returned-book reminders.
- In-memory storage resets on restart. Use MongoDB for persistent local data.
- Checkout is not transaction-protected, so simultaneous requests could race in a larger group. There is no audit log or duplicate-title merge.
- Sample names and loan dates are fictional; the default due-date suggestion is four weeks.

## With another week

1. Parse the actual WhatsApp export conservatively, preserve source dates and text, and show uncertain matches for admin review.
2. Separate borrow interest, owner confirmation, physical handoff and return into clear steps.
3. Add private, opt-in reminders and a respectful overdue policy without exposing member data.
4. Add edit/cancel actions, copy history, an audit trail and conflict-safe checkout.
5. Test the wording and accessibility with members across ages and comfort levels.

## Questions for admins

- Can you share the group-post export, and what dates and sender identifiers does it contain?
- Should historical posts become offers, historical loans, or searchable references? Who reviews uncertain matches?
- What counts as overdue, and what reminder cadence and tone feel acceptable?
- Should the owner confirm a borrow request before checkout is recorded? How is a handoff confirmed today?
- Which neighbourhood details are safe and useful to show?
- Who can see borrower names and history, and how long should returned loans be retained?
- How should lost, damaged, extended and disputed loans be handled?

## AI usage log

| Tool | What I asked | What it produced | What I kept or changed |
|---|---|---|---|
| OpenAI Codex | Review the take-home brief and project, troubleshoot local setup, add scrypt-based admin PIN verification, implement a waitlist, and compare the app against requirements. | Setup guidance, code suggestions, assignment gap review, and waitlist model/API/UI changes. | Kept the local MERN approach, memory fallback, scrypt hash verification, and manual admin-managed waitlist. Did not invent WhatsApp posts because the export was not supplied; did not add WhatsApp integration or accounts. |

## Repository notes

Keep `.env`, `node_modules`, generated `dist`, `work` and `outputs` out of the submitted source history. Include the final code and the intended Git commit history in the repository or archive.
