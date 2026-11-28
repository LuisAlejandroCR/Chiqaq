// vite.config.ts: Vite build config; configurable base path for static hosting (Vercel / Cloudflare Pages) and the preregistration commit stamp.
import { defineConfig } from 'vite';
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';

function preregStamp(): { hash: string; time: string } {
  try {
    const out = execSync('git log -1 --format=%H%n%aI -- PREREGISTRO.md', { cwd: '..', stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim()
      .split('\n');
    if (out.length === 2 && /^[0-9a-f]{40}$/.test(out[0])) return { hash: out[0], time: out[1] };
  } catch {
    /* git unavailable: the page says so plainly */
  }
  return { hash: '', time: '' };
}

/** Date (YYYY-MM-DD, Lima time) of the commit that added Amendment 1; empty when that branch is not reachable in this checkout. */
function amendmentDate(): string {
  for (const ref of ['origin/producto/enmienda', 'producto/enmienda']) {
    try {
      const out = execSync(`git log --format=%aI -S"Amendment 1" ${ref} -- PREREGISTRO.md`, { cwd: '..', stdio: ['ignore', 'pipe', 'ignore'] })
        .toString()
        .trim()
        .split(String.fromCharCode(10))
        .filter(Boolean);
      const first = out[out.length - 1];
      if (first && /^\d{4}-\d{2}-\d{2}T/.test(first)) return first.slice(0, 10);
    } catch {
      /* ref not available: try the next one */
    }
  }
  return '';
}

export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  define: {
    __PREREG__: JSON.stringify(preregStamp()),
    __AMEND__: JSON.stringify(amendmentDate()),
    // data/index.json (a JSON array of view names) is written by the pipeline; without it only fixtures/ is read
    __HAS_DATA__: JSON.stringify(existsSync('public/data/index.json')),
  },
  build: { target: 'es2022', sourcemap: false },
});
