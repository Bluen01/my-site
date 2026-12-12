const CORE_URL = new URL("../vendor/ffmpeg/core/ffmpeg-core.js", import.meta.url);
// Static hosts such as Cloudflare Pages cap individual assets at 25 MiB.
const WASM_PARTS = [
  { name: "ffmpeg-core.wasm.part-1", size: 16_777_216 },
  { name: "ffmpeg-core.wasm.part-2", size: 15_455_203 }
];
const INPUT = "/input/video";
const OUTPUT = "/output.mp4";
const PROBE_OUTPUT = "/metadata.json";
const QUALITY = {
  high: { crf: "20", audio: "160" },
  standard: { crf: "25", audio: "128" },
  small: { crf: "31", audio: "96" }
};

class VideoError extends Error {}

function send(type, data) {
  self.postMessage({ type, ...data });
}

async function loadEngine() {
  const [{ default: createCore }, wasmBinary] = await Promise.all([
    import(CORE_URL.href),
    loadWasmBinary()
  ]);
  return createCore({ wasmBinary });
}

async function loadWasmBinary() {
  const parts = await Promise.all(WASM_PARTS.map(async ({ name, size }) => {
    const response = await fetch(new URL(name, CORE_URL));
    if (!response.ok) throw new Error("FFmpeg asset could not be downloaded");
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length !== size) throw new Error("Unexpected FFmpeg asset length");
    return bytes;
  }));
  const binary = new Uint8Array(parts[0].length + parts[1].length);
  binary.set(parts[0]);
  binary.set(parts[1], parts[0].length);
  return binary;
}

function inspect(engine) {
  const code = engine.ffprobe(
    "-v", "error", "-protocol_whitelist", "file",
    "-show_format", "-show_streams", "-of", "json", "-o", PROBE_OUTPUT, INPUT
  );
  engine.reset();
  if (code !== 0) throw new VideoError("无法读取视频信息，请确认文件完整并尝试常见的视频格式。");

  const { streams = [], format = {} } = JSON.parse(engine.FS.readFile(PROBE_OUTPUT, { encoding: "utf8" }));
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
    video, audio,
    metadata: {
      width: rotated ? video.height : video.width,
      height: rotated ? video.width : video.height,
      duration: durations.length ? Math.max(...durations) : null
    }
  };
}

function videoFilter(resolution) {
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
  filters.push("pad=ceil(iw/2)*2:ceil(ih/2)*2");
  return filters.join(",");
}

function compress(engine, tracks, { quality, resolution }) {
  const preset = QUALITY[quality];
  const { video, audio, metadata } = tracks;
  const audioArgs = audio
    ? ["-map", "0:" + audio.index, ...(audio.codec_name === "aac"
      ? ["-c:a", "copy"]
      : ["-c:a", "aac", "-b:a", preset.audio + "k"])]
    : [];

  let lastPercent = 0;
  engine.setProgress(({ time }) => {
    if (!metadata.duration || !Number.isFinite(time)) return;
    const percent = Math.min(99, Math.floor(time / 1_000_000 / metadata.duration * 100));
    if (percent <= lastPercent) return;
    lastPercent = percent;
    send("progress", { percent });
  });
  send("stage", { stage: "encode" });
  const code = engine.exec(
    "-protocol_whitelist", "file", "-threads", "1", "-i", INPUT,
    "-map", "0:" + video.index, ...audioArgs,
    "-vf", videoFilter(resolution), "-c:v", "libx264", "-preset", "veryfast",
    "-crf", preset.crf, "-pix_fmt", "yuv420p", "-threads:v", "1", "-filter_threads", "1",
    "-map_metadata", "-1", "-map_chapters", "-1", "-movflags", "+faststart", OUTPUT
  );
  if (code !== 0) throw new VideoError("压缩失败。视频编码可能不受支持，或设备可用内存不足。");

  send("stage", { stage: "finish" });
  const bytes = engine.FS.readFile(OUTPUT);
  if (!bytes.length) throw new VideoError("压缩未生成可下载的视频。");
  return bytes;
}

self.onmessage = async ({ data: { file, settings } }) => {
  let stage = "load";
  let memoryError = false;
  try {
    const engine = await loadEngine();
    engine.setLogger(({ message }) => {
      if (/out of memory|cannot allocate memory|memory access out of bounds/i.test(message)) {
        memoryError = true;
      }
    });

    stage = "read";
    send("stage", { stage });
    engine.FS.mkdir("/input");
    engine.FS.mount(engine.FS.filesystems.WORKERFS, {
      blobs: [{ name: "video", data: file }]
    }, "/input");
    const tracks = inspect(engine);
    send("metadata", tracks.metadata);
    if (!settings) {
      send("inspected");
      return;
    }

    stage = "encode";
    const bytes = compress(engine, tracks, settings);
    self.postMessage({ type: "result", bytes }, [bytes.buffer]);
  } catch (error) {
    let message;
    if (memoryError || /out of memory|allocation|memory access|array buffer/i.test(error?.message)) {
      message = "浏览器可用内存不足。请关闭其他标签页，或换一个较小的视频再试。";
    } else if (error instanceof VideoError) {
      message = error.message;
    } else if (stage === "load") {
      message = "无法加载压缩引擎。请通过网站地址访问，刷新后重试，或换用较新的浏览器。";
    } else if (error?.name === "NotReadableError" || error?.name === "NotFoundError") {
      message = "无法读取本地文件，请重新选择视频。";
    } else if (stage === "read") {
      message = "无法读取视频，请重新选择一个完整的视频文件。";
    } else {
      message = "压缩遇到问题。请尝试较低的输出分辨率，或换一个较小的视频。";
    }
    send("failure", { message });
  }
};
