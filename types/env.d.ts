/// <reference types="vite/client" />

// Bindings and vars declared in wrangler.jsonc, as seen through `cloudflare:workers`.
declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    /** Admin-uploaded images, served at /media/<key>. */
    MEDIA: R2Bucket;
    /** https://<team>.cloudflareaccess.com; empty until Access is set up. */
    ACCESS_TEAM_DOMAIN: string;
    /** AUD tag of the Access application that protects /admin. */
    ACCESS_AUD: string;
    /** Comma-separated emails allowed into the admin. */
    ADMIN_EMAILS: string;
  }
}
