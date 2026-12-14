// Bindings declared in wrangler.jsonc, as seen through `cloudflare:workers`.
declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
  }
}
