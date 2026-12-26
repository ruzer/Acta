# Third-party notices

Inventario reproducible de dependencias npm declaradas en `package-lock.json`. Regenerar con `node scripts/dependency-license-inventory.mjs` desde la raíz. Acta conserva AGPL-3.0-only; este inventario no autoriza a relicenciar terceros ni sustituye sus textos y avisos originales.

| Paquete | Versión | Licencia declarada |
| --- | --- | --- |
| @aws-sdk/client-s3 | 3.1189.0 | Apache-2.0 |
| @axe-core/playwright | 4.14.0 | MPL-2.0 |
| @eslint/js | 10.0.1 | MIT |
| @nestjs/common | 12.7.4 | MIT |
| @nestjs/core | 12.7.4 | MIT |
| @nestjs/platform-express | 12.7.4 | MIT |
| @playwright/test | 1.66.0 | Apache-2.0 |
| @prisma/adapter-pg | 7.10.1 | Apache-2.0 |
| @prisma/client | 7.10.1 | Apache-2.0 |
| @tanstack/react-query | 5.107.1 | MIT |
| @testing-library/jest-dom | 8.0.0 | MIT |
| @testing-library/react | 16.3.3 | MIT |
| @testing-library/user-event | 14.6.15 | MIT |
| @types/cookie-parser | 1.4.10 | MIT |
| @types/express | 5.0.6 | MIT |
| @types/node | 26.6.12 | MIT |
| @types/pg | 8.23.1 | MIT |
| @types/react-dom | 19.3.0 | MIT |
| @types/react | 19.3.4 | MIT |
| @types/yauzl | 3.4.0 | MIT |
| @vitejs/plugin-react | 6.3.1 | MIT |
| argon2 | 0.45.2 | MIT |
| cookie-parser | 1.4.7 | MIT |
| dotenv | 18.0.10 | BSD-2-Clause |
| eslint-plugin-react-hooks | 7.1.1 | MIT |
| eslint-plugin-react-refresh | 0.5.8 | MIT |
| eslint | 10.14.0 | MIT |
| fast-xml-parser | 5.12.1 | MIT |
| globals | 17.15.1 | MIT |
| helmet | 9.0.0 | MIT |
| jsdom | 31.3.0 | MIT |
| pdf-lib | 1.17.1 | MIT |
| pg | 8.23.1 | MIT |
| prettier | 3.10.3 | MIT |
| prisma | 7.10.1 | Apache-2.0 |
| react-dom | 19.3.1 | MIT |
| react-hook-form | 7.91.0 | MIT |
| react-router-dom | 7.18.5 | MIT |
| react | 19.3.1 | MIT |
| reflect-metadata | 0.2.2 | Apache-2.0 |
| rxjs | 7.8.2 | Apache-2.0 |
| sharp | 0.35.6 | Apache-2.0 |
| typescript-eslint | 8.74.0 | MIT |
| typescript | 6.0.3 | Apache-2.0 |
| vite | 8.3.7 | MIT |
| vitest | 5.1.0 | MIT |
| yauzl | 3.4.0 | MIT |
| zod | 4.6.7 | MIT |

## Fonts

IBM Plex Serif (400 normal, 400 italic, 700 normal) is distributed unchanged under SIL OFL 1.1, alongside `app/frontend/public/fonts/ibm-plex-serif-OFL.txt`. Copyright © 2017 IBM Corp., reserved font name “Plex”. The CSS alias “Acta Plex Serif” does not alter the font files or internal names. Used only for documentary content; all runtime requests are local. The accompanying license text is complete; only line endings/trailing whitespace were normalized for this repository.

