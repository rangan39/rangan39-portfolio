// Runs the built Worker (dist/server) in workerd with a real local D1,
// migrated and seeded with the same commands used for development.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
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
function builtManifest() {
  const modules = Object.fromEntries(
    readdirSync(distServer, { recursive: true })
      .filter((file) => /\.m?js$/.test(file))
      .map((file) => [
        file.split(sep).join("/"),
        { type: "esm", contents: readFileSync(join(distServer, file), "utf8") },
      ]),
  );
  assert.ok(modules["index.js"], "dist/server/index.js is missing. Run `npm run build` first.");
  return { mainModule: "index.js", modulesRoot: distServer, modules };
}

/** wrangler-style vars and bindings as Miniflare 5 `env` entries. */
function workerEnv(config, vars) {
  const env = {};
  for (const [name, value] of Object.entries({ ...config.vars, ...vars })) {
    env[name] = typeof value === "string" ? { type: "text", value } : { type: "json", value };
  }
  for (const database of config.d1_databases ?? []) {
    env[database.binding] = { type: "d1", id: database.database_id };
  }
  for (const bucket of config.r2_buckets ?? []) {
    env[bucket.binding] = { type: "r2", name: bucket.bucket_name };
  }
  return env;
}

/**
 * Starts the built Worker. `vars` override wrangler.jsonc vars; requests the
 * Worker makes to other hosts go to `outbound` (default: refuse them).
 */
export async function startWorker({ stateDir, vars = {}, outbound } = {}) {
  const config = readBuiltConfig();
  const [database] = config.d1_databases;
  const mf = new Miniflare({
    // Same layout as `wrangler ... --local --persist-to stateDir`, which
    // createDatabaseState uses to migrate and seed.
    resourcePersistencePath: join(stateDir, "v3"),
    enableDevRegistry: false,
    workers: [
      {
        config: {
          name: config.name,
          compatibilityDate: config.compatibility_date,
          compatibilityFlags: config.compatibility_flags,
          manifest: builtManifest(),
          env: workerEnv(config, vars),
        },
        dev: {
          rootPath: distServer,
          outboundService: {
            type: "fetcher",
            handler:
              outbound ??
              ((request) =>
                new Response(`Test worker may not fetch ${request.url}`, { status: 599 })),
          },
        },
      },
    ],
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
    /**
     * POSTs a body that declares `declaredBytes` but is never finished, for
     * checking that a route refuses it by Content-Length alone. Really sending
     * it is a race: the Worker answers without reading the body, so the
     * connection can close mid-send and fail the request with EPIPE.
     */
    postDeclaringSize: (path, declaredBytes, headers = {}) =>
      mf.dispatchFetch(`http://localhost${path}`, {
        method: "POST",
        headers: { ...headers, "content-length": String(declaredBytes) },
        body: new ReadableStream({
          start: (controller) => controller.enqueue(new Uint8Array(1)),
        }),
        duplex: "half",
        // A route that waits for the rest of the body would hang forever.
        signal: AbortSignal.timeout(10_000),
      }),
    dispose: () => mf.dispose(),
  };
}
