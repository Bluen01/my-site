const CORE_DIR = new URL("../vendor/ffmpeg/core/", self.location.href);
const CORE_VERSION = "0.12.10-1";
const WASM_SIZE = 32_232_419;
// Static hosts such as Cloudflare Pages cap individual assets at 25 MiB.
const WASM_PARTS = [
  { name: "ffmpeg-core.wasm.part-1", size: 16_777_216 },
  { name: "ffmpeg-core.wasm.part-2", size: 15_455_203 }
];
const INPUT = "/input/video";
const MAX_BYTES = 500_000_000;
const OUTPUT_CHUNK_BYTES = 4 * 1024 * 1024;
const MIB = 1024 * 1024;
const MEMORY_LIMIT_MESSAGE = "本次任务的内存开销较高，已停止处理。请尝试较低的输出分辨率或较短的视频。";
const MEMORY_ALLOCATION_ERROR = /out of memory|not enough memory|cannot allocate memory|allocation failed|failed to allocate|enlarge memory|array buffer allocation/i;
const QUALITY = {
  preserve: { h264: "16", vp8: "9", vp8Rate: 4, aac: 256, vorbis: "6" },
  high: { h264: "20", vp8: "15", vp8Rate: 2.7, aac: 160, vorbis: "5" },
  standard: { h264: "25", vp8: "23", vp8Rate: 1.8, aac: 128, vorbis: "4" },
  small: { h264: "31", vp8: "33", vp8Rate: 1, aac: 96, vorbis: "2" }
};
const FORMATS = {
  mp4: {
    label: "MP4", mime: "video/mp4",
    videoCopy: ["h264", "hevc", "mpeg4", "vp9", "av1"],
    audioCopy: ["aac", "mp3", "ac3", "eac3", "alac"]
  },
  webm: {
    label: "WebM", mime: "video/webm",
    videoCopy: ["vp8", "vp9", "av1"],
    audioCopy: ["opus", "vorbis"]
  },
  mov: {
    label: "MOV", mime: "video/quicktime",
    videoCopy: ["h264", "hevc", "mpeg4", "prores", "mjpeg", "dnxhd"],
    audioCopy: ["aac", "mp3", "alac", "pcm_s16le", "pcm_s16be", "pcm_s24le", "pcm_s24be"]
  }
};

class VideoError extends Error {}

function send(type, data) {
  self.postMessage({ type, ...data });
}

async function loadEngine() {
  send("stage", { stage: "core" });
  try {
    importScripts(assetURL("ffmpeg-core.js").href);
  } catch {
    throw new VideoError("无法加载压缩引擎脚本。请刷新后重试，或检查网站是否正确提供核心 JS 文件。");
  }
  if (typeof self.createFFmpegCore !== "function") {
    throw new VideoError("压缩引擎脚本格式不正确，请刷新页面后重试。");
  }

  send("stage", { stage: "wasm" });
  const wasmBinary = await loadWasmBinary();
  send("stage", { stage: "init" });
  try {
    return await self.createFFmpegCore({ wasmBinary });
  } catch (error) {
    if (MEMORY_ALLOCATION_ERROR.test(error?.message)) throw error;
    if (/content security policy|wasm-eval|unsafe-eval/i.test(error?.message)) {
      throw new VideoError("网站的安全策略阻止了 WebAssembly 初始化。");
    }
    throw new VideoError("压缩引擎已下载，但 WebAssembly 初始化失败。请刷新后重试，或换用较新的浏览器。");
  }
}

function assetURL(name) {
  const url = new URL(name, CORE_DIR);
  url.searchParams.set("v", CORE_VERSION);
  return url;
}

async function downloadWasm(name) {
  let response;
  try {
    response = await fetch(assetURL(name), { mode: "same-origin", cache: "force-cache" });
  } catch {
    throw new VideoError("无法连接网站下载压缩引擎文件，请检查网络连接后重试。");
  }
  if (!response.ok) {
    throw new VideoError("压缩引擎文件下载失败（HTTP " + response.status + "），请刷新后重试。");
  }
  if (response.headers.get("Content-Type")?.includes("text/html")) {
    throw new VideoError("网站返回了网页，压缩引擎文件可能尚未完成部署。请稍后刷新。");
  }
  try {
    return await response.arrayBuffer();
  } catch {
    throw new VideoError("压缩引擎文件下载中断，请检查网络连接后重试。");
  }
}

