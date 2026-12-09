# Issue #2 validation — December 8, 2026

Eleven edited Commons photographs are bundled from the supplied source archives.
Twenty ships retain the icon: sixteen were not in the upload; Utopia and Radiance
have obstructed ship details; Explorer's edited lettering failed review; Odyssey's
artificial-looking edit was rejected by the user and removed from the manifest,
assets, notices and output. It needs a clearer source.

Destinations vary across Alaska, the Caribbean, Bermuda, Mexico's Pacific coast
and the Mediterranean. Coastal candidates were revised to keep land distant and
show deep navigable water around the ships. Backgrounds are illustrative, not
original photo locations or current-itinerary claims. Individual photo licenses
and AI-assisted modification disclosures appear in the menu credits and notices.

| Check | Result |
| --- | --- |
| `npm run build` | Passed |
| `npm run build -- --base=/sip-ahoy/` | Passed (GitHub Pages path) |
| `npm test` | 53 passed, 11 files |
| Targeted Playwright suite | 13 passed |
| `git diff --check` | Passed |

Browser coverage: sailing switching and deletion, persisted choice,
320/390/667/1280px layouts, reduced motion, all eleven photos offline on first
install and after reload, missing and failed-image fallbacks, full wide framing,
each photo's creator/source/license/edit credits, Escape/close and focus return,
license documents offline, and a real service-worker upgrade seeded with retired
promotional cache entries. The upgrade preserves saved sailing data and unrelated
cache entries. Production checks assert no retired `ships/` assets remain.

The configured Google Chrome executable was absent. Tests used installed Chromium
(`/usr/bin/chromium`) with the project's settings and this temporary root config:

```ts
import config from "./playwright.config";
export default {
  ...config,
  use: {
    ...config.use,
    channel: undefined,
    launchOptions: { executablePath: "/usr/bin/chromium" },
  },
};
```

Command (while serving the root production build on port 4173):

```sh
npm run test:browser -- --config playwright.runtime.config.ts tests/browser/sailing-picker.spec.ts tests/browser/mobile.spec.ts tests/browser/offline-first-visit.spec.ts tests/browser/licenses.spec.ts
```

The temporary config was removed after validation. [Final browser output](browser-results.txt)
and [unit output](unit-results.txt) are retained. Builds retain existing dependency
annotation and bundle-size warnings. Screenshots use a 390×844 headless Chromium
viewport; physical iOS/Safari was not tested.

The supplied source hashes were verified before editing. Source/derivative views
were compared for identity, silhouette, decks, lifeboats, markings and names.
This is visual review, not a guarantee of pixel-identical vessel preservation.
Original archives, unapproved candidate images and source originals remain outside
the production build/precache. [Provenance and deferred sources](../../fleet-photo-sources.json).

![Star — mobile sailing setup](star-mobile.png)

![Quantum — mobile sailing setup in Alaska](quantum-mobile.png)

![Navigator — mobile sailing setup](navigator-mobile.png)

![Mobile Licenses & Credits](licenses-mobile.png)

![Mobile sailing picker](sailing-picker-mobile.png)

![Fleet destination edits and individual credits](fleet-destinations.png)
