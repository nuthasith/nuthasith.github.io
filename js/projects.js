(() => {
  "use strict";

  const VIEWER_URL = "https://ajax.googleapis.com/ajax/libs/model-viewer/3.5.0/model-viewer.min.js";

  const part = (name) => document.getElementById(`project-model-${name}`);
  const dialog = part("dialog");
  const stage = part("stage");
  const title = part("title");
  const status = part("status");
  const closeButton = part("close");
  const retryButton = part("retry");
  const externalLink = part("external");

  let model;
  let failures = 0;
  let load = new AbortController();
  let pressedBackdrop = false;

  function reset() {
    load.abort();
    stage.replaceChildren();
    stage.classList.remove("is-loading", "is-video");
    stage.removeAttribute("aria-busy");
    status.textContent = "";
    retryButton.hidden = true;
    externalLink.hidden = true;
  }

  function close() {
    dialog.close();
    reset();
  }

  async function showModel() {
    reset();
    load = new AbortController();
    const { signal } = load;
    stage.classList.add("is-loading");
    stage.setAttribute("aria-busy", "true");
    status.textContent = "Loading 3D model…";

    const fail = () => {
      if (signal.aborted) return;
      failures += 1;
      reset();
      const message = document.createElement("p");
      message.className = "project-model-fallback";
      message.textContent = "The 3D preview is unavailable.";
      stage.append(message);
      status.textContent = "Please try again.";
      retryButton.hidden = false;
    };
    // Long enough for the largest model on a slow line, short enough to offer Retry when a download stalls.
    const timer = setTimeout(fail, 120000);

    try {
      await import(VIEWER_URL);
    } catch {
      fail();
      return;
    }
    if (signal.aborted) return;

    const viewer = document.createElement("model-viewer");
    const attributes = {
      // model-viewer remembers a failed download by URL, so a retry needs a new one.
      src: failures ? `${model.modelSrc}?retry=${failures}` : model.modelSrc,
      alt: `Interactive 3D model: ${model.modelTitle}`,
      poster: model.modelPoster,
      "camera-controls": "",
      "shadow-intensity": "0.4",
      "camera-orbit": "45deg 70deg auto",
      loading: "eager",
      "interaction-prompt": "none"
    };
    for (const [name, value] of Object.entries(attributes)) viewer.setAttribute(name, value);
    viewer.addEventListener("error", fail, { signal });
    viewer.addEventListener("load", () => {
      clearTimeout(timer);
      stage.classList.remove("is-loading");
      stage.removeAttribute("aria-busy");
      status.textContent = "Drag or use arrow keys to rotate · Scroll or pinch to zoom";
    }, { signal });
    stage.append(viewer);
  }

  function showVideo({ href, dataset }) {
    reset();
    stage.classList.add("is-video");
    const frame = document.createElement("iframe");
    // The privacy-enhanced host sets no YouTube cookies until the video plays.
    frame.src = `https://www.youtube-nocookie.com/embed/${dataset.videoId}?autoplay=1&rel=0`;
    frame.title = `Video: ${dataset.videoTitle}`;
    frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    stage.append(frame);
    externalLink.href = href;
    externalLink.hidden = false;
  }

  document.addEventListener("click", (event) => {
    const opener = event.target.closest("[data-model-src], [data-video-id]");
    if (!opener) return;
    const isVideo = "videoId" in opener.dataset;
    // Let modified clicks on video links open YouTube in a new tab as usual.
    if (isVideo && (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) return;
    event.preventDefault();
    title.textContent = opener.dataset.modelTitle || opener.dataset.videoTitle;
    dialog.showModal();
    if (isVideo) {
      showVideo(opener);
    } else {
      model = opener.dataset;
      showModel();
    }
  });

  closeButton.addEventListener("click", close);
  retryButton.addEventListener("click", () => {
    // Retry is about to hide, so keep keyboard focus inside the dialog.
    closeButton.focus();
    showModel();
  });
  // Escape closes the dialog natively. The event can arrive late, after the dialog was reopened.
  dialog.addEventListener("close", () => { if (!dialog.open) reset(); });
  // Close on a backdrop click, but not when a drag that began inside ends out there.
  dialog.addEventListener("pointerdown", (event) => { pressedBackdrop = event.target === dialog; });
  dialog.addEventListener("click", (event) => { if (pressedBackdrop && event.target === dialog) close(); });
})();
