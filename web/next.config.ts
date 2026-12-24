import { readFileSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

function readBuildVersion(): { sha: string; commit: string } {
  const versionPath = path.resolve(
    typeof __dirname === "string" ? __dirname : process.cwd(),
    "public/game/version.json",
  );
  try {
    const raw = JSON.parse(readFileSync(versionPath, "utf8")) as { sha?: unknown; commit?: unknown };
    if (typeof raw.sha === "string" && /^[0-9a-f]{7,40}$/i.test(raw.sha)) {
      const commit =
        typeof raw.commit === "string" && /^[0-9a-f]{7,40}$/i.test(raw.commit)
          ? raw.commit.toLowerCase()
          : raw.sha.toLowerCase();
      return { sha: raw.sha.slice(0, 7).toLowerCase(), commit };
    }
  } catch {
    /* fall through to env fallback on clean checkout / next dev */
  }
  const fromEnv = (process.env.VERCEL_GIT_COMMIT_SHA || process.env.BUILD_COMMIT_SHA || "").trim();
  if (/^[0-9a-f]{7,40}$/i.test(fromEnv)) {
    const commit = fromEnv.toLowerCase();
    return { sha: commit.slice(0, 7), commit };
  }
  return { sha: "dev", commit: "dev-local" };
}

const buildVer = readBuildVersion();

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_BUILD_SHA: buildVer.sha,
    NEXT_PUBLIC_BUILD_COMMIT: buildVer.commit,
  },
  async headers() {
    return [
      {
        source: "/play",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, max-age=0, must-revalidate",
          },
        ],
      },
      {
        source: "/game/canon/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
      {
        source: "/game/audio/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
      {
        source: "/game/fatalities/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
      {
        source: "/game/overhaul/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/game/version.json",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, max-age=0, must-revalidate",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
