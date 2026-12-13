import { gunzipSync } from "node:zlib";
import books from "./bsb.json";

// Public-domain Berean Standard Bible. See import-bsb.mjs for source and checksum.
export const TRANSLATION = "BSB";

type Book = keyof typeof books;
const names = new Map<string, Book>();
for (const book of Object.keys(books) as Book[]) names.set(book.toLowerCase(), book);
names.set("psalms", "Psalm");
names.set("song of songs", "Song of Solomon");

// Bundle the compressed data with the Node route. Only unpack books as needed.
const cache = new Map<Book, string[][]>();
function chapters(book: Book): string[][] {
  const cached = cache.get(book);
  if (cached) return cached;
  const data = gunzipSync(Buffer.from(books[book], "base64"));
  const parsed: string[][] = JSON.parse(data.toString("utf8"));
  cache.set(book, parsed);
  return parsed;
}

export function lookupVerse(reference: string): { reference: string; text: string } | null {
  if (typeof reference !== "string" || reference.length > 80) return null;
  const normalized = reference.trim().toLowerCase().replace(/\s+/g, " ");
  const match = /^(.+) ([1-9]\d{0,2}) *: *([1-9]\d{0,2})(?: *[-–] *([1-9]\d{0,2}))?$/.exec(normalized);
  if (!match) return null;
  const [, name, chapter, first, last = first] = match;
  const book = names.get(name);
  const start = Number(first);
  const end = Number(last);
  if (!book || end < start || end - start >= 4) return null;

  const verses = chapters(book)[Number(chapter) - 1];
  if (!verses || end > verses.length) return null;
  const passage = verses.slice(start - 1, end);
  // Some verse numbers are intentionally blank in this edition.
  if (passage.some((verse) => !verse)) return null;
  return {
    reference: `${book} ${chapter}:${start}${end > start ? `-${end}` : ""}`,
    text: passage.join(" "),
  };
}
