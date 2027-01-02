// Helper, not a test: the page under test (--file other.html, or the live site), its check() counter and its blocked hosts.
import path from "node:path";

export const opt = (k) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : null; };
export const file = path.resolve(opt("--file") || new URL("../../index.html", import.meta.url).pathname);
export const url = opt("--url") || "http://nightdetective.test/";
let bad = 0;
export const check = (name, ok, got) => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : " — " + JSON.stringify(got)}`); if (!ok) bad++; };
export const failures = () => bad;
/** Serve `file` at `url` in this browser context; no analytics, no web fonts. */
export async function routes(ctx) {
  await ctx.route(/cloudflareinsights|posthog|fonts\./, (r) => r.abort());
  await ctx.route("http://nightdetective.test/**", (r) => new URL(r.request().url()).pathname === "/" ? r.fulfill({ path: file, contentType: "text/html" }) : r.fulfill({ status: 404 }));
}
