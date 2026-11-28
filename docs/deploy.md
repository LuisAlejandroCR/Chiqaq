<!--
  deploy.md: how the static web explorer is deployed on Cloudflare Pages and which guards apply.
  Distinct from README.md (project overview) and DESIGN.md (visual design): this file covers hosting only.
-->
# Deployment (Cloudflare Pages)

The site in `web/` is static. Cloudflare Pages builds it from Git; no deploy workflow and no secrets live in GitHub.

## Project settings

| Setting | Value |
|---|---|
| Production branch | `main` |
| Root directory | `web` |
| Build command | `npm ci && npm run build` |
| Build output directory | `dist` |
| Environment variable `NODE_VERSION` | `22` |
| Other environment variables | none (no secrets) |

The Git connection is made once from the Cloudflare dashboard. Pull request branches get preview deployments.

## Headers

`web/public/_headers` is copied to `dist/_headers` by Vite and applied by Cloudflare Pages to every path:

- Content-Security-Policy without `unsafe-inline` and `unsafe-eval`. The only external origins are `fonts.googleapis.com` (stylesheet) and `fonts.gstatic.com` (font files). `frame-ancestors 'none'` is only effective as a header, not as a `<meta>` tag.
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Cross-Origin-Opener-Policy: same-origin`.
- `Permissions-Policy` denies every sensor and device API the page does not use. If a feature such as Web Serial is added later, enable only that one with `serial=(self)`.
- `/assets/*` (hashed file names) is cached for one year.

Any new external origin (script, font, image, API) must be added to the policy in the same change that introduces it.

## Guards

The `web` job in `.github/workflows/ci.yml` fails when `web/dist` contains data, firmware, archive or `.env` files, or lacks `_headers`. The same file list is rejected in the tracked tree by `scripts/check_public.sh`.
