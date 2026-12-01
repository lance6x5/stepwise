/* Stepwise · © 2026 Silverlight DevTech. All rights reserved. */
// Project-wide rules: headers, versions, offline file list, relative URLs.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const pkg = JSON.parse(read("package.json"));

/** First-party files, skipping dotfolders. */
function files(dir = ROOT) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "node_modules" || entry.name === "dist") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...files(full));
    else out.push(path.relative(ROOT, full).split(path.sep).join("/"));
  }
  return out;
}

test("every first-party source file starts with the copyright header", () => {
  const HEADER = "Stepwise · © 2026 Silverlight DevTech. All rights reserved.";
  const source = files().filter((f) => /\.(js|mjs|css|html|svg|ps1|cmd|command)$/.test(f));
  assert.ok(source.length > 20, `${source.length} files`);
  for (const f of source) {
    const head = read(f).split("\n").slice(0, 3).join("\n");
    assert.ok(head.includes(HEADER), `${f} is missing the header`);
  }
  for (const f of [".gitignore", ".gitattributes"]) assert.ok(read(f).startsWith(`# ${HEADER}`), f);
});

test("package.json is private, unlicensed and has no dependencies", () => {
  assert.equal(pkg.name, "stepwise");
  assert.equal(pkg.private, true);
  assert.equal(pkg.type, "module");
  assert.equal(pkg.license, "UNLICENSED");
  assert.equal(pkg.author, "Silverlight DevTech");
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
  for (const s of ["serve", "test", "typecheck"]) assert.ok(pkg.scripts[s], s);
});

test("the service worker's VERSION equals package.json's version", () => {
  const m = read("sw.js").match(/const VERSION = "([^"]+)"/);
  assert.ok(m, "VERSION found");
  assert.equal(m[1], pkg.version);
});

test("the newest changelog entry is package.json's version", () => {
  const log = read("CHANGELOG.md");
  assert.ok(log.startsWith("# Changelog\n\n## "));
  const m = log.match(/^## (\S+) — \d{4}-\d{2}-\d{2}$/m);
  assert.ok(m, "an entry heading");
  assert.equal(m[1], pkg.version);
});

test("the service worker precaches exactly the app's files", () => {
  const sw = read("sw.js");
  const block = sw.slice(sw.indexOf("PRECACHE-START"), sw.indexOf("PRECACHE-END"));
  const listed = [...block.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  const expected = ["./", "index.html", "manifest.webmanifest", ...files().filter((f) => f.startsWith("src/") || f.startsWith("icons/"))];
  assert.deepEqual([...listed].sort(), [...expected].sort());
});

test("every URL is relative, so the app works under a sub-path", () => {
  const html = read("index.html");
  for (const m of html.matchAll(/\s(?:href|src|content)="([^"]*)"/g)) {
    const url = m[1];
    if (!/^(\/|https?:|\/\/)/.test(url)) continue;
    assert.fail(`absolute URL in index.html: ${url}`);
  }
  const manifest = JSON.parse(read("manifest.webmanifest"));
  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
  for (const icon of manifest.icons) {
    assert.ok(!icon.src.startsWith("/"), icon.src);
    assert.ok(fs.existsSync(path.join(ROOT, icon.src)), icon.src);
  }
  assert.match(read("src/app/main.js"), /serviceWorker\.register\("sw\.js"\)/);
  for (const f of files().filter((f) => /^(src\/|sw\.js)/.test(f))) {
    assert.doesNotMatch(read(f), /(fetch|import)\(\s*["']\//, `${f} uses an absolute path`);
    assert.doesNotMatch(read(f), /from\s+["']\//, `${f} imports an absolute path`);
  }
  assert.ok(fs.existsSync(path.join(ROOT, ".nojekyll")));
});

test("a strict Content Security Policy allows only the app's own files", () => {
  const html = read("index.html");
  const m = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/);
  assert.ok(m, "CSP meta tag");
  const csp = m[1];
  assert.match(csp, /default-src 'self'/);
  assert.doesNotMatch(csp, /https?:|unsafe-inline|unsafe-eval|\*/);
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/, "no inline scripts");
  assert.doesNotMatch(html, /\sstyle="/, "no inline styles");
});

test("the app code makes no network requests", () => {
  for (const f of files().filter((f) => f.startsWith("src/"))) {
    assert.doesNotMatch(read(f), /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b/, f);
    assert.doesNotMatch(read(f), /https?:\/\/(?!www\.w3\.org\/2000\/svg)/, f);
  }
});