async function loadWasmBinary() {
  let binary;
  try {
    if (typeof DecompressionStream === "function") {
      const compressed = await downloadWasm("ffmpeg-core.wasm-gzip");
      send("stage", { stage: "unpack" });
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("gzip"));
      binary = new Uint8Array(await new Response(stream).arrayBuffer());
    } else {
      const parts = await Promise.all(WASM_PARTS.map(async ({ name, size }) => {
        const bytes = new Uint8Array(await downloadWasm(name));
        if (bytes.length !== size) throw new VideoError("压缩引擎文件下载不完整，请刷新后重试。");
        return bytes;
      }));
      binary = new Uint8Array(WASM_SIZE);
      binary.set(parts[0]);
      binary.set(parts[1], parts[0].length);
    }
  } catch (error) {
    if (error instanceof VideoError || MEMORY_ALLOCATION_ERROR.test(error?.message)) throw error;
    throw new VideoError("压缩引擎文件无法解包，请刷新后重试，或换用较新的浏览器。");
  }
  if (binary.length !== WASM_SIZE || new DataView(binary.buffer).getUint32(0) !== 0x0061736d) {
    throw new VideoError("压缩引擎文件不完整或格式不正确，请刷新后重试。");
  }
  return binary;
}

function inputFormat(format, filename) {
  const names = (format.format_name ?? "").split(",");
  if (names.includes("mov")) {
    const brand = format.tags?.major_brand?.trim().toLowerCase();
    if (brand === "qt") return "MOV";
    if (brand?.startsWith("3gp") || brand?.startsWith("3g2")) return brand.slice(0, 3).toUpperCase();
    if (brand) return "MP4";
    return /\.mov$/i.test(filename) ? "MOV" : "MP4 / MOV";
  }
  if (names.includes("matroska")) {
    if (/\.webm$/i.test(filename)) return "WebM";
    if (/\.mkv$/i.test(filename)) return "MKV";
    return "Matroska / WebM";
  }
  return format.format_long_name ?? (names[0]?.toUpperCase() || "未知");
}

function inspect(engine, path, filename) {
  // Reports must be written to MEMFS because WORKERFS mounts the source read-only.
  const reportPath = "/" + path.split("/").pop() + ".metadata.json";
  const message = path === INPUT
    ? "无法读取原始视频信息，请确认文件完整并尝试常见的视频格式。"
    : "已生成输出，但无法读取其视频信息，请尝试其他输出设置。";
  let data;
  try {
    const code = engine.ffprobe(
      "-v", "error", "-protocol_whitelist", "file",
      "-show_format", "-show_streams", "-of", "json", "-o", reportPath, path
    );
    // @ffmpeg/core 0.12.10 can leave ret at -1 even when ffprobe writes a valid report.
    if ((code !== 0 && code !== -1) || !engine.FS.analyzePath(reportPath).exists) {
      throw new VideoError(message);
    }
    try {
      data = JSON.parse(engine.FS.readFile(reportPath, { encoding: "utf8" }));
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      throw new VideoError(message);
    }
  } finally {
    engine.reset();
    if (engine.FS.analyzePath(reportPath).exists) engine.FS.unlink(reportPath);
  }
  if (!data?.format?.format_name || !Array.isArray(data.streams)) throw new VideoError(message);
  const { streams, format } = data;
  const video = streams.find((stream) => stream.codec_type === "video" && !stream.disposition?.attached_pic);
  if (!video?.width || !video.height) throw new VideoError("文件中没有可用的视频轨。");

  const audioTracks = streams.filter((stream) => stream.codec_type === "audio");
  const audio = audioTracks.find((stream) => stream.disposition?.default) ?? audioTracks[0];
  const rotation = Number(video.side_data_list?.find((item) => item.rotation !== undefined)?.rotation ?? video.tags?.rotate);
  const rotated = Math.abs(rotation % 180) === 90;
  const durations = [Number(video.duration), Number(format.duration)].filter(
    (value) => Number.isFinite(value) && value > 0
  );

  return {
    video, audio, format: inputFormat(format, filename),
    metadata: {
      width: rotated ? video.height : video.width,
      height: rotated ? video.width : video.height,
      duration: durations.length ? Math.max(...durations) : null
    }
  };
}

function videoFilter(resolution, evenDimensions, speed) {
  // FFmpeg applies rotation before this filter. Bound the frame to a landscape or portrait box.
  const filters = [];
  if (resolution) {
    const longSide = Math.round(resolution * 16 / 9);
    filters.push(
      "scale=w='min(iw,if(gte(iw,ih)," + longSide + "," + resolution + "))'" +
      ":h='min(ih,if(gte(iw,ih)," + resolution + "," + longSide + "))'" +
      ":force_original_aspect_ratio=decrease"
    );
  }

  // H.264 with 4:2:0 requires even dimensions. Padding preserves the picture without enlarging it.
  if (evenDimensions) filters.push("pad=ceil(iw/2)*2:ceil(ih/2)*2");
  if (speed !== 1) filters.push("settb=AVTB", "setpts=PTS/" + speed);
  return filters.join(",");
}

