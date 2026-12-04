# Our Space

A private shared PWA for two: a shared movie watchlist, watch history and S–D tier ratings now, and a household hub later.

- Product spec: [docs/SPEC.md](docs/SPEC.md)
- Architecture, config, export and self-hosting notes: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Progress: [docs/STATE.md](docs/STATE.md)

## Try it locally (demo mode)

```bash
npm install
npm run dev
```

Without Supabase settings the app runs in **demo mode**: sample data stored in this browser only, with a small built-in list of movies and made-up series. If `.env.local` is set up, `npx vite --mode demo` still runs demo mode: `.env.demo` blanks the Supabase values. Pick "Alex" or "Sam" to sign in. Open a second tab as the other person to see shared updates.

## Real setup

### 1. Supabase
1. Create a Supabase project.
2. Apply the schema: run `supabase/migrations/*.sql` in filename order in the SQL editor, or `npx supabase link` then `npx supabase db push --remote`.
3. **Auth → Users → Add user:** create both accounts. The app signs in with **usernames**: create each as `<username>@our-space.invalid` (e.g. `alex@our-space.invalid`) with a password and **Auto Confirm User** ticked. People then sign in as just `alex`. Forgotten passwords are reset here in the dashboard; no email is ever sent.
4. **Auth → Providers → Email:** turn off "Allow new users to sign up", so only those two accounts exist.
5. TMDB proxy: get a TMDB "API Read Access Token" (themoviedb.org → Settings → API), then:
   ```bash
   npx supabase secrets set TMDB_READ_TOKEN=<token>
   npx supabase functions deploy tmdb --use-api   # --use-api: no Docker needed
   ```

### 2. Local development against Supabase
Copy `.env.example` to `.env.local` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (Project Settings → API Keys). Use the **publishable** key (`sb_publishable_…`) or, on older projects, the legacy **anon** key. Both are public by design, and Row Level Security protects the data. Never use the secret / service_role key here.

### 3. First sign-in
- Person 1 signs in and chooses **Start a new space**.
- Settings shows an invite code. Person 2 signs in, chooses **Join my partner** and enters it. A household holds at most two people.

### 4. Deploy to GitHub Pages
1. Push to a GitHub repository on the `main` branch.
2. **Settings → Pages → Source:** GitHub Actions.
3. **Settings → Secrets and variables → Actions → Variables:** add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. `VITE_TMDB_PROXY_URL` is optional.
4. Each push to `main` builds and deploys (`.github/workflows/deploy.yml`).
5. **Keep-alive:** `.github/workflows/keepalive.yml` pings Supabase daily so the free project isn't paused. It uses the same two variables. Check it once: **Actions → Keep Supabase awake → Run workflow**. GitHub disables scheduled workflows after 60 days without commits (it emails first); re-enable it from the same page.

### 5. Install as an app
- **Android (Fold7), Chrome:** menu → *Add to home screen / Install app*.
- **iPad, Safari:** Share → *Add to Home Screen*.

## Scripts
| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Type-check and production build (`dist/`) |
| `npm run preview` | Serve the production build locally |
| `npm run icons` | Regenerate PWA PNG icons from the app mark |
| `npm run test:db` | Apply all migrations to an in-memory Postgres and check the access rules (36 checks) |
| `npx supabase …` | Supabase CLI (pinned in devDependencies; config in `supabase/config.jsonc`) |

## Backups
Settings → **Export our data** downloads a JSON copy of the collection. For a full database backup, see "Export and backup" in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

Movie data and images are provided by [TMDB](https://www.themoviedb.org/). This product uses the TMDB API but is not endorsed or certified by TMDB.
