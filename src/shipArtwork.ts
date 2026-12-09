import artwork from "./data/ship-artwork.json";

/** Only verified photos belong here. Code licensing never overrides photo licensing. */
export type ShipPhoto = {
  file: string;
  creator: string;
  source: string;
  sourceTitle: string;
  sourceSha256: string;
  setting: string;
  license: string;
  licenseUrl: string;
  changes: string;
};
export const shipArtwork: Record<string, ShipPhoto> = artwork;
