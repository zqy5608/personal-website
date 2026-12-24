import { deviceType, isHostingNetwork, networkAddress, referrerHost, skipReason } from "./visit.js";

export default {
  async fetch(request, env, ctx) {
    const response = await env.ASSETS.fetch(request);

    // 304 is a returning visitor whose browser already has the page.
    const servedPage = response.status === 200 || response.status === 304;
    if (request.method === "GET" && new URL(request.url).pathname === "/" && servedPage) {
      // Runs after the page is sent. A failure here must never break the site.
      ctx.waitUntil(
        recordVisit(request, env.DB).catch((error) =>
          console.error({ message: "visit not recorded", error: String(error) }),
        ),
      );
    }

    return response;
  },
};

async function recordVisit(request, db) {
  const day = new Date().toISOString().slice(0, 10);

  const reason = skipReason(request);
  if (reason) {
    await db
      .prepare(
        `INSERT INTO skipped (day, reason, hits) VALUES (?1, ?2, 1)
         ON CONFLICT (day, reason) DO UPDATE SET hits = hits + 1`,
      )
      .bind(day, reason)
      .run();
    return;
  }

  const ua = request.headers.get("user-agent");
  const visitor = await visitorId(request, ua, day, db);
  await db
    .prepare(
      `INSERT INTO visits (day, visitor, country, device, referrer, hosting, views)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, 1)
       ON CONFLICT (day, visitor) DO UPDATE SET views = views + 1`,
    )
    .bind(
      day,
      visitor,
      request.cf?.country ?? "",
      deviceType(ua),
      referrerHost(request),
      isHostingNetwork(request.cf?.asOrganization) ? 1 : 0,
    )
    .run();
}

/**
 * Same person, same day, same id. The random salt is deleted once the day is
 * over, so an id can't be traced back to an IP or linked across days.
 */
async function visitorId(request, ua, day, db) {
  const [, , { results }] = await db.batch([
    db.prepare("DELETE FROM salts WHERE day < ?1").bind(day),
    db.prepare("INSERT OR IGNORE INTO salts (day, salt) VALUES (?1, ?2)").bind(day, crypto.randomUUID()),
    db.prepare("SELECT salt FROM salts WHERE day = ?1").bind(day),
  ]);

  const encode = (text) => new TextEncoder().encode(text);
  const key = await crypto.subtle.importKey(
    "raw",
    encode(results[0].salt),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const address = networkAddress(request.headers.get("cf-connecting-ip") ?? "");
  const digest = await crypto.subtle.sign("HMAC", key, encode(`${address}\n${ua}`));
  return [...new Uint8Array(digest, 0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
