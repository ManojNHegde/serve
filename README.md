# pali

A shared rotation tracker. Whoever served longest ago is at the top of the list,
so it is always obvious whose turn it is next.

- **Anyone** can open the site and read every list.
- **Admins** can tick people off, add and remove people, and create lists.
- **The owner** can promote and demote admins, and cannot be demoted by anyone.

## Setup

### 1. Environment

Create a `.env` file in the project root:

```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

Both values come from the Supabase dashboard under **Project Settings → API**.
The anon key is meant to be public — Row Level Security is what actually
protects the data, not the key.

### 2. Database

Open the Supabase **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql).
It creates the tables, the policies, and the role guards, and is safe to re-run.

### 3. Enable Google sign-in

Sign-in is Google only — no passwords, and no email is ever sent, which matters
because Supabase's built-in sender only allows about two messages per hour
across the whole project.

In the **Google Cloud console**, create a project, configure the OAuth consent
screen as **External**, and **publish** it (while it is in "Testing" only
explicitly listed test users can sign in). Then create an OAuth client ID of
type **Web application** with:

- **Authorized JavaScript origins**: every origin the app runs on, e.g.
  `http://localhost:5173`
- **Authorized redirect URIs**: your Supabase callback,
  `https://<project-ref>.supabase.co/auth/v1/callback`

Paste the client ID and secret into **Authentication → Providers → Google** in
the Supabase dashboard, then add the same app origins to **Authentication → URL
Configuration → Redirect URLs**.

### 4. Make yourself the owner

Sign in through the app first, then run this once in the SQL editor:

```sql
update public.profiles
set is_admin = true, is_owner = true
where email = 'you@example.com';
```

From then on everything is managed from the **Admins** panel in the UI — no more
SQL needed.

## How permissions work

| Table      | Read       | Write                |
| ---------- | ---------- | -------------------- |
| `lists`    | everyone   | admins and owners    |
| `people`   | everyone   | admins and owners    |
| `profiles` | own row; admins see all | admins (guarded) |

Signing in for the first time creates an account with **no** powers — a fresh
user can do exactly as much as a logged-out visitor. An admin has to grant
access from the Admins panel.

The app also starts completely empty: no lists exist until an admin creates the
first one.

Three rules are enforced by a database trigger, so they hold even if someone
bypasses the UI entirely:

1. Only an owner can grant or revoke owner status.
2. An owner cannot be demoted by a plain admin.
3. The site can never be left with zero admins.

## Running it

```bash
npm install
npm run dev
```

## Note on the free tier

Supabase pauses free projects after about a week with no activity; you restore
them from the dashboard. For a weekly rotation that is worth knowing about.
