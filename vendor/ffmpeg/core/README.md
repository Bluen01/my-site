# FFmpeg.wasm core

`ffmpeg-core.js` and the concatenated bytes of `ffmpeg-core.wasm.part-1`
and `ffmpeg-core.wasm.part-2` are the unmodified single-thread UMD build
from [@ffmpeg/core 0.12.10](https://www.npmjs.com/package/@ffmpeg/core/v/0.12.10).
The package declares GPL-2.0-or-later. See [COPYING.GPLv2](./COPYING.GPLv2).

The [upstream release](https://github.com/ffmpegwasm/ffmpeg.wasm/releases/tag/v12.15)
provides the corresponding source archive. Its
[build files](https://github.com/ffmpegwasm/ffmpeg.wasm/tree/v12.15)
reference the FFmpeg source and the linked libraries used to build the core.

Serve the JavaScript and binary assets from the same origin as the tool. The
classic worker loads the UMD script with `importScripts()` and gives Emscripten
the WASM bytes via `wasmBinary`. The preferred download, `ffmpeg-core.wasm-gzip`,
is a gzip-compressed copy of the same WASM. The two raw parts are used in browsers
without `DecompressionStream`. All binary assets fit the Cloudflare Pages 25 MiB
asset limit. Update `CORE_VERSION` in the worker when replacing any core asset
so browsers fetch the new version. No cross-origin isolation headers are required.
