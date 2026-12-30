# Third-party notices

This repository contains or uses the following third-party components. The
probe's own original code and content are licensed as described in `LICENSE`
(MIT) and `LICENSE-CONTENT` (CC BY 4.0).

## Cocos Engine 3.8.8 — MIT

The prebuilt `cocos-probe/build/web-mobile/cocos-js/` files include the Cocos
Engine runtime generated from Cocos Creator 3.8.8. The engine is distributed
under the MIT License; the full text and copyright notices are reproduced in
[LICENSE-COCOS-ENGINE.md](LICENSE-COCOS-ENGINE.md). Source and upstream license:

- <https://github.com/cocos/cocos-engine>
- <https://github.com/cocos/cocos-engine/blob/v3.8.8/LICENSE.md>

The Cocos Creator editor itself is a development tool and is **not** included
in this repository. The official installer used for build verification was
`CocosCreator-v3.8.8-win.zip` (SHA-256
`E365030AA4F24B515F499CF093CD86FDF38A0F763B5FBCACB20E96253E0FCC0B`).

## playwright-core 1.66.1 — Apache-2.0

Used only by `tools/e2e.mjs` in the development/acceptance environment to
drive an already-installed local Chrome. It is not part of the game runtime
and is not shipped in the static build.

- <https://github.com/microsoft/playwright>
- Apache License 2.0: <https://www.apache.org/licenses/LICENSE-2.0>

## Fonts

No font files are bundled. The Cocos `Label` nodes use the operating system's
default CJK font stack. The `playwright-core` and Cocos Engine dependencies
listed above are the only third-party software used by this probe.

## No third-party art, audio or data

All grid art, mirror glyphs, beams, UI, favicon, level data and test data were
authored for this probe. No third-party images, audio files, fonts, production
data, credentials, personal information or restricted content are included.
