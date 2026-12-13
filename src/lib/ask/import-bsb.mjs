// Offline data preparation only. Run from the repository root:
// curl -fsSL https://bereanbible.com/bsb.txt | node src/lib/ask/import-bsb.mjs
// Berean Standard Bible (BSB), third printing, public domain.
// https://berean.bible/downloads.htm and https://berean.bible/terms.htm
import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const source = readFileSync(0);
assert.equal(
  createHash("sha256").update(source).digest("hex"),
  "2ac3af1de52d4e68261cba91d85c320b7eadc6560e830d99e591767b8ff5ca96",
  "The publisher file changed. Review the new text before updating the checksum.",
);

const rows = source.toString("utf8").trim().split(/\r?\n/).slice(3);
assert.equal(rows.length, 31102);
const books = {};
for (const row of rows) {
  const [, name, chapter, verse, text] = /^(.+) (\d+):(\d+)\t(.*)$/.exec(row);
  const chapters = (books[name] ??= []);
  const verses = (chapters[chapter - 1] ??= []);
  assert.equal(verses.length, verse - 1);
  // Keep blank verses in place so the publisher's numbering never shifts.
  verses.push(text.trim());
}

assert.equal(Object.keys(books).length, 66);
for (const [name, chapters] of Object.entries(books)) {
  books[name] = gzipSync(JSON.stringify(chapters), { level: 9 }).toString("base64");
}
writeFileSync(new URL("bsb.json", import.meta.url), JSON.stringify(books, null, 2) + "\n");
