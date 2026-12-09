# Deploy admin panel to Vercel (`incloser.vercel.app`)

After the monorepo push (`admin-web/` lives in a subfolder), **you must point Vercel at that folder**.

## One-time fix (required)

1. Open [Vercel Dashboard](https://vercel.com/dashboard) → project for **incloser** (or `incloser-admin`).
2. **Settings** → **General** → **Root Directory**.
3. Set to: **`admin-web`**
4. **Save**
5. **Deployments** → latest → **⋯** → **Redeploy** (uncheck “Use existing Build Cache” if offered).

Build should use `admin-web/vercel.json` (installs `shared-types`, builds `admin-backend`, then `next build`).

## Environment variables (Production)

In **Settings → Environment Variables** (same Vercel project):

| Variable | Required |
|----------|----------|
| `JWT_SECRET` | Yes (≥16 chars) |
| `SUPABASE_URL` | Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes (service_role) |

Do **not** set `NEXT_PUBLIC_ADMIN_API_BASE_URL` unless you intentionally proxy to an external backend.

Optional: `ADMIN_API_PROXY_TARGET` only if API runs on AWS incloser-node.

Redeploy after changing env vars.

## Verify

- Build log shows `next build` and route `/finance/topup-packages`.
- Live: `https://incloser.vercel.app/finance/topup-packages`

## Still 404 but Root Directory is `admin-web`?

Production is almost certainly an **older successful deployment** (from before `topup-packages` existed).

1. **Deployments** tab → find the latest **`main`** build for commit `51b7673` or newer.
2. If **Failed** → open logs; fix install/build (need `Include files outside the root directory` **Enabled**).
3. If **Ready** but not Production → **Promote to Production**.
4. If no new build after git push → **Redeploy** latest `main`, **disable build cache**.
5. In the log, search for `topup-packages` in the Next.js route list.

**Framework settings:** leave per-field overrides **Off** so `admin-web/vercel.json` install command (shared-types + admin-backend) is used.

## If auto-deploy did not run after `git push`

Force push can skip webhooks. Use **Deployments → Redeploy** on the latest `main` commit (`5dde263` or newer).