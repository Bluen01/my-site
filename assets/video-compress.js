const byId = (id) => document.getElementById(id);
const input = byId("file-input");
const dropZone = byId("drop-zone");
const settings = byId("settings");
const quality = byId("quality");
const resolution = byId("resolution");
const start = byId("start");
const cancel = byId("cancel");
const remove = byId("remove");
const sourceVideo = byId("source-video");
const sourceNote = byId("source-note");
const outputVideo = byId("output-video");
const outputNote = byId("output-note");
const download = byId("download");
const progress = byId("progress");
const percent = byId("percent");
const status = byId("status");
const error = byId("error");

const MAX_BYTES = 250_000_000;
const EXTENSIONS = /\.(mp4|m4v|mov|webm|mkv|avi|mpeg|mpg|wmv|flv|mts|m2ts|3gp|ogv)$/i;
const QUALITY_HINTS = {
  high: "尽可能保留原始画质，适度压缩。",
  standard: "在文件大小和画质之间取得平衡。",
  small: "尽可能减小文件体积，允许一定程度的画质损失。"
};
const STAGES = {
  load: "正在加载本地压缩引擎…",
  read: "正在读取视频和音轨信息…",
  encode: "正在压缩视频…",
  finish: "正在生成可下载的 MP4…"
};
const supported = typeof Worker === "function" && typeof WebAssembly === "object"
  && location.protocol !== "file:";

let file = null;
let sourceURL = null;
let outputURL = null;
let metadata = {};
let worker = null;
let loadTimer;

function formatBytes(bytes) {
  if (bytes < 1_000) return bytes + " B";
  if (bytes < 1_000_000) return (bytes / 1_000).toFixed(1) + " KB";
  return (bytes / 1_000_000).toFixed(2) + " MB";
}

function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "时长未知";
  const total = Math.max(1, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  return minutes + ":" + String(total % 60).padStart(2, "0");
}

function showMetadata(next) {
  for (const [key, value] of Object.entries(next)) {
    if (Number.isFinite(value) && value > 0) metadata[key] = value;
  }
  const dimensions = metadata.width && metadata.height
    ? metadata.width + " × " + metadata.height
    : "分辨率未知";
  byId("metadata").textContent = [formatBytes(file.size), dimensions, formatDuration(metadata.duration)].join(" · ");
}

function syncControls() {
  const busy = worker !== null;
  input.disabled = !supported || busy;
  settings.disabled = !supported || !file || busy;
  start.disabled = settings.disabled;
  remove.disabled = busy;
  cancel.hidden = !busy;
}

function unloadVideo(video) {
  video.pause();
  video.removeAttribute("src");
  video.load();
}

function clearResult() {
  byId("result").hidden = true;
  download.removeAttribute("href");
  if (!outputURL) return;
  unloadVideo(outputVideo);
  URL.revokeObjectURL(outputURL);
  outputURL = null;
}

function clearFile() {
  file = null;
  metadata = {};
  input.value = "";
  error.textContent = "";
  status.textContent = "";
  byId("file-details").hidden = true;
  sourceVideo.hidden = true;
  sourceNote.hidden = false;
  sourceNote.textContent = "选择视频后可在这里预览";
  if (sourceURL) {
    unloadVideo(sourceVideo);
    URL.revokeObjectURL(sourceURL);
    sourceURL = null;
  }
  clearResult();
  syncControls();
}

function selectFile(selected) {
  if (!supported || worker || !selected) return;
  input.value = "";
  if (!selected.size || (!selected.type.startsWith("video/") && !EXTENSIONS.test(selected.name))) {
    error.textContent = "请选择一个有效的视频文件，例如 MP4、MOV 或 WebM。";
    return;
  }
  if (selected.size > MAX_BYTES) {
    error.textContent = "该文件超过 250 MB。请选择较小的视频，以减少浏览器内存压力。";
    return;
  }

  clearFile();
  file = selected;
  byId("file-name").textContent = file.name;
  byId("file-details").hidden = false;
  byId("metadata").textContent = formatBytes(file.size) + " · 正在读取视频信息…";
  sourceNote.textContent = "正在读取视频预览…";
  sourceURL = URL.createObjectURL(file);
  sourceVideo.src = sourceURL;
  syncControls();
}

function stopWorker() {
  window.clearTimeout(loadTimer);
  worker?.terminate();
  worker = null;
  byId("processing").hidden = true;
  syncControls();
}

function showResult(bytes) {
  const blob = new Blob([bytes], { type: "video/mp4" });
  const change = file.size - blob.size;
  const ratio = Math.abs(change / file.size * 100);
  const ratioText = ratio < 0.1 && change !== 0 ? "小于 0.1%" : ratio.toFixed(1) + "%";
  const direction = change > 0 ? "减少" : "增加";
  byId("before").textContent = formatBytes(file.size);
  byId("after").textContent = formatBytes(blob.size);
  byId("difference").textContent = change === 0 ? "无变化" : direction + " " + formatBytes(Math.abs(change));
  byId("ratio").textContent = change === 0 ? "0%" : direction + " " + ratioText;
  const resultNote = byId("result-note");
  resultNote.hidden = change >= 0;
  resultNote.textContent = change < 0 ? "压缩后的视频比原文件更大。可尝试高压缩或选择较低的输出分辨率。" : "";

  outputURL = URL.createObjectURL(blob);
  outputVideo.hidden = false;
  outputNote.hidden = true;
  outputVideo.src = outputURL;
  download.href = outputURL;
  download.download = (file.name.replace(/\.[^.]+$/, "") || "视频") + "-压缩.mp4";
  byId("result").hidden = false;
}

