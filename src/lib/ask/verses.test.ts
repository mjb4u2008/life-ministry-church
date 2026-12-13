import { describe, expect, it } from "vitest";
import { lookupVerse, TRANSLATION } from "./verses";

describe("lookupVerse", () => {
  it("returns the local BSB text with a canonical reference", () => {
    expect(TRANSLATION).toBe("BSB");
    expect(lookupVerse(" 1   PETER 5:7 ")).toEqual({
      reference: "1 Peter 5:7",
      text: "Cast all your anxiety on Him, because He cares for you.",
    });
    expect(lookupVerse("Psalms 119:176")).toEqual({
      reference: "Psalm 119:176",
      text: "I have strayed like a lost sheep; seek Your servant, for I have not forgotten Your commandments.",
    });
    expect(lookupVerse("Song of Songs 1:1")).toEqual(lookupVerse("Song of Solomon 1:1"));
  });

  it("resolves both ends of the Bible and the maximum four-verse range", () => {
    expect(lookupVerse("Genesis 1:1-4")?.text).toMatch(/^In the beginning God created .*darkness\.$/);
    expect(lookupVerse("Revelation 22:21")?.text).toBe("The grace of the Lord Jesus be with all the saints. Amen.");
  });

  it.each(["Philippians 4:6-7", "philippians 4:6 – 7"])("joins the exact verses of %s", (ref) => {
    expect(lookupVerse(ref)).toEqual({
      reference: "Philippians 4:6-7",
      text: "Be anxious for nothing, but in everything, by prayer and petition, with thanksgiving, present your requests to God. And the peace of God, which surpasses all understanding, will guard your hearts and your minds in Christ Jesus.",
    });
  });

  it.each([
    "", "Fake 1:1", "constructor 1:1", "John 0:1", "John 1:0", "John 3:16 trailing",
    "John 3", "John 3:16-20", "John 3:17-16", "John 3:36-4:1", "John 3:36-37",
    "Psalm 151:1", "Psalm 119:177", "Matthew 17:21", "Matthew 17:20-22",
  ])("rejects malformed or incomplete passages (%s)", (ref) => {
    expect(lookupVerse(ref)).toBeNull();
  });
});
