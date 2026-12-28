# Plan: Company and Site Management panels in the new portal

Source maps: `inventory-company-people.md`, `inventory-company-time.md`, `inventory-company-ops.md` (this folder).
The new portal is `admin/` (Next.js, one Vercel project). The Admin panel there is finished and live.

## Owner's goals

- Three addresses: `admin.maham.solutions`, `company.maham.solutions`, `site.maham.solutions`.
- `maham.solutions` shows a welcome page with sign-in. "It automatically detects the account type and
  redirects it to the correct domain." A super admin who signs in there goes to `admin.maham.solutions`,
  and the same for the others.
- "I want the overall process to be very simple. Not too complicated. So make sure that signing in is
  very easy."
- Never remove a feature the old panels have. Simpler steps, plain words, big clear controls, English
  and Arabic.

## 1. One app, four kinds of address

| Panel | Who | Pages live under | Its address (when configured) |
|---|---|---|---|
| welcome | signed-out people | `/[lng]` (welcome and sign-in), `/[lng]/login`, `/[lng]/forgot-password`, public pages | `maham.solutions` |
| admin | ADMIN 1, SUB_ADMIN 2 | the existing paths (`/[lng]/dashboard`, `/[lng]/companies`, …) | `admin.maham.solutions` |
| company | COMPANY 3, COMPANY_ROLE 4 | `/[lng]/company/...` | `company.maham.solutions` |
| site | SITE_MANAGEMENT 6 | `/[lng]/site/...` | `site.maham.solutions` |

- **Setting** `MAHAM_PANEL_ORIGINS` (server only, optional), for example
  `welcome=https://maham.solutions,admin=https://admin.maham.solutions,company=https://company.maham.solutions,site=https://site.maham.solutions`.
- **Which panel a request is for:**
  - Its host matches one of those origins: that panel.
  - Or the request carries `X-Maham-Site: welcome`: the welcome panel. Hostinger's nginx adds this header
    when it forwards `maham.solutions` to Vercel.
  - Any other host (`maham-admin.vercel.app`, previews, localhost): **single-host mode**. Every panel works
    on that host by its path, and there is no handoff. This is how the portal runs today, so nothing
    changes until the owner adds the addresses.
- **On a panel's own address:**
  - A bare path such as `/en/dashboard` is rewritten inside the app to that panel's path, for example
    `/en/company/dashboard`. Paths that already carry the prefix pass through, so links can always use
    the prefixed form.
  - Another panel's paths redirect to that panel's address.
- **Sessions stay per address.** The cookies stay host-only (`__Host-`), so each address has its own
  session, and nothing is shared with the old portal or the backend at `maham.solutions`.

## 2. Single sign-in ("very easy")

- **One field, "Email or mobile number".**
  - If it has an `@`, it's an email.
  - If it's digits, it's a mobile number. A country code appears next to it, set to +965. A number typed
    with `+` or `00` and a dial code is understood.
  - The number is sent as the server stores it: `+965 50001234`.
- **Password** with a Show button, then one **Sign in** button. No account-type tabs, no panel choice:
  `loginUserType` is left out, and the backend then signs in any type. Every sign-in step accepts this:
  login, the two-step code, forgot password, verify, resend and reset (checked in
  `backend/src/utils/helper/authHelper.ts`).
- **Where each account goes:**
  - 1 and 2 go to admin; 3 and 4 to company; 6 to site.
  - 5 (guard): the server refuses browsers before checking the password.
  - 8 (site supervisor): the server signs them in. The portal signs those tokens straight out.
  - Both 5 and 8 see "Please use the Maham app" with the store buttons.
- **Two-step code:** one 6-digit box that sends itself when the sixth digit is typed.
- **Forgot password:** "Email or mobile" → code → new password, on as few screens as the server allows.
- **Handoff to the right address:**
  - When the account belongs to another configured address, the sign-in host seals a pass with
    `MAHAM_SESSION_SECRET`. The pass is single purpose ("handoff") and lasts 60 seconds. It holds the
    session and the device id.
  - The browser posts the pass to `<panel origin>/api/session/accept`, using a form that sends itself.
    That host checks the pass and sets its own session, then opens its dashboard.
  - Tokens never appear in an address, and the welcome host keeps no session.
