#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..");

const HOST = "ravenadv.biz";
const KEY = "58155ae481a7294a5e6e07b126506ca1";
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;

const sitemapPath = resolve(rootDir, "sitemap.xml");
const sitemapXml = readFileSync(sitemapPath, "utf8");
const urlList = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());

if (urlList.length === 0) {
  console.error("No <loc> URLs found in sitemap.xml");
  process.exit(1);
}

const payload = {
  host: HOST,
  key: KEY,
  keyLocation: KEY_LOCATION,
  urlList,
};

console.log(`Submitting ${urlList.length} URLs to IndexNow for ${HOST}...`);
const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify(payload),
});

const text = await res.text();
console.log(`IndexNow response: HTTP ${res.status} ${res.statusText}`);
if (text) console.log(text);

if (!res.ok && res.status !== 202) {
  process.exit(1);
}