Source: [official IBM Plex Serif 2.0.0 release](https://github.com/IBM/plex/releases/tag/%40ibm%2Fplex-serif%402.0.0). The official ZIP SHA-256 was verified against GitHub's release-asset digest: `c006b095c47b919c6c8d78319e9e628745033f5db94507c1c9dfe4b35dd51f1e`. The npm distribution's SHA-512 integrity was also verified; it provides web fonts, whereas the TTF files below come from the official release ZIP. Total added TTF size: 665,660 bytes (license: 4,362 bytes).

| File                         | SHA-256                                                            |
| ---------------------------- | ------------------------------------------------------------------ |
| `ibm-plex-serif-regular.ttf` | `6c490ccd38e856c674e0d163f3f40742a75058b7b935998dbfbc1745ba54e474` |
| `ibm-plex-serif-italic.ttf`  | `d28aa63cf618439712d6b459c5649af1d6d789cb911994f2357f1ce44128f163` |
| `ibm-plex-serif-bold.ttf`    | `5fa66833dc80adb6252c793adb555716ec10833d2b1e5b0235b68c72cd69adf0` |

Manrope and IBM Plex Sans are distributed locally under SIL OFL 1.1. The full license/copyright notices are in `app/frontend/public/fonts/manrope-OFL.txt` and `ibm-plex-sans-OFL.txt`. Keep them with the files; do not sell fonts alone or assume modified reserved names are permitted. Font files were sourced from the official Google Fonts distribution. No external font requests at runtime. Sources: https://github.com/google/fonts/tree/main/ofl/manrope and https://github.com/google/fonts/tree/main/ofl/ibmplexsans.

## Distribution review

The project license is [AGPL-3.0-only](../LICENSE). Inventories classify third-party terms; they are not blanket legal clearance.

- **Source repository**: third-party vendored files are the eleven font files with their three OFL notices and upstream VersityGW license/NOTICE. npm/Go/native binaries are installed or fetched during build, not committed here. A future image distribution has additional obligations; a source URL alone is not a completed corresponding-source offer.
- **npm**: [586 entradas del lockfile](DEPENDENCY-LICENSES.csv): 565 `ATTRIBUTION REQUIRED`, 17 `REVIEW REQUIRED`, 4 `COMPATIBLE`. Incluye paquetes opcionales de otras plataformas. Versión, licencia declarada, origen e integridad proceden del lockfile; no se afirma haber inspeccionado cada licencia instalada. Las clasificaciones conservan los criterios de la tabla inferior; una licencia desconocida queda como `REVIEW REQUIRED`. No constituye una autorización legal de redistribución.
- **Frontend bundle**: the build collects verbatim license/NOTICE texts for its installed production dependency closure into `third-party-notices.txt`. Fonts retain their own adjacent OFL notices. No application copyright/license is generated. The collector fails if a production package has no license text.
- **Storage**: [90 Go package license entries](STORAGE-DEPENDENCY-LICENSES.csv), regenerated with go-licenses v2.0.1 against official v1.11.0 source (`e42ae7ab8107201e64e52ee024824e8cab3683b3`) on 2026-11-10. The Linux ARM64 binary records 77 dependency modules. License classifications: 32 MIT, 29 Apache-2.0, 18 BSD-3-Clause, 5 BSD-2-Clause, 5 MPL-2.0, 1 ISC; no unknown license reported. Preserve all applicable notices and MPL file source. The scanner warns about assembly it cannot analyze. LICENSE and NOTICE match upstream byte-for-byte. For Acta 0.12.1 the security patch changes only go.mod and go.sum. The inventory links for x/net, x/crypto, x/sync, x/sys and x/text were updated on 2026-12-14 after comparing the old and new BSD-3-Clause license texts. Compilation uses Go 1.27.5, `CGO_ENABLED=0` and `-buildvcs=false`, with explicit release metadata. This inventory is not a claim of bit-for-bit reproducibility or a complete corresponding-source distribution; see [build modifications](../docker/versity/UPSTREAM-MODIFICATIONS).
- **Container OS**: 91 Debian packages inventoried in the tested backend. Their `/usr/share/doc/*/copyright` files remain in the image; they are independent distribution components, not automatically relicensed as AGPL. A published multi-platform image requires an exact per-platform SBOM/source/notice bundle. This task does not publish images.

### License-specific decisions

| Component/terms                            | Classification       | Required treatment                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------ | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| MIT / ISC / BSD variants                   | ATTRIBUTION REQUIRED | Preserve complete notices/disclaimers; BSD-3 endorsement restriction remains                                                                                                                                                                                                                                                                           |
| Apache-2.0                                 | ATTRIBUTION REQUIRED | License, NOTICE where present, changed-file notices and patent conditions; not just a SPDX string                                                                                                                                                                                                                                                      |
| MPL-2.0 (axe/lightningcss/Go dependencies) | ATTRIBUTION REQUIRED | Keep covered source files and modifications available under MPL; evaluate any incompatible-with-secondary-license notice before combining                                                                                                                                                                                                              |
| CC-BY-4.0 caniuse-lite                     | ATTRIBUTION REQUIRED | Dataset attribution, license link, change indication; tooling use does not imply it is in the frontend bundle                                                                                                                                                                                                                                          |
| CC0 / Unlicense / 0BSD / MIT-0             | COMPATIBLE           | Preserve upstream terms; classification does not grant rights to this application's own code                                                                                                                                                                                                                                                           |
| BlueOak-1.0.0                              | ATTRIBUTION REQUIRED | Retain license with permission/disclaimer; do not infer a different grant from package name                                                                                                                                                                                                                                                            |
| `elkjs` 0.11.1 EPL-2.0                     | REVIEW REQUIRED      | Actual source header says EPL-2.0. The generic Exhibit A text is not a contributor's secondary-license election. No separate election was found. Used through Prisma Studio tooling, not imported by app code; runtime image still contains that tooling. Do not treat this as AGPL-relicensable code or declare container separation alone sufficient |
| sharp/libvips native packages              | REVIEW REQUIRED      | [29-component Linux ARM64 inventory](NATIVE-DEPENDENCY-LICENSES.csv), including native LGPL, cairo MPL-1.1, FreeType/fontconfig terms, AOM patent grant and IJG/zlib/BSD mozjpeg terms. Native bundle is not merely Apache-2.0 sharp. Exact source/patch/build mapping and replacement/relinking method must accompany any binary redistribution       |

The upstream libvips package README and `versions.json` were read from the **built Linux ARM64 image**, not inferred from host macOS. Upstream [packaging notices](https://github.com/lovell/sharp-libvips/blob/main/THIRD-PARTY-NOTICES.md) describe individual terms. Cairo's stated MPL-1.1 cannot be assumed equivalent to MPL-2.0; if an alternate LGPL grant is selected, confirm it for the exact delivered source. These are concrete release-packaging/legal checks, not runtime failures. No license text was replaced or suppressed.

### Fonts and application assets

Manrope (500/600/700/800) and IBM Plex Sans (400/500/600/700) retain their SIL OFL-1.1 texts next to the unmodified TTF files. Respect reserved names on modifications. The font licenses do not license the application. Runtime font requests are local.

Ownership of Acta application code and its own assets was confirmed by Cristóbal Ruz Escobar on 2026-10-01. Application SVG and fictional product screenshots are covered by [AGPL-3.0-only](../LICENSE); third-party assets retain their original terms. Design ideas do not grant permission to copy third-party code/assets. The snapshot includes eight product screenshots, not prototype source files or third-party product logos.

Before distributing images, complete exact source/notice and replacement/relinking obligations for their Go/native/OS components. The source inventories alone do not complete that package. Only the source snapshot is under review; no images have been published.
