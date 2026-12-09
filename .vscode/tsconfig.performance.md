# TypeScript performance notes (this monorepo)

## Projects

| Package        | Config                    | Scope                          |
|----------------|---------------------------|--------------------------------|
| Expo app       | `tsconfig.json`           | `src/` only                    |
| Admin web      | `admin-web/tsconfig.json` | Next app; excludes `.next/dev` |
| Admin API      | `admin-backend/tsconfig.json` | `src/` only                |
| Shared types   | `shared-types/tsconfig.json`  | `src/` only                |

## Applied optimizations

- **`skipLibCheck: true`** — skips type-checking all of `node_modules` (large win).
- **`incremental: true`** — reuses `.tsbuildinfo` between checks (admin-web, root).
- **Cross-package `exclude`** — Expo tsserver does not load `admin-web` / `admin-backend`.
- **`.next/dev` excluded** from admin-web — avoids ~1GB Turbopack cache in the TS program.

## Trade-off: Next.js route types in dev

`admin-web` no longer includes `.next/dev/types`. If you need generated route types while running `next dev`, temporarily add to `include`:

```json
".next/dev/types/**/*.ts"
```

Remove it again when not actively editing routes.

## Optional: open a subfolder only

For lowest RAM, open **`admin-web`** or **`admin-backend`** as the workspace root instead of the full repo.

## Clear caches when TS feels stuck

```bash
find . -name "*.tsbuildinfo" -not -path "*/node_modules/*" -delete
rm -rf admin-web/.next/dev
```

Then **Developer: Reload Window** in Cursor.
