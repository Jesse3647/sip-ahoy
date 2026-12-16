import { characterIds, type CharacterId } from "./characters";

export function characterUrl(id: CharacterId) {
  return `${import.meta.env.BASE_URL}characters/${id}.webp`;
}

// Share the six small sprite sheets across portraits and souvenir photos.
// The service worker caches bytes, but the browser still needs to decode them.
const sheets = new Map<CharacterId, HTMLImageElement>();
export function characterSheet(id: CharacterId) {
  let image = sheets.get(id);
  if (!image) {
    image = new Image();
    image.src = characterUrl(id);
    sheets.set(id, image);
  }
  return image;
}

export async function prepareCharacter(id: CharacterId) {
  const image = characterSheet(id);
  try {
    await image.decode();
    return true;
  } catch {
    if (sheets.get(id) === image) sheets.delete(id);
    return false;
  }
}

export function warmCrew() {
  // Avoid downloading everything twice during the first offline installation.
  for (const id of characterIds) {
    if (!sheets.has(id)) void prepareCharacter(id);
  }
}
