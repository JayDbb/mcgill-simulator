# IBM Plex Sans (self-hosted web font)

- Package: `@fontsource/ibm-plex-sans`, version 5.3.0 (npm registry tarball `ibm-plex-sans-5.3.0.tgz`)
- Package integrity (sha512, npm registry, verified against the download): `CbE4CbbEEZJX860XyUiRpsksXIQR8Rp2XDva2VO53NJox9tVNtusrysd2x5YkUEY3ErQ66W1IiiQL8/wihhw5w==`
- Licence: SIL Open Font License 1.1, Copyright 2019 IBM Corp. Full text: `docs/provenance/ibm-plex-sans-OFL-1.1.txt`, also shipped as `public/fonts/OFL-IBM-Plex-Sans.txt`.
- Retrieved: 2026-12-01. The archive was unpacked as data only; nothing from it was executed.
- Why: the shell used to load this font from fonts.googleapis.com and fonts.gstatic.com on every visit, which sent visitors' IP addresses to a third party and broke offline use.
- Subset: `latin` only (U+0000-00FF covers English and French accents; U+0152-0153 covers oe/OE ligatures). `latin-ext` is not needed. Weights 400 and 600, the two the old stylesheet link requested; 500 and 700 map to the nearest face.

| File | Bytes | SHA-256 |
| --- | --- | --- |
| `public/fonts/ibm-plex-sans-latin-400-normal.woff2` | 22588 | `3b646991d30055a93a4ecc499713d4347953a74a947ecab435ab72070cbdab0e` |
| `public/fonts/ibm-plex-sans-latin-600-normal.woff2` | 24252 | `8960851d691c054ed38e259bdcf1a6190d157b4203ed5bb32c632a863fb8ec2f` |

Declared in `src/ui/fonts.css`. Total added: 46840 bytes of fonts plus the licence text.