function webmBitrate(tracks, preset, resolution, speed) {
  const { width, height } = tracks.metadata;
  const [frames, seconds] = (tracks.video.avg_frame_rate ?? "").split("/").map(Number);
  const frameRate = frames / seconds;
  const scale = resolution ? Math.min(1, resolution / Math.min(width, height),
    Math.round(resolution * 16 / 9) / Math.max(width, height)) : 1;
  const frameRateFactor = Math.min(2, (Number.isFinite(frameRate) && frameRate > 0 ? frameRate : 30) * speed / 30);
  const bitrate = Math.round(width * height * scale ** 2 * frameRateFactor * preset.vp8Rate / 1000);
  return Math.max(100, Math.min(24_000, bitrate)) + "k";
}

function encodeVideo(format, preset, resolution, speed, tracks) {
  const webm = format === "webm";
  const filter = videoFilter(resolution, !webm, speed);
  // The vendored core can trap when encoding VP9. VP8 still produces WebM,
  // and compatible source VP9 can continue to be copied without encoding.
  const encoder = webm
    ? ["-c:v", "libvpx", "-crf", preset.vp8, "-b:v", webmBitrate(tracks, preset, resolution, speed),
      "-deadline", "good", "-cpu-used", "4", "-lag-in-frames", "12", "-pix_fmt", "yuv420p"]
    : ["-c:v", "libx264", "-preset", "veryfast", "-crf", preset.h264, "-pix_fmt", "yuv420p"];
  const timing = speed === 1 ? [] : ["-fps_mode:v", "vfr", "-enc_time_base:v", "1:90000"];
  return [...(filter ? ["-vf", filter] : []), ...encoder, ...timing, "-threads:v", "1"];
}

function encodeAudio(audio, format, preset, preserve, speed) {
  const timing = speed === 1 ? [] : ["-af", "atempo=" + speed];
  // The vendored core can trap when encoding Opus at 48 kHz.
  // Already-compatible Opus and Vorbis tracks can still be passed through.
  if (format === "webm") return [...timing, "-c:a", "libvorbis", "-q:a", preset.vorbis];
  const bitrate = preserve ? Math.max(preset.aac, Math.min(512, (audio.channels ?? 2) * 80)) : preset.aac;
  return [...timing, "-c:a", "aac", "-b:a", bitrate + "k"];
}

function processVideo(engine, tracks, settings, hasMemoryError) {
  const { video, audio, metadata } = tracks;
  const speed = [0.5, 0.75, 1, 1.25, 1.5, 2].includes(settings.speed) ? settings.speed : 1;
  const sourceFormat = tracks.format.toLowerCase();
  const extension = settings.format === "source"
    ? (Object.keys(FORMATS).includes(sourceFormat) ? sourceFormat : "mp4")
    : settings.format;
  const format = FORMATS[extension];
  const preserve = settings.quality === "preserve";
  const preset = QUALITY[settings.quality];
  const output = "/output." + extension;
  // Device memory is a coarse hint, not a reading of currently available RAM.
  const memory = self.navigator.deviceMemory;
  const budget = (!memory || memory >= 8 ? 1280 : memory >= 4 ? 768 : 512) * MIB;
  const initialHeap = engine.HEAPU8.byteLength;
  const outputLimit = Math.min(550 * MIB, Math.floor((budget - initialHeap) / 2));
  if (outputLimit < 16 * MIB) throw new VideoError(MEMORY_LIMIT_MESSAGE);
  let overBudget = false;
  let copyVideo = speed === 1 && preserve && format.videoCopy.includes(video.codec_name);
  let copyAudio = Boolean(speed === 1 && audio && format.audioCopy.includes(audio.codec_name));
  const outputArgs = extension === "webm" ? [] : ["-movflags", "+faststart"];

  function exceedsBudget() {
    const fs = engine.FS;
    const size = fs.analyzePath(output).exists ? fs.stat(output).size : 0;
    // Allow for the output in MEMFS and the Blob made from its contents.
    return engine.HEAPU8.byteLength + 2 * size > budget || size >= outputLimit - MIB;
  }

  function run() {
    send("stage", { stage: copyVideo && (!audio || copyAudio) ? "remux" : "encode" });
    const duration = metadata.duration / speed;
    let lastPercent = -1;
    engine.setProgress(({ time }) => {
      if (overBudget) return;
      if (exceedsBudget()) {
        overBudget = true;
        // The page terminates this worker immediately on failure.
        send("failure", { message: MEMORY_LIMIT_MESSAGE });
        return;
      }
      if (!(duration > 0) || !Number.isFinite(time) || time < 0) return;
      const percent = Math.min(99, Math.floor(time / 1_000_000 / duration * 100));
      if (percent <= lastPercent) return;
      lastPercent = percent;
      send("progress", { percent });
    });
    const videoArgs = copyVideo ? ["-c:v", "copy"] : encodeVideo(extension, preset, settings.resolution, speed, tracks);
    const audioArgs = !audio ? [] : [
      "-map", "0:" + audio.index,
      ...(copyAudio ? ["-c:a", "copy"] : encodeAudio(audio, extension, preset, preserve, speed))
    ];
    const code = engine.exec(
      "-protocol_whitelist", "file", "-filter_threads", "1", "-threads", "1", "-i", INPUT,
      "-map", "0:" + video.index, ...videoArgs, ...audioArgs,
      "-map_metadata", "-1", "-map_chapters", "-1", ...outputArgs, "-fs", String(outputLimit), "-f", extension, output
    );
    engine.reset();
    return code;
  }

  let code = run();
  if (overBudget || exceedsBudget()) throw new VideoError(MEMORY_LIMIT_MESSAGE);
  if (code !== 0 && !hasMemoryError() && (copyVideo || copyAudio)) {
    // Some streams need re-encoding despite a supported codec (for example, unusual codec tags).
    if (engine.FS.analyzePath(output).exists) engine.FS.unlink(output);
    copyVideo = false;
    copyAudio = false;
    code = run();
  }
  if (overBudget || exceedsBudget()) throw new VideoError(MEMORY_LIMIT_MESSAGE);
  if (code !== 0) throw new VideoError("视频处理失败。源视频编码、音轨或尺寸可能不受支持，设备也可能已达到内存限制。");

  send("stage", { stage: "finish" });
  engine.FS.unmount("/input");
  const { metadata: outputMetadata } = inspect(engine, output, output);
  const blob = outputBlob(engine.FS, output, format.mime);
  return {
    blob, extension, speed, sourceFormat: tracks.format, outputFormat: format.label,
    width: outputMetadata.width, height: outputMetadata.height,
    videoCopied: copyVideo, audioEncoded: Boolean(audio && !copyAudio)
  };
}

