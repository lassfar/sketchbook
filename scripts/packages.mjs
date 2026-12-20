/**
 * The workspace's packages, shared by the package checks (`check.mjs`), the tarball check
 * (`tarball.mjs`) and the release (`release.mjs`).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const root = join(import.meta.dirname, "..");

/** The packages published to npm, released together with one version (`.changeset/config.json`). */
export const PUBLISHED = ["core", "react", "angular"].map((folder) => {
  const dir = join(root, "packages", folder);
  const { name, version } = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  return { folder, dir, name, version };
});

/** The version they share. */
export const version = (() => {
  const versions = new Set(PUBLISHED.map((p) => p.version));
  if (versions.size !== 1) throw new Error(`the packages' versions differ: ${[...versions]}`);
  return PUBLISHED[0].version;
})();
