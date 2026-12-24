import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const pickLanguage = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function shownLanguage(languages, saved = null) {
  const documentElement = { lang: "en" };
  const localStorage = {
    getItem() {
      if (saved instanceof Error) throw saved;
      return saved;
    },
  };
  vm.runInNewContext(pickLanguage, {
    document: { documentElement },
    navigator: { languages, language: languages?.[0] },
    localStorage,
  });
  return documentElement.lang;
}

test("follows the browser language and falls back to English", () => {
  const cases = [
    [["zh-CN", "zh"], "zh-CN"],
    [["zh"], "zh-CN"],
    [["zh-Hans-CN"], "zh-CN"],
    [["zh-TW", "en"], "zh-CN"],
    [["en-US", "en"], "en"],
    [["en-US", "zh-CN"], "en"],
    [["fr-FR", "zh-CN", "en"], "zh-CN"],
    [["ja-JP"], "en"],
    [["fr-FR", "de"], "en"],
    [[], "en"],
    [undefined, "en"],
  ];
  for (const [languages, expected] of cases) {
    assert.equal(shownLanguage(languages), expected, String(languages));
  }
});

test("a saved choice wins, and a bad or blocked one is ignored", () => {
  assert.equal(shownLanguage(["zh-CN"], "en"), "en");
  assert.equal(shownLanguage(["en-US"], "zh-CN"), "zh-CN");
  assert.equal(shownLanguage(["zh-CN"], "xx"), "zh-CN");
  assert.equal(shownLanguage(["zh-CN"], new Error("storage blocked")), "zh-CN");
});

test("every English text has a Chinese one", () => {
  const count = (lang) => html.split(`<span lang="${lang}">`).length - 1;
  assert.ok(count("en") > 100);
  assert.equal(count("en"), count("zh-CN"));
});
