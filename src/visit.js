// Decides whether a request for the home page came from a person's browser.

// Tools that identify themselves. "Cubot" is a phone brand, not a bot.
const BOT_UA =
  /(?<!cu)bot|crawl|spider|slurp|externalhit|whatsapp|preview|headless|phantom|puppeteer|playwright|selenium|lighthouse|pingdom|uptime|monitor|scan|checker|compatible;/i;

// Chromium 90 is from April 2021. Scanners often send much older versions.
const OLDEST_CHROMIUM = 90;

// Networks that rent servers. People on a VPN show up here too, so these visits
// are kept but counted separately. Cloudflare, Akamai and Fastly are left out
// because iCloud Private Relay uses them.
const HOSTING_NETWORK =
  /amazon|aws|google(?! fiber)|microsoft|azure|digitalocean|hetzner|ovh|linode|vultr|choopa|constant company|contabo|leaseweb|m247|datacamp|alibaba|aliyun|tencent|huawei|oracle|scaleway|hosting|hostinger|data ?cent(er|re)|server|vps|colo(cation|crossing)|cloud(?!flare)/i;

/** Returns why a request is not counted as a person, or null if it is. */
export function skipReason(request) {
  const h = request.headers;
  const ua = h.get("user-agent") ?? "";

  if (!ua.startsWith("Mozilla/5.0") || BOT_UA.test(ua)) return "bot-user-agent";

  const chromium = ua.match(/Chrome\/(\d+)/);
  if (chromium && Number(chromium[1]) < OLDEST_CHROMIUM) return "outdated-browser";

  if (/prefetch|prerender/i.test(h.get("sec-purpose") ?? h.get("purpose") ?? "")) return "prefetch";

  // Browsers send Sec-Fetch-* only over https, so plain http can't be judged.
  if (new URL(request.url).protocol === "http:") return "plain-http";

  // Every current browser sends these when someone opens a page. Scripts that
  // only copy a browser's User-Agent usually don't.
  if (
    h.get("sec-fetch-mode") !== "navigate" ||
    h.get("sec-fetch-dest") !== "document" ||
    !h.get("accept-language")
  ) {
    return "missing-browser-headers";
  }

  return null;
}

export function isHostingNetwork(organization) {
  return HOSTING_NETWORK.test(organization ?? "");
}

export function deviceType(ua) {
  if (/iPad|Tablet|Android(?!.*Mobile)/i.test(ua)) return "tablet";
  if (/Mobi|iPhone/i.test(ua)) return "mobile";
  return "desktop";
}

/** Host of the page that linked here, or "" for a direct visit. */
export function referrerHost(request) {
  try {
    const host = new URL(request.headers.get("referer")).hostname;
    return host === new URL(request.url).hostname ? "" : host;
  } catch {
    return "";
  }
}

/** An IPv6 device changes its address often but keeps its /64 prefix. */
export function networkAddress(ip) {
  if (!ip.includes(":")) return ip;
  const [head, tail] = ip.split("::");
  const start = head.split(":").filter(Boolean);
  const end = (tail ?? "").split(":").filter(Boolean);
  const zeros = Array(Math.max(0, 8 - start.length - end.length)).fill("0");
  return [...start, ...zeros, ...end].slice(0, 4).join(":");
}
