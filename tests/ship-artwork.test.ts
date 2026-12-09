import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { shipArtwork } from "../src/shipArtwork";
import sources from "../docs/fleet-photo-sources.json";

describe("distributed ship photo licenses", () => {
  it("ships only reviewed derivatives with matching source hashes, attribution and notices", () => {
    const notices = readFileSync("public/THIRD_PARTY_NOTICES.txt", "utf8");
    const files = readdirSync("public/ship-photos").sort();
    expect(files).toEqual(
      Object.values(shipArtwork)
        .map((photo) => photo.file)
        .sort(),
    );
    expect(Object.keys(shipArtwork)).toHaveLength(11);
    for (const [ship, photo] of Object.entries(shipArtwork)) {
      const source = sources.find((source) => source.ship === ship)!;
      expect(source.review_status).toBe("included");
      expect(photo.sourceSha256).toBe(source.sha256);
      expect(photo.creator).toBe(source.creator);
      expect(photo.licenseUrl).toBe(source.license_url);
      expect(photo.sourceTitle).toBe(source.title);
      for (const value of [
        photo.creator,
        photo.source,
        photo.licenseUrl,
        photo.sourceSha256,
        photo.changes,
      ]) {
        expect(notices).toContain(value);
      }
      // Workbox's default per-file precache limit must include every derivative.
      expect(statSync(`public/ship-photos/${photo.file}`).size).toBeLessThan(
        2 * 1024 * 1024,
      );
    }
    expect(shipArtwork["Odyssey of the Seas"]).toBeUndefined();
    expect(shipArtwork["Explorer of the Seas"]).toBeUndefined();
    expect(shipArtwork["Radiance of the Seas"]).toBeUndefined();
    expect(shipArtwork["Utopia of the Seas"]).toBeUndefined();
  });
});
