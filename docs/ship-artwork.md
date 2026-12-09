# Ship artwork

Eleven ships now have locally bundled, edited Commons photographs. The other
twenty ships use the existing Lucide ship icon. Ship names, IDs, saved sailings
and journal storage are unchanged. Official promotional fleet assets and their
downloader have been removed.

## Sources, licenses, and review

The user supplied two source archives containing fifteen photographs and their
attribution/license records. Each source file's SHA-256 matched its supplied
record before editing. [Source records and decisions](fleet-photo-sources.json)
retain creator, original title (including previous crop notices), source URL,
license, dimensions, EXIF orientation and hash. Wikimedia access remains blocked;
these are supplied provenance records, not a new live metadata fetch.

The approved derivatives are in `public/ship-photos/`. Their creator, source title,
source URL, source hash, license, setting and modifications are recorded in
`src/data/ship-artwork.json`, the in-app **Menu → Licenses & Credits**, and
`public/THIRD_PARTY_NOTICES.txt`. CC BY-SA derivatives retain their specified
share-alike license. MIT covers original application code/documentation, not
these photos. The original source ZIPs, unused originals and unapproved generated
candidates are staging files, excluded from Git and production/offline output.

All photographic edits used the image-generation editing tool with the supplied
photo as input. Prompts protected the original vessel and requested background-only
changes plus light exposure/color correction. Source/derivative comparisons checked
silhouette, camera view, decks, lifeboats, names and branding. This is a visual
review, not a claim of pixel-identical vessel preservation. ImageMagick only
encoded the accepted output to WebP, without further photographic edits.
Liberty's supplied EXIF orientation was honored so the ship is upright.

The user's revised direction is varied, plausible cruising scenery rather than
identical open-water shots. Backgrounds are **illustrative destinations, not the
original photo locations or verified current itineraries**. Land is distant with
clear deep water around the vessel; near-shore/sandbar candidates were rejected.
No edits should imply these large ships can navigate shallow lagoons.

| Ship | Illustrative setting |
| --- | --- |
| Star | Offshore Bahamas |
| Allure | Offshore St Maarten-inspired Caribbean coast |
| Harmony | Offshore Cozumel-inspired Caribbean coast |
| Icon | Offshore Bahamas |
| Legend | Offshore Mallorca-inspired Mediterranean coast |
| Liberty | Offshore Bermuda |
| Navigator | Offshore Cabo-inspired Mexican Riviera |
| Oasis | Offshore Italian Riviera-inspired coast at sunset |
| Quantum | Broad Alaska fjord with a distant glacier |
| Serenade | Broad Alaska Inside Passage sound |
| Wonder | Offshore Bahamas, retaining the source stern view |

Four supplied sources remain deferred: Odyssey was rejected after user review because its hazy source produced artificial-looking detail; Utopia has a service boat obscuring a
substantial section of hull; Radiance has a dock obscuring the lower bow/waterline;
Explorer's edited candidates distorted the small hull lettering. Their icons
remain until a faithful edit or more suitable source is available. Sixteen other
ships were absent from this source batch and also retain icons.

## Adding a photo

Prefer CC0 or CC BY; CC BY-SA is acceptable with the required derivative license.
Use the existing ship name as the manifest key. Each entry must include `file`,
`creator`, `source`, `sourceTitle`, `sourceSha256`, `license`, `licenseUrl`, `setting`
and `changes`. Store only accepted derivatives under `public/ship-photos/`, never
under retired `ships/` paths. Keep notices and source records synchronized.

Use consistent 16:9 framing and preserve the actual vessel wherever possible.
Cards use `object-fit: contain`, including small thumbnails, so the bow, stern and
masts are not lost to UI cropping. Reject invented features, distorted names,
implausible shallow-water scenes or sources that require reconstructing hidden
ship details. Disclose AI-assisted background changes and retain prior notices.

## Offline upgrades and verification

The eleven WebP files total approximately 3.2 MiB; each is below Workbox's default
2 MiB per-file precache limit. All eleven are precached for first-visit offline
use, even before the ship has been selected. On activation, the worker removes
retired promotional URLs from all existing caches. Workbox cleans old precache
entries. The existing update prompt lets the user activate an update without
interrupting an unsaved form; IndexedDB data is preserved.

Run `npm run build`, `npm test`, then serve the root production build on port 4173
and run `npm run test:browser -- tests/browser/sailing-picker.spec.ts tests/browser/mobile.spec.ts tests/browser/offline-first-visit.spec.ts tests/browser/licenses.spec.ts`.
Coverage includes all eleven photos offline, missing/failed-image fallbacks,
wide framing, mobile layouts, saved sailings, per-photo credits, modal dismissal
and focus return, license documents offline and a legacy-worker upgrade.
See [test results and mobile screenshots](review/issue-2/validation.md).
