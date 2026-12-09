import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { shipArtwork } from "../src/shipArtwork";

describe("distributed ship photo licenses", () => {
  it("ships attributed derivatives within the photo size budget", () => {
    const notices = readFileSync("public/THIRD_PARTY_NOTICES.txt", "utf8");
    const files = readdirSync("public/ship-photos").sort();
    expect(files).toEqual(
      Object.values(shipArtwork)
        .map((photo) => photo.file)
        .sort(),
    );
    expect(Object.keys(shipArtwork)).toHaveLength(12);
    for (const photo of Object.values(shipArtwork)) {
      expect(photo.sourceSha256).toMatch(/^[a-f0-9]{64}$/);
      expect(photo.creator.trim()).not.toBe("");
      expect(photo.source).toMatch(
        /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/,
      );
      expect(photo.licenseUrl).toMatch(/^https:\/\/creativecommons\.org\//);
      for (const value of [
        photo.creator,
        photo.source,
        photo.licenseUrl,
        photo.sourceSha256,
        photo.changes,
      ]) {
        expect(notices).toContain(value);
      }
      // Keep the complete fleet inexpensive to download and precache.
      expect(statSync(`public/ship-photos/${photo.file}`).size).toBeLessThan(
        100_000,
      );
    }
    expect(shipArtwork["Explorer of the Seas"]).toBeUndefined();
    expect(shipArtwork["Radiance of the Seas"]).toBeUndefined();
    expect(shipArtwork["Utopia of the Seas"]).toBeUndefined();
  });
});
