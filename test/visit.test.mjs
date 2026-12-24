// Run with: node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { deviceType, isHostingNetwork, networkAddress, referrerHost, skipReason } from "../src/visit.js";

const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
const WECHAT = "Mozilla/5.0 (Linux; Android 14; 23127PN0CC; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.6723.103 Mobile Safari/537.36 XWEB/1300 MicroMessenger/8.0.50";

const browser = {
  "sec-fetch-mode": "navigate",
  "sec-fetch-dest": "document",
  "accept-language": "zh-CN,zh;q=0.9",
};
const page = (ua, headers = browser, url = "https://me.asyncotter.com/") =>
  new Request(url, { headers: { "user-agent": ua, ...headers } });

// Node's Request drops sec-* headers, so hand skipReason a plain stand-in.
const visit = (ua, headers = browser, url = "https://me.asyncotter.com/") => ({
  url,
  headers: new Map(Object.entries({ "user-agent": ua, ...headers })),
});

test("counts people", () => {
  for (const ua of [CHROME, IPHONE, WECHAT, CHROME.replace("Macintosh", "CUBOT")]) {
    assert.equal(skipReason(visit(ua)), null, ua);
  }
});

test("skips bots that identify themselves", () => {
  for (const ua of [
    "",
    "curl/7.29.0",
    "Go-http-client/2.0",
    "Mozilla/5.0 (l9scan/2.0; +https://leakix.net)",
    "Mozilla/5.0 (compatible; CMS-Checker/1.0; +https://example.com)",
    "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
    `${CHROME}; compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot`,
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15 (Applebot/0.1; +http://www.apple.com/go/applebot)",
    CHROME.replace("Chrome/", "HeadlessChrome/"),
  ]) {
    assert.equal(skipReason(visit(ua)), "bot-user-agent", ua);
  }
});

test("skips bots that pretend to be a browser", () => {
  assert.equal(skipReason(visit(CHROME, {})), "missing-browser-headers");
  assert.equal(skipReason(visit(CHROME, { ...browser, "accept-language": "" })), "missing-browser-headers");
  assert.equal(skipReason(visit(CHROME.replace("159", "68"))), "outdated-browser");
});

test("keeps prefetches and plain http apart", () => {
  assert.equal(skipReason(visit(CHROME, { ...browser, "sec-purpose": "prefetch;prerender" })), "prefetch");
  assert.equal(skipReason(visit(CHROME, {}, "http://me.asyncotter.com/")), "plain-http");
});

test("recognises hosting networks", () => {
  for (const org of ["Google Cloud", "Amazon.com, Inc.", "DigitalOcean, LLC", "Alibaba (US) Technology", "Oracle Cloud"]) {
    assert.equal(isHostingNetwork(org), true, org);
  }
  for (const org of ["Comcast Cable", "China Mobile", "CHINANET", "Google Fiber Inc.", "Cloudflare, Inc.", undefined]) {
    assert.equal(isHostingNetwork(org), false, org);
  }
});

test("reads device and referrer", () => {
  assert.equal(deviceType(CHROME), "desktop");
  assert.equal(deviceType(IPHONE), "mobile");
  assert.equal(deviceType(WECHAT), "mobile");
  assert.equal(deviceType("Mozilla/5.0 (Linux; Android 14; SM-X910) Chrome/150.0 Safari/537.36"), "tablet");
  assert.equal(referrerHost(page(CHROME, { referer: "https://www.linkedin.com/feed/?x=1" })), "www.linkedin.com");
  assert.equal(referrerHost(page(CHROME, { referer: "https://me.asyncotter.com/" })), "");
  assert.equal(referrerHost(page(CHROME)), "");
});

test("treats one IPv6 network as one address", () => {
  assert.equal(networkAddress("203.0.113.7"), "203.0.113.7");
  assert.equal(networkAddress("2001:db8:1:2:aaaa::1"), networkAddress("2001:db8:1:2:bbbb:cccc:dddd:eeee"));
  assert.notEqual(networkAddress("2001:db8:1:2::1"), networkAddress("2001:db8:1:3::1"));
  assert.equal(networkAddress("2001:db8::1"), "2001:db8:0:0");
});
