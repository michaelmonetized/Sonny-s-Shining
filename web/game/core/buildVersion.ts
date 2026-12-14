/**
 * Compile-time build version baked directly into the running JS bundle by next.config.ts.
 * Direct dot-access on process.env.NEXT_PUBLIC_* is required so Next.js 16 statically inlines it.
 */
export const BUNDLED_BUILD_SHA: string = process.env.NEXT_PUBLIC_BUILD_SHA || "dev";
export const BUNDLED_BUILD_COMMIT: string = process.env.NEXT_PUBLIC_BUILD_COMMIT || "dev-local";
