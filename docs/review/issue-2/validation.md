# Issue #2 validation — December 8, 2026

This is a partial implementation: official artwork retirement, offline migration,
and Menu → Licenses & Credits are implemented. Licensed photo sourcing/editing
remains blocked. The source page returned proxy HTTP 403; HTTPS access to
`commons.wikimedia.org` and `upload.wikimedia.org` is needed. No Star photo or
other fleet photograph is bundled; all 31 ships use the existing ship icon.
The PR stays draft until the photo requirements can be completed.

| Check | Result |
| --- | --- |
| `npm run build` | Passed |
| `npm run build -- --base=/sip-ahoy/` | Passed (GitHub Pages path) |
| `npm test` | 52 passed, 10 files |
| Targeted Playwright suite | 12 passed |
| `git diff --check` | Passed |

Browser coverage: sailing switching, persisted choice and deletion, 320/390/667/1280px
layouts, reduced motion, first-install offline assets, modal Escape/close and focus
return, license documents offline, and a real service-worker upgrade with retired
cache entries. The upgrade also verifies saved sailing preservation and retention
of unrelated cache entries. Production checks assert no `ships/` assets remain.
No approved-photo offline assertions are possible while the manifest is empty.

The configured Google Chrome executable was absent. Tests used installed Chromium
(`/usr/bin/chromium`) with the project's test settings and a temporary root config:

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
is retained. Builds retain existing dependency annotation and bundle-size warnings.
Screenshots use a 390×844 viewport in headless Chromium; physical iOS/Safari was not tested.

![Mobile Licenses & Credits](licenses-mobile.png)

![Mobile sailing picker with fallback ship icons](sailing-picker-mobile.png)