- **Sign out** ends the session on the server (device id) and returns to the welcome sign-in.

## 3. Panels

- **Company menu,** with plain headings. The owner (3) sees everything. A staff account (4) sees what its
  role's permissions allow; the inventory's keys apply, and when the old client and the server disagree,
  the server wins.
  - Home
  - People: employees, employee types, site supervisors, staff accounts, roles
  - Sites
  - Daily work: scheduling, attendance, leave, tasks, incidents, visitors, deliveries, assets, notes,
    penalties, payroll
  - Requests: profile updates, account deletes, selfie requests, peer checks, complaints
  - Messages: chat, support, SOS, news, announcements, policies, send notification, send email
  - Settings
- **Site Management menu:** the inventory's fixed list, with no permissions.
- **Dashboard:**
  - first, "Needs your action" tiles with counts;
  - then today's attendance in big numbers;
  - the tables sit behind "See all".
- **While the rebuild is under way,** pages not yet built are not in the menu. One menu item, "More pages
  (old portal)", opens the old portal's sign-in in a new tab.

## 4. Batches

Each batch builds its pages for the company owner, company staff and Site Management together, because
Site Management sees a part of the same pages for its own site.

| # | Area | Can run with |
|---|---|---|
| C1 | Welcome page, single sign-in, addresses and handoff; Company and Site shells, dashboards, My account | alone (everything builds on it) |
| C2 | People: employees, employee types, site supervisors, sites and QR, staff accounts and roles | C3 |
| C3 | Time: shifts, instructions, scheduling, availability, attendance, approvals, manual entries, selfie requests, peer checks | C2 |
| C4 | Leave, leave policies, payroll, payslips, penalties | C5 |
| C5 | Incidents, visitors, tasks, notes, deliveries, assets, policies, complaints | C4 |
| C6 | Support, chat, SOS, news, announcements, notifications, send notification and email, feedback, CMS | C7 |
| C7 | Profile update and account delete requests, company profile, settings (common, selfie reminder, holidays, grace) | C6 |
| C8 | Public pages (visitor pass, privacy, terms, licence), switching `maham.solutions` over, final review | alone |

## 5. Switching `maham.solutions` (C8, owner steps)

1. In Vercel, add `admin.`, `company.` and `site.maham.solutions` to the project.
2. In Hostinger DNS, add the three CNAME records Vercel shows.
3. Set `MAHAM_PANEL_ORIGINS` in Vercel.
4. Once every old page has a new one, change nginx on the Hostinger server:
   - `/api` and the live connection stay on the backend;
   - everything else goes to Vercel, with `X-Maham-Site: welcome`;
   - old paths such as `/en/company/auth/login` open the new sign-in;
   - visitor-pass links keep their address;
   - the old portal is then turned off.

## 6. Server fixes found by the maps

**Fixed on GitHub,** not yet on the live server:
- the delete-every-guard address (eff59a7d);
- the unsigned payslip email (c3d4cd2c);
- other companies' visitor ID photos (c3d4cd2c).

**Still to fix in the backend,** done with the batch that uses each area:
- **Permission checks missing on the server:**
  - incident export;
  - SOS reply;
  - task approve and status;
  - notes;
  - the account-delete-request list;
  - the dashboard and sidebar counts;
  - the permission list.
- **Penalty options** are shared by every company; they should be per company.
- **Instructions:** staff can't edit them, because of a company-id bug.
- **Turning a role on** signs out everyone who has it.
- **Money and dates:**
  - money is rounded to 2 decimals, but KWD needs 3;
  - the payroll month and today's counts use the server's day, not the company's.
- **Arabic text** is refused in some reasons and subjects.
