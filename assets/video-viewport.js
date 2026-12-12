const MIN_ZOOM = 1;
const MAX_ZOOM = 5;
const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

export function installVideoViewport(frame, videos, resetButton) {
  let zoom = MIN_ZOOM;
  let x = 0;
  let y = 0;
  let drag = null;

  function visibleVideo() {
    return videos.find((video) => !video.hidden && video.videoWidth && video.videoHeight);
  }

  function refresh() {
    const video = visibleVideo();
    const width = frame.clientWidth;
    const height = frame.clientHeight;
    const fit = video ? Math.min(width / video.videoWidth, height / video.videoHeight) : 0;
    const limitX = video ? Math.max(0, (video.videoWidth * fit * zoom - width) / 2) : 0;
    const limitY = video ? Math.max(0, (video.videoHeight * fit * zoom - height) / 2) : 0;
    x = clamp(x, -limitX, limitX);
    y = clamp(y, -limitY, limitY);
    frame.style.setProperty("--video-zoom", zoom);
    frame.style.setProperty("--video-pan-x", x + "px");
    frame.style.setProperty("--video-pan-y", y + "px");
    resetButton.textContent = Number(zoom.toFixed(1)) + "× · 复位";
    const busy = frame.classList.contains("is-processing");
    resetButton.disabled = busy || zoom === MIN_ZOOM;
    if (busy) stopDrag();
  }

  function stopDrag() {
    if (!drag) return;
    const pointer = drag.id;
    drag = null;
    frame.classList.remove("is-panning");
    if (frame.hasPointerCapture(pointer)) frame.releasePointerCapture(pointer);
  }

  function reset() {
    stopDrag();
    zoom = MIN_ZOOM;
    x = 0;
    y = 0;
    refresh();
  }

  frame.addEventListener("wheel", (event) => {
    if (frame.classList.contains("is-processing") || !visibleVideo() || event.ctrlKey || event.metaKey || !event.deltaY) return;
    const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? frame.clientHeight : 1;
    const step = clamp(event.deltaY * units, -160, 160);
    const nextZoom = clamp(zoom * Math.exp(-step * 0.003), MIN_ZOOM, MAX_ZOOM);
    if (zoom === MIN_ZOOM && nextZoom === MIN_ZOOM) return;
    event.preventDefault();
    if (nextZoom === zoom) return;

    const bounds = frame.getBoundingClientRect();
    const anchorX = event.clientX - bounds.left - bounds.width / 2;
    const anchorY = event.clientY - bounds.top - bounds.height / 2;
    const scale = nextZoom / zoom;
    x = anchorX - (anchorX - x) * scale;
    y = anchorY - (anchorY - y) * scale;
    zoom = nextZoom;
    refresh();
  }, { passive: false });

  frame.addEventListener("pointerdown", (event) => {
    if (event.button !== 1 || frame.classList.contains("is-processing") || !visibleVideo()) return;
    event.preventDefault();
    if (zoom === MIN_ZOOM) return;
    stopDrag();
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    frame.setPointerCapture(event.pointerId);
    frame.classList.add("is-panning");
  }, { capture: true });
  frame.addEventListener("pointermove", (event) => {
    if (drag?.id !== event.pointerId) return;
    if (!(event.buttons & 4)) {
      stopDrag();
      return;
    }
    x += event.clientX - drag.x;
    y += event.clientY - drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    refresh();
  });
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
    frame.addEventListener(name, (event) => {
      if (drag?.id === event.pointerId) stopDrag();
    });
  }
  frame.addEventListener("auxclick", (event) => {
    if (event.button === 1 && visibleVideo()) event.preventDefault();
  });
  resetButton.addEventListener("click", reset);
  if (typeof ResizeObserver === "function") {
    new ResizeObserver(refresh).observe(frame);
  } else {
    window.addEventListener("resize", refresh);
  }
  return { refresh, reset };
}
