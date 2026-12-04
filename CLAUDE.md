# Our Space

Private shared PWA for two partners (movies first, household hub later).

- Product requirements: `docs/SPEC.md` (Fold7 + iPad are primary devices; keep the backend self-hostable).
- How it's built, config, export, self-hosting notes: `docs/ARCHITECTURE.md`.
- Art files, sizes and how to replace them: `docs/ASSETS.md` (all artwork is PNGs in `public/art/`; never draw art inline in components).
- Current progress and pending decisions: `docs/STATE.md` — update it when finishing a chunk of work.

Rules
- Only `src/lib/supabase.ts` and `src/data/supabaseBackend.ts` may import `@supabase/supabase-js`.
- Schema changes go in a new file in `supabase/migrations/`; never edit an applied migration.
- No hard-coded hosts or keys; use env vars (see ARCHITECTURE.md).
- Layout adapts by available width via CSS; don't remount different component trees per breakpoint.
- Rating tiers (S–D) are never converted to numbers or averaged.
