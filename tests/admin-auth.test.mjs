// The admin is only reachable with a valid Cloudflare Access token for an
// allowed email. Tokens here are signed with a throwaway RSA key whose public
// half is served as the Access team's key set.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { createDatabaseState, startWorker } from "./support/worker.mjs";

const teamDomain = "https://test-team.cloudflareaccess.com";
const audience = "test-admin-aud";
const ownerEmail = "owner@example.com";
const keyId = "test-key";

let state;
let accessKey;
let attackerKey;
let certsRequests = 0;

async function accessKeySet() {
  const jwk = await exportJWK(accessKey.publicKey);
  return { keys: [{ ...jwk, kid: keyId, alg: "RS256", use: "sig" }] };
}

function accessOutbound(request) {
  const url = new URL(request.url);
  if (url.origin === teamDomain && url.pathname === "/cdn-cgi/access/certs") {
    certsRequests += 1;
    return accessKeySet().then((keys) => Response.json(keys));
  }
  return new Response(`Unexpected outbound request to ${request.url}`, { status: 599 });
}

async function signToken({
  email = ownerEmail,
  aud = audience,
  iss = teamDomain,
  expiresAt = "5m",
  key = accessKey.privateKey,
  claims = {},
} = {}) {
  const payload = email === null ? { ...claims } : { email, ...claims };
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "RS256", kid: keyId })
    .setIssuer(iss)
    .setAudience(aud)
    .setIssuedAt(Math.floor(Date.now() / 1000) - 120)
    .setExpirationTime(expiresAt)
    .sign(key);
}

function unsignedToken(payload) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "none", kid: keyId })}.${encode(payload)}.`;
}

async function hmacToken() {
  // Algorithm confusion: an HS256 token keyed with something public.
  const secret = new TextEncoder().encode(JSON.stringify(await accessKeySet()));
  return new SignJWT({ email: ownerEmail })
    .setProtectedHeader({ alg: "HS256", kid: keyId })
    .setIssuer(teamDomain)
    .setAudience(audience)
    .setExpirationTime("5m")
    .sign(secret);
}

const accessHeader = (token) => ({ "cf-access-jwt-assertion": token });
const adminPaths = ["/admin", "/api/admin/session"];

before(async () => {
  state = createDatabaseState();
  accessKey = await generateKeyPair("RS256", { extractable: true });
  attackerKey = await generateKeyPair("RS256", { extractable: true });
});

after(() => state?.remove());

describe("before Access is configured", () => {
  let worker;
  before(async () => {
    worker = await startWorker({ stateDir: state.stateDir });
  });
  after(() => worker?.dispose());

  test("the admin is closed (503) and the public site still works", async () => {
    for (const path of adminPaths) {
      const response = await worker.get(path, accessHeader(await signToken()));
      assert.equal(response.status, 503, path);
      await response.text();
    }
    const home = await worker.get("/");
    assert.equal(home.status, 200);
    await home.text();
  });
});

describe("with Access configured", () => {
  let worker;
  before(async () => {
    worker = await startWorker({
      stateDir: state.stateDir,
      vars: {
        ACCESS_TEAM_DOMAIN: teamDomain,
        ACCESS_AUD: audience,
        ADMIN_EMAILS: ` Someone@else.example , ${ownerEmail.toUpperCase()} `,
      },
      outbound: accessOutbound,
    });
  });
  after(() => worker?.dispose());

  test("requests without a token are refused with 401", async () => {
    for (const path of [...adminPaths, "/admin/anything/deeper"]) {
      const response = await worker.get(path);
      assert.equal(response.status, 401, path);
      assert.doesNotMatch(await response.text(), /Signed in as/);
    }
  });

  test("the owner's token opens the admin page and API", async () => {
    const token = await signToken({ email: "Owner@Example.com" });

    const page = await worker.get("/admin", accessHeader(token));
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /Signed in as/);
    assert.match(html, /owner@example\.com/);
    assert.match(html, /2 published/, "journal post counts come from D1");
    assert.match(html, /noindex/);
    assert.match(
      html,
      /href="https:\/\/test-team\.cloudflareaccess\.com\/cdn-cgi\/access\/logout"/,
      "sign-out must end the session on the team's Access domain",
    );
    assert.doesNotMatch(html, /href="\/cdn-cgi\/access\/logout"/);

    const session = await worker.get("/api/admin/session", accessHeader(token));
    assert.equal(session.status, 200);
    assert.deepEqual(await session.json(), { email: ownerEmail });
    assert.ok(certsRequests > 0, "keys must come from the Access team domain");
  });

  const rejected = {
    "an email that isn't allowed": () => signToken({ email: "intruder@example.com" }),
    "a service token with no email": () => signToken({ email: null, claims: { common_name: "ci" } }),
    "another Access application's token": () => signToken({ aud: "some-other-aud" }),
    "a token from another team": () => signToken({ iss: "https://evil-team.cloudflareaccess.com" }),
    "an expired token": () => signToken({ expiresAt: Math.floor(Date.now() / 1000) - 60 }),
    "a token signed with someone else's key": () => signToken({ key: attackerKey.privateKey }),
    "an unsigned (alg: none) token": async () =>
      unsignedToken({ email: ownerEmail, iss: teamDomain, aud: audience, exp: Math.floor(Date.now() / 1000) + 300 }),
    "an HS256 algorithm-confusion token": hmacToken,
    "garbage": async () => "not-a-jwt",
  };

  for (const [name, makeToken] of Object.entries(rejected)) {
    test(`refuses ${name} with 403`, async () => {
      const token = await makeToken();
      for (const path of adminPaths) {
        const response = await worker.get(path, accessHeader(token));
        assert.equal(response.status, 403, `${path} with ${name}`);
        assert.doesNotMatch(await response.text(), /Signed in as|owner@example/);
      }
    });
  }

  test("a token in the CF_Authorization cookie alone is not trusted", async () => {
    const response = await worker.get("/api/admin/session", {
      cookie: `CF_Authorization=${await signToken()}`,
    });
    assert.equal(response.status, 401);
    await response.text();
  });

  test("public pages are untouched by the admin guard", async () => {
    for (const path of ["/", "/api/journal/neurips-2026-what-counts-as-progress"]) {
      const response = await worker.get(path);
      assert.equal(response.status, 200, path);
      await response.text();
    }
  });
});

describe("with a team domain that isn't Cloudflare Access", () => {
  let worker;
  before(async () => {
    worker = await startWorker({
      stateDir: state.stateDir,
      vars: {
        ACCESS_TEAM_DOMAIN: "https://keys.attacker.example",
        ACCESS_AUD: audience,
        ADMIN_EMAILS: ownerEmail,
      },
      outbound: accessOutbound,
    });
  });
  after(() => worker?.dispose());

  test("the admin stays shut instead of trusting those keys", async () => {
    const response = await worker.get("/api/admin/session", accessHeader(await signToken()));
    assert.notEqual(response.status, 200);
    assert.doesNotMatch(await response.text(), /owner@example/);
  });
});
