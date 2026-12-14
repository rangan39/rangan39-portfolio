// Runs the built Worker (dist/server) in workerd with a real local D1,
// migrated and seeded with the same commands used for development.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";

export const repoRoot = fileURLToPath(new URL("../..", import.meta.url));
const distServer = join(repoRoot, "dist/server");

function readBuiltConfig() {
  const config = JSON.parse(readFileSync(join(distServer, "wrangler.json"), "utf8"));
  assert.ok(config.d1_databases?.[0], "dist/server/wrangler.json has no D1 binding. Run `npm run build` first.");
  return config;
}

/** A migrated, seeded D1 state directory that several workers can share. */
export function createDatabaseState() {
  const { d1_databases: [database] } = readBuiltConfig();
  const stateDir = mkdtempSync(join(tmpdir(), "portfolio-test-"));
  const wrangler = (...args) =>
    execFileSync("npx", ["wrangler", ...args, "--local", "--persist-to", stateDir], {
      cwd: repoRoot,
      env: { ...process.env, WRANGLER_LOG_PATH: join(stateDir, "wrangler.log") },
      stdio: "pipe",
    });

  const seedFile = join(stateDir, "seed.sql");
  writeFileSync(seedFile, execFileSync("node", ["scripts/content/build-seed.ts"], { cwd: repoRoot }));
  wrangler("d1", "migrations", "apply", database.binding);
  wrangler("d1", "execute", database.binding, "--file", seedFile);

  return {
    stateDir,
    remove: () => rmSync(stateDir, { recursive: true, force: true }),
  };
}

// Every built module, listed up front: Miniflare can't follow the bundle's
// computed dynamic imports (e.g. in vinext's router) to discover them.
function builtModules() {
  return readdirSync(distServer, { recursive: true })
    .filter((file) => /\.m?js$/.test(file))
    .map((file) => ({ type: "ESModule", path: join(distServer, file) }))
    .sort((first, second) =>
      // The entry module must come first.
      Number(relative(distServer, second.path) === "index.js") -
      Number(relative(distServer, first.path) === "index.js"),
    );
}

/**
 * Starts the built Worker. `vars` override wrangler.jsonc vars; requests the
 * Worker makes to other hosts go to `outbound` (default: refuse them).
 */
export async function startWorker({ stateDir, vars = {}, outbound } = {}) {
  const config = readBuiltConfig();
  const [database] = config.d1_databases;
  const mf = new Miniflare({
    modulesRoot: distServer,
    modules: builtModules(),
    compatibilityDate: config.compatibility_date,
    compatibilityFlags: config.compatibility_flags,
    bindings: { ...config.vars, ...vars },
    d1Databases: { [database.binding]: database.database_id },
    d1Persist: join(stateDir, "v3", "d1"),
    r2Buckets: Object.fromEntries((config.r2_buckets ?? []).map((bucket) => [bucket.binding, bucket.bucket_name])),
    r2Persist: join(stateDir, "v3", "r2"),
    outboundService:
      outbound ??
      ((request) =>
        new Response(`Test worker may not fetch ${request.url}`, { status: 599 })),
  });

  let db;
  try {
    db = await mf.getD1Database(database.binding);
  } catch (error) {
    // A half-started workerd keeps the test process alive; shut it first.
    await mf.dispose();
    throw error;
  }

  return {
    db,
    get: (path, headers = {}) =>
      mf.dispatchFetch(`http://localhost${path}`, {
        headers: { accept: "text/html", ...headers },
      }),
    /** Any request, e.g. fetch("/api/x", { method: "POST", headers, body }). */
    fetch: (path, init) => mf.dispatchFetch(`http://localhost${path}`, init),
    dispose: () => mf.dispose(),
  };
}
