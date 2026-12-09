# Ship artwork

Ship cards use the existing Lucide ship icon unless a verified, suitably licensed
photo is listed in `src/data/ship-artwork.json`. Ship names, IDs, saved sailings,
and journal storage are unchanged. Official fleet images and their downloader
have been removed; do not use promotional photos as editing inputs.

## Licensed photo work awaiting access

The first intended source is [D. Henton’s Star of the Seas Cádiz photo](https://commons.wikimedia.org/wiki/File:Star_of_the_Seas_-_Cadiz_-_Spain_01.jpg),
identified in issue #2 as [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
The environment's proxy returned HTTP 403 for Wikimedia on December 8, 2026.
HTTPS access to `commons.wikimedia.org` (source, metadata) and
`upload.wikimedia.org` (image downloads) is needed to verify attribution and
license, obtain the source, and complete the edit. No source image was downloaded
or edited, and no photo license verification is claimed. All 31 ships use icons
pending suitable verified photographs. This is a partial implementation of #2.

## Adding a photo

Prefer CC0 or CC BY; CC BY-SA is acceptable if the derivative is distributed
under that license. Store approved files in `public/ship-photos/`, separate from
the retired `ships/` paths. Each manifest entry is keyed by the existing ship name
and must include `file`, `creator`, `source`, `license`, `licenseUrl`, and `changes`.
Record exact attribution and modifications in the notices as well. Credits render
from the same manifest at **Menu → Licenses & Credits**. MIT covers the original
code and documentation, not third-party photos.

Use consistent wide crops with bright sky and open water. Mask and preserve the
original vessel pixels; edit surroundings to remove distracting boats, wakes, or
shoreline, with only light ship color correction. Disclose AI-assisted background
edits in `changes`. Compare the source and derivative for correct names, deck
features, silhouette, and identity before approving. Reject distorted ships.
Use the icon for any ship without a suitable verified source.

## Offline upgrades and verification

Approved photos are bundled and precached with the app. On activation, the new
worker removes retired official image paths from existing caches, including
legacy cache names. Workbox also cleans outdated precache entries. An already
open older app receives the existing update prompt; migration runs when the
user activates that update, preserving unsaved forms and IndexedDB data.

Run `npm run build`, `npm test`, then serve the production build on port 4173 and
run `npm run test:browser -- tests/browser/sailing-picker.spec.ts tests/browser/mobile.spec.ts tests/browser/offline-first-visit.spec.ts tests/browser/licenses.spec.ts`.
Coverage includes saved-trip switching, mobile layouts, fallback availability,
first-install offline images, license documents offline, modal dismissal/focus,
and a service-worker upgrade seeded with old promotional images.
