// A fake Cloudflare Access team for tests: a throwaway RSA key whose public
// half is served as the team's key set, and helpers to sign tokens with it.
import { exportJWK, generateKeyPair, SignJWT } from "jose";

export const teamDomain = "https://test-team.cloudflareaccess.com";
export const audience = "test-admin-aud";
export const ownerEmail = "owner@example.com";
export const keyId = "test-key";

export const accessVars = {
  ACCESS_TEAM_DOMAIN: teamDomain,
  ACCESS_AUD: audience,
  ADMIN_EMAILS: ownerEmail,
};

export async function createAccessTeam() {
  const signingKey = await generateKeyPair("RS256", { extractable: true });
  const team = { signingKey, certsRequests: 0 };

  team.keySet = async () => {
    const jwk = await exportJWK(signingKey.publicKey);
    return { keys: [{ ...jwk, kid: keyId, alg: "RS256", use: "sig" }] };
  };

  /** Miniflare outboundService: serves the team's keys, refuses anything else. */
  team.outbound = async (request) => {
    const url = new URL(request.url);
    if (url.origin === teamDomain && url.pathname === "/cdn-cgi/access/certs") {
      team.certsRequests += 1;
      return Response.json(await team.keySet());
    }
    return new Response(`Unexpected outbound request to ${request.url}`, { status: 599 });
  };

  team.signToken = ({
    email = ownerEmail,
    aud = audience,
    iss = teamDomain,
    expiresAt = "5m",
    key = signingKey.privateKey,
    claims = {},
  } = {}) => {
    const payload = email === null ? { ...claims } : { email, ...claims };
    return new SignJWT(payload)
      .setProtectedHeader({ alg: "RS256", kid: keyId })
      .setIssuer(iss)
      .setAudience(aud)
      .setIssuedAt(Math.floor(Date.now() / 1000) - 120)
      .setExpirationTime(expiresAt)
      .sign(key);
  };

  return team;
}

export const accessHeader = (token) => ({ "cf-access-jwt-assertion": token });
