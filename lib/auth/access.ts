import { createRemoteJWKSet, errors, jwtVerify } from "jose";

/**
 * Verifies the JWT that Cloudflare Access attaches to requests it has let
 * through (`Cf-Access-Jwt-Assertion`). Access is the front door; this check
 * means a misconfigured or bypassed Access policy still can't reach /admin.
 * https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/
 */

export const accessTokenHeader = "cf-access-jwt-assertion";

export type AccessConfig = {
  /** e.g. https://my-team.cloudflareaccess.com — also the token issuer. */
  teamDomain: string;
  /** The Access application's AUD tag. */
  audience: string;
  /** Lower-cased emails allowed into the admin, on top of the Access policy. */
  allowedEmails: string[];
};

export type AccessEnv = {
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  ADMIN_EMAILS?: string;
};

export type AdminIdentity = {
  email: string;
  /**
   * Ends the Cloudflare Access session. Null in local dev, where there is
   * no Access session to end.
   */
  signOutUrl: string | null;
};

export type AccessCheck =
  | { ok: true; identity: AdminIdentity }
  | { ok: false; status: 401 | 403 | 503; reason: string };

/** Returns null when Access isn't set up, so callers can fail closed. */
export function readAccessConfig(env: AccessEnv): AccessConfig | null {
  const teamDomain = env.ACCESS_TEAM_DOMAIN?.trim().replace(/\/+$/, "");
  const audience = env.ACCESS_AUD?.trim();
  const allowedEmails = (env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

  if (!teamDomain || !audience || allowedEmails.length === 0) return null;

  // Keys are fetched from this domain, so never trust anything but Access.
  const url = new URL(teamDomain);
  if (url.protocol !== "https:" || !url.hostname.endsWith(".cloudflareaccess.com") || url.pathname !== "/") {
    throw new Error(
      `ACCESS_TEAM_DOMAIN must look like https://<team>.cloudflareaccess.com, got "${teamDomain}". Fix it in wrangler.jsonc.`,
    );
  }

  return { teamDomain: url.origin, audience, allowedEmails };
}

// One key set per team domain per isolate; jose caches and refreshes keys.
const keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function keySetFor(teamDomain: string) {
  let keySet = keySets.get(teamDomain);
  if (!keySet) {
    keySet = createRemoteJWKSet(new URL("/cdn-cgi/access/certs", teamDomain));
    keySets.set(teamDomain, keySet);
  }
  return keySet;
}

// Failures that mean "this token is not acceptable", as opposed to faults
// such as Access's key endpoint being unreachable, which should surface.
const rejectedTokenErrors = [
  errors.JWTExpired,
  errors.JWTClaimValidationFailed,
  errors.JWTInvalid,
  errors.JWSInvalid,
  errors.JWSSignatureVerificationFailed,
  errors.JWKSNoMatchingKey,
  errors.JWKSMultipleMatchingKeys,
  errors.JOSEAlgNotAllowed,
  errors.JOSENotSupported,
];

export async function verifyAccessToken(
  token: string | null,
  config: AccessConfig,
): Promise<AccessCheck> {
  if (!token) {
    return { ok: false, status: 401, reason: "No Cloudflare Access token on the request." };
  }

  let payload;
  try {
    ({ payload } = await jwtVerify(token, keySetFor(config.teamDomain), {
      issuer: config.teamDomain,
      audience: config.audience,
      algorithms: ["RS256"],
    }));
  } catch (error) {
    if (rejectedTokenErrors.some((type) => error instanceof type)) {
      return { ok: false, status: 403, reason: `Access token rejected: ${(error as Error).message}` };
    }
    throw error;
  }

  // Service tokens carry no email; only people may use the admin.
  const email = typeof payload.email === "string" ? payload.email.toLowerCase() : null;
  if (!email || !config.allowedEmails.includes(email)) {
    return { ok: false, status: 403, reason: "This account is not allowed into the admin." };
  }

  return {
    ok: true,
    identity: {
      email,
      signOutUrl: new URL("/cdn-cgi/access/logout", config.teamDomain).href,
    },
  };
}

/**
 * The single entry point for admin checks. In `vite dev` there is no Access
 * in front of localhost, so the dev server gets a stand-in identity; the
 * production build compiles that branch away.
 */
export async function checkAdminRequest(
  headers: Headers,
  env: AccessEnv,
): Promise<AccessCheck> {
  if (import.meta.env.DEV) {
    return { ok: true, identity: { email: "dev@localhost", signOutUrl: null } };
  }

  const config = readAccessConfig(env);
  if (!config) {
    return {
      ok: false,
      status: 503,
      reason: "Admin sign-in isn't configured. Set ACCESS_TEAM_DOMAIN, ACCESS_AUD and ADMIN_EMAILS in wrangler.jsonc.",
    };
  }

  return verifyAccessToken(headers.get(accessTokenHeader), config);
}
