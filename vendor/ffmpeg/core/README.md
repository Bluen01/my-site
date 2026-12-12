# FFmpeg.wasm core

`ffmpeg-core.js` and the concatenated bytes of `ffmpeg-core.wasm.part-1`
and `ffmpeg-core.wasm.part-2` are the unmodified single-thread ESM build
from [@ffmpeg/core 0.12.10](https://www.npmjs.com/package/@ffmpeg/core/v/0.12.10).
The package declares GPL-2.0-or-later. See [COPYING.GPLv2](./COPYING.GPLv2).

The [upstream release](https://github.com/ffmpegwasm/ffmpeg.wasm/releases/tag/v12.15)
provides the corresponding source archive. Its
[build files](https://github.com/ffmpegwasm/ffmpeg.wasm/tree/v12.15)
reference the FFmpeg source and the linked libraries used to build the core.

Serve the JavaScript and both binary parts as static files from the same
origin as the tool. The worker reassembles the parts in memory before passing
the bytes to Emscripten. Each part is below the Cloudflare Pages 25 MiB asset limit.
The single-thread core requires no cross-origin isolation headers.
