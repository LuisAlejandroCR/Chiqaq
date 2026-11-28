// vite.config.ts: Vite build config; configurable base path for static hosting (Vercel / Cloudflare Pages) and the preregistration commit stamp.
import { defineConfig } from 'vite';
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const git = (args: string): string[] => {
  try {
    return execSync(`git ${args}`, { cwd: '..', stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim()
      .split(String.fromCharCode(10))
      .filter(Boolean);
  } catch {
    return [];
  }
};

/** Oldest commit (hash, ISO time) that added "Amendment 1" to PREREGISTRO.md, searched in HEAD first and then in the
 *  branches that carry the amendment before it reaches this one; null when none of them is reachable. */
function amendment(): { hash: string; time: string; inHead: boolean } | null {
  for (const ref of ['HEAD', 'origin/producto/seam', 'origin/producto/enmienda']) {
    const out = git(`log --format=%H%x20%aI -S"Amendment 1" ${ref} -- PREREGISTRO.md`);
    const [hash, time] = (out[out.length - 1] ?? '').split(' ');
    if (/^[0-9a-f]{40}$/.test(hash ?? '') && time) return { hash, time, inHead: ref === 'HEAD' };
  }
  return null;
}

/** The sealed preregistration: the last commit touching PREREGISTRO.md BEFORE the amendment, never the amendment itself. */
function preregStamp(a: ReturnType<typeof amendment>): { hash: string; time: string } {
  const range = a?.inHead ? `${a.hash}^` : 'HEAD';
  const [hash, time] = git(`log -1 --format=%H%n%aI ${range} -- PREREGISTRO.md`);
  if (/^[0-9a-f]{40}$/.test(hash ?? '') && time) return { hash, time };
  return { hash: '', time: '' }; // git unavailable: the page says so plainly
}

const amend = amendment();

export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  define: {
    __PREREG__: JSON.stringify(preregStamp(amend)),
    // date (YYYY-MM-DD, author time, Lima) and hash of the amendment commit; empty when not reachable
    __AMEND__: JSON.stringify(amend ? { date: amend.time.slice(0, 10), hash: amend.hash } : { date: '', hash: '' }),
    // data/index.json (a JSON array of view names) is written by the pipeline; without it only fixtures/ is read
    __HAS_DATA__: JSON.stringify(existsSync('public/data/index.json')),
  },
  build: { target: 'es2022', sourcemap: false },
});
