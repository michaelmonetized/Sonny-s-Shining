/**
 * write-version.ts — Writes current git commit SHA into web/public/game/version.json at build/check time.
 * Works both locally (git rev-parse HEAD) and on Vercel deploys from web/ where ../.git may be absent
 * (reads VERCEL_GIT_COMMIT_SHA or BUILD_COMMIT_SHA).
 *
 * Run from web/:  bun scripts/write-version.ts
 */
import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

function resolveCommit(): string {
  const fromEnv = (process.env.VERCEL_GIT_COMMIT_SHA || process.env.BUILD_COMMIT_SHA || "").trim();
  if (/^[0-9a-f]{7,40}$/i.test(fromEnv)) return fromEnv.toLowerCase();
  try {
    const out = execSync("git rev-parse HEAD", { cwd: resolve(import.meta.dir, "..", ".."), encoding: "utf8" }).trim();
    if (/^[0-9a-f]{7,40}$/i.test(out)) return out.toLowerCase();
  } catch {
    /* ignore if git is unavailable */
  }
  return "dev-local";
}

const commit = resolveCommit();
if (process.env.VERCEL_ENV === "production" && commit === "dev-local") {
  throw new Error(
    "write-version.ts: refusing to build production without a real commit SHA (pass --build-env BUILD_COMMIT_SHA=$(git rev-parse HEAD))",
  );
}
const sha = commit === "dev-local" ? "dev" : commit.slice(0, 7);
const outDir = resolve(import.meta.dir, "..", "public", "game");
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, "version.json");
const payload = {
  sha,
  commit,
  builtAt: new Date().toISOString(),
};
writeFileSync(outPath, JSON.stringify(payload, null, 2) + "\n");
console.log(`ok version.json -> sha=${sha} (${commit})`);