function fail(message) {
  stopWorker();
  status.textContent = "";
  error.textContent = message;
}

function runJob(compressionSettings) {
  if (worker || !file) return;
  error.textContent = "";
  status.textContent = STAGES.load;
  progress.removeAttribute("value");
  percent.textContent = "";
  byId("processing").hidden = false;

  try {
    const job = new Worker(new URL("./video-compress-worker.js", import.meta.url), { type: "module" });
    worker = job;
    syncControls();
    loadTimer = window.setTimeout(() => {
      if (worker === job) fail("压缩引擎加载超时。请检查网络连接后重试。");
    }, 90_000);

    job.onerror = (event) => {
      event.preventDefault();
      if (worker === job) fail("视频处理意外中断。请尝试较小的视频，或换用较新的浏览器。");
    };
    job.onmessageerror = () => {
      if (worker === job) fail("浏览器无法读取处理结果，请重试或换用较小的视频。");
    };
    job.onmessage = ({ data }) => {
      if (worker !== job) return;
      switch (data.type) {
        case "stage":
          window.clearTimeout(loadTimer);
          status.textContent = STAGES[data.stage];
          if (data.stage === "finish") {
            progress.removeAttribute("value");
            percent.textContent = "";
          }
          break;
        case "metadata":
          showMetadata(data);
          break;
        case "progress":
          progress.value = data.percent;
          percent.textContent = data.percent + "%";
          break;
        case "inspected":
          stopWorker();
          status.textContent = "视频信息已读取，可以开始压缩。";
          break;
        case "result":
          stopWorker();
          try {
            showResult(data.bytes);
            status.textContent = "压缩完成，可以预览并下载 MP4。";
          } catch {
            clearResult();
            fail("浏览器无法生成下载文件，请尝试较小的视频。");
          }
          break;
        case "failure":
          fail(data.message);
          break;
      }
    };
    job.postMessage({ file, settings: compressionSettings });
  } catch {
    fail("此浏览器无法启动本地视频处理，请换用较新的浏览器。");
  }
}

quality.addEventListener("change", () => {
  byId("quality-hint").textContent = QUALITY_HINTS[quality.value];
});
input.addEventListener("change", () => selectFile(input.files[0]));
remove.addEventListener("click", () => {
  clearFile();
  input.focus();
});
sourceVideo.addEventListener("loadedmetadata", () => {
  if (!file) return;
  showMetadata({
    width: sourceVideo.videoWidth,
    height: sourceVideo.videoHeight,
    duration: sourceVideo.duration
  });
  sourceVideo.hidden = false;
  sourceNote.hidden = true;
});
sourceVideo.addEventListener("error", () => {
  if (!file) return;
  sourceVideo.hidden = true;
  sourceNote.hidden = false;
  sourceNote.textContent = "当前浏览器无法预览原视频。可尝试压缩后预览 MP4。";
  showMetadata({});
  if (!metadata.width) runJob(null);
});
outputVideo.addEventListener("error", () => {
  if (!outputURL) return;
  outputVideo.hidden = true;
  outputNote.hidden = false;
});

dropZone.addEventListener("dragover", (event) => {
  if (!event.dataTransfer.types.includes("Files")) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = input.disabled ? "none" : "copy";
  dropZone.classList.toggle("is-dragover", !input.disabled);
});
dropZone.addEventListener("dragleave", (event) => {
  if (!dropZone.contains(event.relatedTarget)) dropZone.classList.remove("is-dragover");
});
dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropZone.classList.remove("is-dragover");
  if (input.disabled) return;
  if (event.dataTransfer.files.length > 1) {
    error.textContent = "请一次拖入一个视频文件。";
    return;
  }
  selectFile(event.dataTransfer.files[0]);
});

start.addEventListener("click", () => {
  if (start.disabled) return;
  sourceVideo.pause();
  clearResult();
  runJob({ quality: quality.value, resolution: Number(resolution.value) });
});
cancel.addEventListener("click", () => {
  stopWorker();
  status.textContent = "已取消处理。";
  start.focus();
});
window.addEventListener("pagehide", (event) => {
  if (worker) {
    stopWorker();
    status.textContent = "已取消处理。";
  }
  if (!event.persisted) clearFile();
});

syncControls();
if (!supported) {
  error.textContent = location.protocol === "file:"
    ? "请通过网站地址打开此页面，以加载本地压缩引擎。"
    : "此浏览器不支持本地视频压缩，请换用较新的浏览器。";
}