function outputBlob(fs, path, mime) {
  const size = fs.stat(path).size;
  if (!size) throw new VideoError("处理未生成可下载的视频。");

  // Take bounded snapshots of the output and send a Blob, avoiding a full-size
  // Uint8Array copy on top of MEMFS and another copy on the main thread.
  const buffer = new Uint8Array(Math.min(size, OUTPUT_CHUNK_BYTES));
  const parts = [];
  const stream = fs.open(path, "r");
  try {
    for (let position = 0; position < size;) {
      const count = fs.read(stream, buffer, 0, Math.min(buffer.length, size - position), position);
      if (!count) throw new VideoError("无法读取完整的输出视频。");
      parts.push(new Blob([buffer.subarray(0, count)]));
      position += count;
    }
  } finally {
    fs.close(stream);
    fs.unlink(path);
  }
  return new Blob(parts, { type: mime });
}

self.onmessage = async ({ data: { file, settings } }) => {
  let stage = "load";
  let memoryError = false;
  try {
    if (!file?.size || file.size > MAX_BYTES) {
      throw new VideoError("请选择一个非空且大小不超过 500 MB 的视频。");
    }
    const engine = await loadEngine();
    engine.setLogger(({ message }) => {
      if (MEMORY_ALLOCATION_ERROR.test(message)) {
        memoryError = true;
      }
    });

    stage = "read";
    send("stage", { stage });
    // WORKERFS reads slices of the original Blob without copying the complete input to MEMFS.
    engine.FS.mkdir("/input");
    engine.FS.mount(engine.FS.filesystems.WORKERFS, {
      blobs: [{ name: "video", data: file }]
    }, "/input");
    const tracks = inspect(engine, INPUT, file.name);
    send("metadata", tracks.metadata);
    if (!settings) {
      send("inspected");
      return;
    }

    stage = "encode";
    const result = processVideo(engine, tracks, settings, () => memoryError);
    send("result", result);
  } catch (error) {
    let message;
    if (memoryError || MEMORY_ALLOCATION_ERROR.test(error?.message)) {
      message = "浏览器可用内存不足。请关闭其他标签页，或换一个较小的视频再试。";
    } else if (error instanceof VideoError) {
      message = error.message;
    } else if (stage === "load") {
      message = "无法加载压缩引擎。请通过网站地址访问，刷新后重试，或换用较新的浏览器。";
    } else if (error?.name === "NotReadableError" || error?.name === "NotFoundError") {
      message = "无法读取本地文件，请重新选择视频。";
    } else if (stage === "read") {
      message = "无法读取视频，请重新选择一个完整的视频文件。";
    } else if (error instanceof WebAssembly.RuntimeError || /memory access out of bounds/i.test(error?.message)) {
      const format = settings?.format === "webm" ? "WebM " : "";
      message = format + "编码引擎意外中断（WASM 运行异常）。可尝试其他输出格式或压缩设置。";
    } else {
      message = "压缩遇到问题。请尝试较低的输出分辨率，或换一个较小的视频。";
    }
    send("failure", { message });
  }
};
