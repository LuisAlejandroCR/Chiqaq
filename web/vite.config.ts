// vite.config.ts: Vite build config; configurable base path for static hosting (Vercel / Cloudflare Pages) and the preregistration commit stamp.
// The stamp is read from git history; a shallow clone (CI checkouts) or a missing git yields empty values, never a wrong commit.
/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const git = (args: string[]): string[] | null => {
  try {
    return execFileSync('git', args, { cwd: '..', stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim()
      .split(String.fromCharCode(10))
      .filter(Boolean);
  } catch {
    return null;
  }
};

/** History is trustworthy only in a full clone: in a shallow one `git log` stops at the graft and returns the wrong commit. */
const fullHistory = (): boolean => {
  const out = git(['rev-parse', '--is-shallow-repository']);
  return out !== null && out[0] === 'false';
};

/** Oldest commit (hash, ISO time) that added "Amendment 1" to PREREGISTRO.md, searched in HEAD first and then in the
 *  branches that carry the amendment before it reaches this one; null when none of them is reachable. */
function amendment(): { hash: string; time: string; inHead: boolean } | null {
  for (const ref of ['HEAD', 'origin/producto/seam', 'origin/producto/enmienda']) {
    const out = git(['log', '--format=%H %aI', '-SAmendment 1', ref, '--', 'PREREGISTRO.md']) ?? [];
    const [hash, time] = (out[out.length - 1] ?? '').split(' ');
    if (/^[0-9a-f]{40}$/.test(hash ?? '') && time) return { hash, time, inHead: ref === 'HEAD' };
  }
  return null;
}

/** The sealed preregistration: the last commit touching PREREGISTRO.md BEFORE the amendment, never the amendment itself. */
function preregStamp(a: ReturnType<typeof amendment>): { hash: string; time: string } {
  const range = a?.inHead ? `${a.hash}^` : 'HEAD';
  const [hash, time] = git(['log', '-1', '--format=%H%n%aI', range, '--', 'PREREGISTRO.md']) ?? [];
  if (/^[0-9a-f]{40}$/.test(hash ?? '') && time) return { hash, time };
  return { hash: '', time: '' }; // git unavailable: the page says so plainly
}

/** Public web address of the repository (GitHub only), so links to repository files such as PREREGISTRO.md can be built; empty when unknown. */
function repoUrl(): string {
  const m = /github\.com[:/]([\w.-]+\/[\w.-]+?)(?:\.git)?$/.exec((git(['config', '--get', 'remote.origin.url']) ?? [''])[0]);
  return m ? `https://github.com/${m[1]}` : '';
}

const full = fullHistory();
const amend = full ? amendment() : null;
const stamp = full ? preregStamp(amend) : { hash: '', time: '' };

export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  define: {
    __PREREG__: JSON.stringify(stamp),
    // date (YYYY-MM-DD, author time, Lima), hash of the amendment commit and whether HEAD carries it; empty when not reachable
    __AMEND__: JSON.stringify(amend ? { date: amend.time.slice(0, 10), hash: amend.hash, inHead: amend.inHead } : { date: '', hash: '', inHead: false }),
    // data/index.json (a JSON array of view names) is written by the pipeline; without it only fixtures/ is read
    __REPO__: JSON.stringify(repoUrl()),
    __HAS_DATA__: JSON.stringify(existsSync('public/data/index.json')),
  },
  build: { target: 'es2022', sourcemap: false },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
