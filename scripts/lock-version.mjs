/**
 * After `changeset version`: writes the new version into `package-lock.json` (its root entries
 * only), so the version pull request leaves no lockfile drift for the next `npm install`.
 * Re-resolving the lockfile (`npm install --package-lock-only`) would also churn unrelated
 * optional packages, so only these two fields change.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const lockPath = join(root, "package-lock.json");
const lock = JSON.parse(readFileSync(lockPath, "utf8"));

lock.version = version;
lock.packages[""].version = version;
writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`);
console.log(`package-lock.json → ${version}`);
