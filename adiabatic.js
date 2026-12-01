const DOTLOTTIE_SRC =
  "https://cdn.jsdelivr.net/npm/@lottiefiles/dotlottie-web@0.81.0/+esm";

let dotLottiePromise;
function loadDotLottie() {
  dotLottiePromise ??= import(DOTLOTTIE_SRC).then((mod) => mod.DotLottie);
  return dotLottiePromise;
}

const LOTTIE_RENDER = {
  autoResize: true,
  devicePixelRatio: window.devicePixelRatio || 1,
};

const prefersReducedMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;

/* -- Contact email copy interaction -- */
function initClipboardInteraction() {
  const button = document.querySelector('[data-contact="email-text"]');
  const modal = document.querySelector('[data-contact="mobile-modal"]');
  if (!button || !modal) return;

  const emailString = "info@adiabatic.co";
  const textContact = "contact";
  const textCopied = "COPIED!";

  let resetDelay;
  let isCopied = false;
  let isAnimating = false;

  const updateTextSmoothly = (newText) => {
    if (button.textContent === newText || isAnimating) return;

    isAnimating = true;
    gsap
      .timeline({ onComplete: () => (isAnimating = false) })
      .to(button, {
        autoAlpha: 0,
        duration: 0.12,
        ease: "power1.inOut",
        onComplete: () => (button.textContent = newText),
      })
      .to(button, { autoAlpha: 1, duration: 0.15, ease: "power1.inOut" });
  };

  const mm = gsap.matchMedia();

  mm.add("(min-width: 767px)", () => {
    gsap.set(modal, {
      x: 0,
      xPercent: 0,
      left: "auto",
      y: -15,
      autoAlpha: 0,
      display: "none",
    });

    const handleClick = () => {
      if (isCopied) return;

      navigator.clipboard.writeText(emailString).then(() => {
        isCopied = true;

        gsap.killTweensOf(modal);
        gsap.to(modal, {
          autoAlpha: 1,
          display: "flex",
          y: 0,
          duration: 0.5,
          ease: "power3.out",
        });

        resetDelay?.kill();
        resetDelay = gsap.delayedCall(2, () => {
          isCopied = false;
          gsap.to(modal, {
            autoAlpha: 0,
            display: "none",
            y: -10,
            duration: 0.3,
            ease: "power2.in",
          });
        });
      });
    };

    button.addEventListener("click", handleClick);
    return () => button.removeEventListener("click", handleClick);
  });

  mm.add("(max-width: 766px)", () => {
    gsap.set(modal, {
      x: "-50%",
      xPercent: 0,
      left: "50%",
      right: "auto",
      y: 15,
      autoAlpha: 0,
      display: "none",
    });

    const handleClick = () => {
      if (isCopied) return;

      navigator.clipboard.writeText(emailString).then(() => {
        isCopied = true;
        updateTextSmoothly(textCopied);

        gsap.killTweensOf(modal);
        gsap.to(modal, {
          autoAlpha: 1,
          display: "flex",
          y: 0,
          duration: 0.5,
          ease: "power3.out",
        });

        resetDelay?.kill();
        resetDelay = gsap.delayedCall(2, () => {
          isCopied = false;
          updateTextSmoothly(textContact);
          gsap.to(modal, {
            autoAlpha: 0,
            display: "none",
            y: 10,
            duration: 0.3,
            ease: "power2.in",
          });
        });
      });
    };

    button.addEventListener("click", handleClick);
    return () => button.removeEventListener("click", handleClick);
  });
}

/* -- Preloader -- */
function initPreloader() {
  const MAX_DURATION = 6000;
  const wrap = document.querySelector("[data-preloader-wrap]");
  const host = document.querySelector("[data-preloader-lottie]");

  if (!wrap || !host) {
    finishPreloader();
    return;
  }

  let animationComplete = false;
  let windowLoaded = document.readyState === "complete";

  const tryExit = () => {
    if (!animationComplete || !windowLoaded || wrap.dataset.exited) return;
    wrap.dataset.exited = "true";

    gsap.to(wrap, {
      autoAlpha: 0,
      duration: 0.6,
      ease: "power2.out",
      onComplete: () => {
        wrap.style.display = "none";
        finishPreloader();
      },
    });
  };

  const skipAnimation = () => {
    animationComplete = true;
    tryExit();
  };

  const canvas = document.createElement("canvas");
  host.appendChild(canvas);

  loadDotLottie()
    .then((DotLottie) => {
      const isMobile = window.matchMedia("(max-width: 990px)").matches;
      const player = new DotLottie({
        canvas,
        src: "https://cdn.prod.website-files.com/699d71efcffad5812bae11d5/6a3b99ed7c28d351bc014ecf_Loading%20Screen.json",
        autoplay: true,
        loop: false,
        renderConfig: LOTTIE_RENDER,
        layout: { fit: isMobile ? "cover" : "fit-height", align: [0.5, 0.5] },
      });

      player.addEventListener("complete", skipAnimation);
      player.addEventListener("loadError", skipAnimation);
    })
    .catch((err) => {
      console.error("[preloader] DotLottie failed to load:", err);
      skipAnimation();
    });

  if (!windowLoaded) {
    window.addEventListener("load", () => {
      windowLoaded = true;
      tryExit();
    });
  }

  setTimeout(() => {
    animationComplete = true;
    windowLoaded = true;
    tryExit();
  }, MAX_DURATION);
}

function finishPreloader() {
  document.documentElement.classList.remove("is-loading");
  document.dispatchEvent(new CustomEvent("preloader:done"));
}

/* -- Video modal -- */
const VIDEO_IDLE_DELAY = 2500;
const VIDEO_SEEK_STEP = 5;
const VIDEO_VOLUME_STEP = 0.1;

const VIDEO_ICONS = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 4.5H10v15H6.5zM14 4.5h3.5v15H14z" fill="currentColor"/></svg>',
  volume: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 9h3.5l4.5-4v14l-4.5-4H3.5z" fill="currentColor"/><path d="M15 9a4.2 4.2 0 0 1 0 6M17.5 6.5a7.8 7.8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  muted: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 9h3.5l4.5-4v14l-4.5-4H3.5z" fill="currentColor"/><path d="M15.5 9.5l5 5M20.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  expand: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  collapse: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
};

function injectVideoPlayerStyles() {
  if (document.querySelector("style[data-video-player-styles]")) return;
  const style = document.createElement("style");
  style.setAttribute("data-video-player-styles", "");
  style.textContent = `
    [data-video-modal="video-wrap"] { overflow: hidden; background-color: #000; }
    [data-video-modal="video-wrap"].is-idle { cursor: none; }
    [data-video-modal="video"] { position: absolute; inset: -1px; display: block; width: calc(100% + 2px); height: calc(100% + 2px); object-fit: cover; }
    @media (orientation: landscape) and (max-height: 500px) {
      .video-modal_container[data-video-modal="modal"] { --video-modal-width: min(100vw - 3rem, (100dvh - 4.5rem) * 16 / 9); padding: 3rem 1.5rem 1.5rem; }
      .video-modal_video-wrap[data-video-modal="video-wrap"] { width: var(--video-modal-width); }
      .video-modal_close-button[data-video-modal="close"] { top: 2.1rem; right: calc((100vw - var(--video-modal-width)) / 2 + 1rem); }
    }
    [data-video-modal="video-wrap"]:fullscreen { width: 100%; height: 100%; max-width: none; aspect-ratio: auto; }
    [data-video-modal="video-wrap"]:fullscreen [data-video-modal="video"] { object-fit: contain; }
    [data-video-modal="video-wrap"]:-webkit-full-screen { width: 100%; height: 100%; max-width: none; aspect-ratio: auto; }
    [data-video-modal="video-wrap"]:-webkit-full-screen [data-video-modal="video"] { object-fit: contain; }
    .video-player_poster { position: absolute; inset: -1px; z-index: 1; width: calc(100% + 2px); height: calc(100% + 2px); object-fit: cover; pointer-events: none; transition: opacity 0.4s; }
    .video-player_poster[data-hidden] { opacity: 0; }
    [data-video-modal="video-wrap"]:fullscreen .video-player_poster { object-fit: contain; }
    [data-video-modal="control"] { z-index: 2; }
    .video-player_bar { position: absolute; inset: auto 0 0 0; z-index: 3; display: flex; align-items: center; gap: 0.5rem; padding: 3rem 1rem 0.75rem; background: linear-gradient(to top, rgba(9, 20, 48, 0.78), rgba(9, 20, 48, 0)); color: var(--_color---primary--cream, #f4f1e8); transition: opacity 0.3s, visibility 0.3s; }
    .video-player_bar[data-hidden] { opacity: 0; visibility: hidden; }
    .video-player_btn { flex: none; display: flex; justify-content: center; align-items: center; width: 2.25rem; height: 2.25rem; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; opacity: 0.85; transition: opacity 0.2s; }
    .video-player_btn:hover, .video-player_btn:focus-visible { opacity: 1; }
    .video-player_btn[hidden] { display: none; }
    .video-player_btn svg { width: 1.25rem; height: 1.25rem; }
    .video-player_btn:focus-visible, .video-player_slider:focus-visible { outline: 1px solid currentColor; outline-offset: 2px; }
    .video-player_slider { position: relative; display: flex; align-items: center; height: 2.25rem; cursor: pointer; touch-action: none; }
    .video-player_progress { flex: 1; min-width: 0; }
    .video-player_track { position: relative; width: 100%; height: 2px; background-color: rgba(255, 255, 255, 0.25); transition: height 0.2s; }
    .video-player_slider:hover .video-player_track, .video-player_slider:focus-visible .video-player_track, .video-player_slider[data-dragging] .video-player_track { height: 4px; }
    .video-player_buffer, .video-player_fill { position: absolute; inset: 0; transform: scaleX(0); transform-origin: left center; }
    .video-player_buffer { background-color: rgba(255, 255, 255, 0.3); }
    .video-player_fill { background-color: currentColor; }
    .video-player_handle { position: absolute; top: 50%; left: 0; width: 0.75rem; height: 0.75rem; margin: -0.375rem 0 0 -0.375rem; border-radius: 50%; background-color: currentColor; transform: scale(0); transition: transform 0.2s; }
    .video-player_slider:hover .video-player_handle, .video-player_slider:focus-visible .video-player_handle, .video-player_slider[data-dragging] .video-player_handle { transform: scale(1); }
    .video-player_time { flex: none; font-family: var(--_typography---component-medium--font, monospace); font-size: 0.75rem; letter-spacing: 0.04em; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .video-player_volume { flex: none; display: flex; align-items: center; }
    .video-player_volume-slider { width: 0; opacity: 0; transition: width 0.25s, opacity 0.25s, margin 0.25s; }
    .video-player_volume:hover .video-player_volume-slider, .video-player_volume:focus-within .video-player_volume-slider { width: 4.5rem; margin-right: 0.5rem; opacity: 1; }
    @media (hover: none) { .video-player_volume-slider { display: none; } }
    @media (max-width: 767px) {
      .video-player_bar { gap: 0.25rem; padding: 2rem 0.5rem 0.25rem; }
      .video-player_btn { width: 2rem; height: 2rem; }
      .video-player_btn svg { width: 1rem; height: 1rem; }
      .video-player_time { font-size: 0.6875rem; }
    }
  `;
  document.head.appendChild(style);
}

function createVideoBar() {
  const bar = document.createElement("div");
  bar.className = "video-player_bar";
  bar.setAttribute("data-hidden", "");
  bar.innerHTML = `
    <button type="button" class="video-player_btn" data-video-player="play" aria-label="Play video">${VIDEO_ICONS.play}</button>
    <div class="video-player_slider video-player_progress" data-video-player="progress" role="slider" tabindex="0" aria-label="Seek" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0">
      <div class="video-player_track"><div class="video-player_buffer"></div><div class="video-player_fill"></div></div>
      <div class="video-player_handle"></div>
    </div>
    <span class="video-player_time" data-video-player="time">0:00 / 0:00</span>
    <div class="video-player_volume">
      <button type="button" class="video-player_btn" data-video-player="mute" aria-label="Mute">${VIDEO_ICONS.volume}</button>
      <div class="video-player_slider video-player_volume-slider" data-video-player="volume" role="slider" tabindex="0" aria-label="Volume" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100">
        <div class="video-player_track"><div class="video-player_fill"></div></div>
        <div class="video-player_handle"></div>
      </div>
    </div>
    <button type="button" class="video-player_btn" data-video-player="fullscreen" aria-label="Enter full screen">${VIDEO_ICONS.expand}</button>
  `;
  return bar;
}

function formatVideoTime(seconds) {
  if (!Number.isFinite(seconds)) return "0:00";
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function bindVideoSlider(slider, { onInput, onStep }) {
  const ratioAt = (e) => {
    const box = slider.getBoundingClientRect();
    return gsap.utils.clamp(0, 1, (e.clientX - box.left) / box.width);
  };

  slider.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    slider.setPointerCapture(e.pointerId);
    slider.setAttribute("data-dragging", "");
    onInput(ratioAt(e));

    const move = (ev) => onInput(ratioAt(ev));
    const end = () => {
      slider.removeAttribute("data-dragging");
      slider.removeEventListener("pointermove", move);
      slider.removeEventListener("pointerup", end);
      slider.removeEventListener("pointercancel", end);
    };

    slider.addEventListener("pointermove", move);
    slider.addEventListener("pointerup", end);
    slider.addEventListener("pointercancel", end);
  });

  slider.addEventListener("keydown", (e) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    onStep(step);
  });
}

function initVideoModal() {
  const trigger = document.querySelector('[data-video-modal="trigger"]');
  const modal = document.querySelector('[data-video-modal="modal"]');
  const videoWrap = document.querySelector('[data-video-modal="video-wrap"]');
  const video = document.querySelector('[data-video-modal="video"]');
  const controlBtn = document.querySelector('[data-video-modal="control"]');
  const playIcon = document.querySelector('[data-video-modal="icon-play"]');
  const pauseIcon = document.querySelector('[data-video-modal="icon-pause"]');
  const closeBtn = document.querySelector('[data-video-modal="close"]');

  if (!trigger || !modal || !video || !videoWrap) return;

  injectVideoPlayerStyles();
  const posterSrc = video.getAttribute("poster");
  const poster = document.createElement("img");
  poster.className = "video-player_poster";
  poster.alt = "";
  poster.setAttribute("aria-hidden", "true");
  if (posterSrc) {
    poster.src = posterSrc;
    videoWrap.appendChild(poster);
  }
  const bar = createVideoBar();
  videoWrap.appendChild(bar);

  const ui = Object.fromEntries(
    [...bar.querySelectorAll("[data-video-player]")].map((el) => [
      el.getAttribute("data-video-player"),
      el,
    ]),
  );
  const progressFill = ui.progress.querySelector(".video-player_fill");
  const progressBuffer = ui.progress.querySelector(".video-player_buffer");
  const progressHandle = ui.progress.querySelector(".video-player_handle");
  const volumeFill = ui.volume.querySelector(".video-player_fill");
  const volumeHandle = ui.volume.querySelector(".video-player_handle");

  let hasStarted = false;
  let lastVolume = 1;
  let pointerType = "mouse";
  let idleTimer;
  let frame;

  video.loop = false;
  video.muted = false;

  let isClosing = false;

  gsap.set(modal, { autoAlpha: 0, display: "none" });

  const isModalOpen = () => modal.style.display === "flex";
  const fullscreenElement = () =>
    document.fullscreenElement || document.webkitFullscreenElement;
  const canFullscreen =
    videoWrap.requestFullscreen ||
    videoWrap.webkitRequestFullscreen ||
    video.webkitEnterFullscreen;

  if (!canFullscreen) ui.fullscreen.hidden = true;

  const setIcon = (button, icon, label) => {
    button.innerHTML = VIDEO_ICONS[icon];
    button.setAttribute("aria-label", label);
  };

  const showPlayIcon = (show) => {
    gsap.set(playIcon, { autoAlpha: show ? 1 : 0, display: show ? "block" : "none" });
    gsap.set(pauseIcon, { autoAlpha: show ? 0 : 1, display: show ? "none" : "block" });
  };

  const showCenterButton = (show) => {
    gsap.to(controlBtn, {
      autoAlpha: show ? 1 : 0,
      duration: 0.3,
      ease: show ? "power2.out" : "power2.in",
    });
  };

  const renderProgress = () => {
    const duration = video.duration || 0;
    const ratio = duration ? video.currentTime / duration : 0;
    const current = formatVideoTime(video.currentTime);
    const total = formatVideoTime(duration);

    progressFill.style.transform = `scaleX(${ratio})`;
    progressHandle.style.left = `${ratio * 100}%`;
    ui.time.textContent = `${current} / ${total}`;
    ui.progress.setAttribute("aria-valuemax", String(Math.round(duration)));
    ui.progress.setAttribute("aria-valuenow", String(Math.round(video.currentTime)));
    ui.progress.setAttribute("aria-valuetext", `${current} of ${total}`);
  };

  const renderBuffer = () => {
    const duration = video.duration;
    if (!duration) return;
    const { buffered, currentTime } = video;
    let end = 0;
    for (let i = 0; i < buffered.length; i++) {
      if (buffered.start(i) <= currentTime + 0.5) end = buffered.end(i);
    }
    progressBuffer.style.transform = `scaleX(${end / duration})`;
  };

  const renderVolume = () => {
    const level = video.muted ? 0 : video.volume;
    volumeFill.style.transform = `scaleX(${level})`;
    volumeHandle.style.left = `${level * 100}%`;
    ui.volume.setAttribute("aria-valuenow", String(Math.round(level * 100)));
    setIcon(ui.mute, level === 0 ? "muted" : "volume", level === 0 ? "Unmute" : "Mute");
  };

  const tick = () => {
    renderProgress();
    frame = requestAnimationFrame(tick);
  };

  const stopTicking = () => cancelAnimationFrame(frame);

  const hideBar = () => {
    if (video.paused || bar.querySelector(":focus-visible, [data-dragging]")) return;
    bar.setAttribute("data-hidden", "");
    if (pointerType === "mouse") videoWrap.classList.add("is-idle");
  };

  const wake = () => {
    clearTimeout(idleTimer);
    videoWrap.classList.remove("is-idle");
    if (!hasStarted) return;
    bar.removeAttribute("data-hidden");
    if (!video.paused) idleTimer = setTimeout(hideBar, VIDEO_IDLE_DELAY);
  };

  const togglePlay = () => {
    if (video.paused || video.ended) video.play()?.catch(() => {});
    else video.pause();
  };

  const seekBy = (seconds) => {
    if (!video.duration) return;
    video.currentTime = gsap.utils.clamp(0, video.duration, video.currentTime + seconds);
    renderProgress();
  };

  const setVolume = (level) => {
    video.volume = gsap.utils.clamp(0, 1, level);
    video.muted = video.volume === 0;
    if (video.volume > 0) lastVolume = video.volume;
  };

  const toggleMute = () => {
    if (video.muted || video.volume === 0) {
      video.muted = false;
      if (video.volume === 0) video.volume = lastVolume;
    } else {
      lastVolume = video.volume;
      video.muted = true;
    }
  };

  const toggleFullscreen = () => {
    if (fullscreenElement()) {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } else if (videoWrap.requestFullscreen) {
      videoWrap.requestFullscreen().catch(() => {});
    } else if (videoWrap.webkitRequestFullscreen) {
      videoWrap.webkitRequestFullscreen();
    } else if (video.webkitEnterFullscreen) {
      video.webkitEnterFullscreen();
    }
  };

  const renderFullscreen = () => {
    const active = Boolean(fullscreenElement());
    setIcon(ui.fullscreen, active ? "collapse" : "expand", active ? "Exit full screen" : "Enter full screen");
  };

  showPlayIcon(true);
  renderProgress();
  renderVolume();

  video.addEventListener("play", () => {
    hasStarted = true;
    showPlayIcon(false);
    setIcon(ui.play, "pause", "Pause video");
    controlBtn.setAttribute("aria-label", "Pause video");
    showCenterButton(false);
    stopTicking();
    tick();
    wake();
  });

  video.addEventListener("playing", () => {
    poster.setAttribute("data-hidden", "");
  });

  video.addEventListener("pause", () => {
    if (isClosing) return;
    showPlayIcon(true);
    setIcon(ui.play, "play", "Play video");
    controlBtn.setAttribute("aria-label", "Play video");
    showCenterButton(true);
    stopTicking();
    renderProgress();
    wake();
  });

  ["loadedmetadata", "durationchange", "seeked", "timeupdate"].forEach((type) => {
    video.addEventListener(type, () => {
      if (video.paused) renderProgress();
      renderBuffer();
    });
  });
  video.addEventListener("progress", renderBuffer);
  video.addEventListener("volumechange", renderVolume);

  bindVideoSlider(ui.progress, {
    onInput: (ratio) => {
      if (!video.duration) return;
      video.currentTime = ratio * video.duration;
      renderProgress();
      wake();
    },
    onStep: (step) => {
      seekBy(step * VIDEO_SEEK_STEP);
      wake();
    },
  });

  bindVideoSlider(ui.volume, {
    onInput: (ratio) => {
      setVolume(ratio);
      wake();
    },
    onStep: (step) => {
      setVolume((video.muted ? 0 : video.volume) + step * VIDEO_VOLUME_STEP);
      wake();
    },
  });

  bar.addEventListener("click", (e) => e.stopPropagation());
  ui.play.addEventListener("click", togglePlay);
  ui.mute.addEventListener("click", toggleMute);
  ui.fullscreen.addEventListener("click", toggleFullscreen);
  document.addEventListener("fullscreenchange", renderFullscreen);
  document.addEventListener("webkitfullscreenchange", renderFullscreen);

  videoWrap.addEventListener("pointerdown", (e) => {
    pointerType = e.pointerType;
  });

  videoWrap.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") wake();
  });

  videoWrap.addEventListener("mouseleave", () => {
    clearTimeout(idleTimer);
    hideBar();
  });

  videoWrap.addEventListener("click", () => {
    if (pointerType !== "mouse" && !video.paused && bar.hasAttribute("data-hidden")) {
      wake();
      return;
    }
    togglePlay();
  });

  controlBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    togglePlay();
  });

  bar.addEventListener("focusin", wake);

  const focusableElements = () =>
    [...modal.querySelectorAll('button, [href], [tabindex]:not([tabindex="-1"])')].filter(
      (el) => !el.hidden && el.offsetParent && getComputedStyle(el).visibility !== "hidden",
    );

  const handleTabKey = (e) => {
    if (e.key !== "Tab") return;
    wake();

    const focusable = focusableElements();
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (e.shiftKey && document.activeElement === first) {
      last.focus();
      e.preventDefault();
    } else if (!e.shiftKey && document.activeElement === last) {
      first.focus();
      e.preventDefault();
    }
  };

  const handleShortcuts = (e) => {
    const onButton = e.target.closest("button");
    const key = e.key.toLowerCase();

    if ((key === " " && !onButton) || key === "k") {
      e.preventDefault();
      togglePlay();
    } else if (key === "arrowleft" || key === "arrowright") {
      e.preventDefault();
      seekBy(key === "arrowleft" ? -VIDEO_SEEK_STEP : VIDEO_SEEK_STEP);
    } else if (key === "m") {
      toggleMute();
    } else if (key === "f" && canFullscreen) {
      toggleFullscreen();
    } else {
      return;
    }
    wake();
  };

  const lockScroll = () => {
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;
    document.body.style.paddingRight = `${scrollbarWidth}px`;
    document.body.style.overflow = "hidden";
  };

  const unlockScroll = () => {
    document.body.style.paddingRight = "";
    document.body.style.overflow = "";
  };

  const announce = (isOpen) => {
    document.dispatchEvent(
      new CustomEvent("videoModalState", { detail: { isOpen } }),
    );
  };

  const resetPlayer = () => {
    video.currentTime = 0;
    hasStarted = false;
    bar.setAttribute("data-hidden", "");
    videoWrap.classList.remove("is-idle");
    poster.removeAttribute("data-hidden");
    renderProgress();
    showPlayIcon(true);
    setIcon(ui.play, "play", "Play video");
    controlBtn.setAttribute("aria-label", "Play video");
    gsap.killTweensOf(controlBtn);
    gsap.set(controlBtn, { autoAlpha: 1 });
  };

  const finishClose = () => {
    gsap.killTweensOf([modal, videoWrap]);
    gsap.set(modal, { autoAlpha: 0, display: "none" });
    gsap.set(videoWrap, { clearProps: "transform,opacity,visibility" });
    resetPlayer();
    isClosing = false;
    announce(false);
    unlockScroll();
  };

  const openModal = () => {
    if (isClosing) finishClose();
    lockScroll();
    trigger.setAttribute("aria-expanded", "true");
    announce(true);

    gsap.killTweensOf([modal, videoWrap]);
    gsap.set(modal, { display: "flex" });
    gsap.to(modal, { autoAlpha: 1, duration: 0.4, ease: "power2.out" });
    gsap.fromTo(
      videoWrap,
      { autoAlpha: 0, y: prefersReducedMotion ? 0 : 24, scale: prefersReducedMotion ? 1 : 0.98 },
      {
        autoAlpha: 1,
        y: 0,
        scale: 1,
        duration: prefersReducedMotion ? 0.3 : 0.7,
        delay: 0.05,
        ease: "expo.out",
        clearProps: "transform,opacity,visibility",
        onComplete: () => {
          controlBtn.focus();
          document.addEventListener("keydown", handleTabKey);
          document.addEventListener("keydown", handleShortcuts);
        },
      },
    );
  };

  const closeModal = () => {
    if (isClosing) return;
    isClosing = true;

    if (fullscreenElement()) {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    }

    video.pause();
    clearTimeout(idleTimer);
    stopTicking();
    trigger.setAttribute("aria-expanded", "false");
    document.removeEventListener("keydown", handleTabKey);
    document.removeEventListener("keydown", handleShortcuts);

    gsap.killTweensOf([modal, videoWrap]);
    gsap.to(videoWrap, {
      autoAlpha: 0,
      y: prefersReducedMotion ? 0 : 12,
      scale: prefersReducedMotion ? 1 : 0.98,
      duration: 0.25,
      ease: "power2.in",
    });
    gsap.to(modal, {
      autoAlpha: 0,
      duration: 0.35,
      delay: 0.05,
      ease: "power2.inOut",
      onComplete: () => {
        finishClose();
        trigger.focus();
      },
    });
  };

  trigger.addEventListener("click", openModal);
  closeBtn.addEventListener("click", closeModal);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isModalOpen() && !fullscreenElement()) closeModal();
  });

  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });
}

/* -- Hero before/after -- */
function initHeroAnimation() {
  const lottieWrap = document.querySelector('[data-hero-lottie="lottie"]');
  const beforeText = document.querySelector('[data-hero-lottie="before-text"]');
  const afterText = document.querySelector('[data-hero-lottie="after-text"]');
  const textWrap = beforeText?.parentElement;

  const makeState = (name) => {
    const host = document.querySelector(`[data-hero-lottie="${name}"]`);
    return {
      host,
      src: host?.getAttribute(`data-lottie-${name}-src`),
      text: name === "before" ? beforeText : afterText,
      buttons: [
        ...document.querySelectorAll(`[data-hero-lottie="${name}-button"]`),
      ],
      words: [],
      player: null,
      stillProgress: name === "before" ? 0.75 : 0.9,
    };
  };

  const before = makeState("before");
  const after = makeState("after");
  const other = (state) => (state === before ? after : before);

  if (
    !lottieWrap ||
    !textWrap ||
    !before.host ||
    !after.host ||
    !before.text ||
    !after.text ||
    !before.buttons.length ||
    !after.buttons.length
  ) {
    return;
  }

  if (!before.src || !after.src) {
    console.error("[hero] Missing lottie src attributes");
    return;
  }

  const CROSSFADE_DURATION = 0.4;
  const LOTTIE_SPEED = 0.8;

  const TEXT = {
    outDuration: 0.25,
    wordDuration: 0.5,
    wordStagger: 0.09,
  };

  let current = before;
  let textTimeline = null;
  let textDone = false;
  let crossfade = null;
  let preloaderDone = !document.documentElement.classList.contains("is-loading");

  const navs = [
    ...new Set(
      [...before.buttons, ...after.buttons].map((button) => button.parentElement),
    ),
  ];

  setupText();
  setupAccessibility();
  setActive(before, true);

  gsap.set(before.host, { opacity: 1 });
  gsap.set(after.host, { opacity: 0 });

  loadPlayers();
  observeSizes();

  if (preloaderDone) {
    revealText(before);
  } else {
    document.addEventListener(
      "preloader:done",
      () => {
        preloaderDone = true;
        revealText(current);
      },
      { once: true },
    );
  }

  for (const state of [before, after]) {
    state.buttons.forEach((button) => {
      button.addEventListener("click", () => goTo(state));
    });
  }

  document.addEventListener("videoModalState", (e) => {
    const active = current.player;
    if (!active) return;

    if (e.detail.isOpen) active.pause();
    else startActivePlayer();
  });

  function setupText() {
    textWrap.style.display = "grid";

    for (const state of [before, after]) {
      state.text.style.gridArea = "1 / 1";
      state.text.style.position = "static";

      if (typeof SplitText !== "undefined") {
        state.words = new SplitText(state.text, {
          type: "words",
          tag: "span",
          aria: "none",
        }).words;
      } else {
        state.words = [state.text];
      }

      gsap.set(state.words, { opacity: 0 });
    }

    gsap.set(after.text, { autoAlpha: 0 });
  }

  function setupAccessibility() {
    lottieWrap.setAttribute("aria-hidden", "true");
    textWrap.setAttribute("aria-live", "polite");
    textWrap.setAttribute("aria-atomic", "true");
  }

  function setActive(state, instant = false) {
    for (const s of [before, after]) {
      const isActive = s === state;
      s.buttons.forEach((button) => {
        button.toggleAttribute("data-button-active", isActive);
        button.setAttribute("aria-pressed", String(isActive));
      });
      s.text.setAttribute("aria-hidden", String(!isActive));
    }

    navs.forEach((nav) => placeHighlight(nav, instant));
  }

  function goTo(state) {
    if (state === current) return;
    current = state;

    setActive(state);
    revealText(state);
    crossfadeLottie(state);
  }

  function isShowing(state) {
    if (gsap.getProperty(state.text, "opacity") === 0) return false;
    return state.words.some((word) => gsap.getProperty(word, "opacity") > 0);
  }

  function revealText(state) {
    textTimeline?.kill();

    const outgoing = other(state);
    const tl = gsap.timeline({
      onComplete: () => {
        textDone = true;
        startActivePlayer();
      },
    });
    textTimeline = tl;
    textDone = false;

    const showing = [outgoing, state].filter(isShowing).map((s) => s.text);
    if (showing.length) {
      tl.to(showing, {
        autoAlpha: 0,
        duration: TEXT.outDuration,
        ease: "power2.out",
      });
    }

    tl.set(outgoing.text, { autoAlpha: 0 })
      .set(state.text, { autoAlpha: 1 })
      .set([...outgoing.words, ...state.words], { opacity: 0 })
      .to(state.words, {
        opacity: 1,
        duration: TEXT.wordDuration,
        ease: "power2.out",
        stagger: TEXT.wordStagger,
      });
  }

  function placeHighlight(nav, instant = false) {
    const highlight = nav.querySelector(':scope > [data-hero-lottie="highlight"]');
    const active = nav.querySelector(":scope > [data-button-active]");
    if (!highlight || !active || !nav.offsetWidth) return;

    const navBox = nav.getBoundingClientRect();
    const buttonBox = active.getBoundingClientRect();
    const borderRight = nav.offsetWidth - nav.clientWidth - nav.clientLeft;
    const left = buttonBox.left - navBox.left - nav.clientLeft;
    const right = navBox.right - borderRight - buttonBox.right;

    if (instant) highlight.style.transition = "none";
    highlight.style.clipPath = `inset(0px ${right}px 0px ${left}px)`;
    if (instant) {
      void highlight.offsetWidth;
      highlight.style.transition = "";
    }
  }

  function crossfadeLottie(state) {
    crossfade?.kill();

    const outgoing = other(state);

    if (state.player) {
      syncPlayerLayout(state);
      state.player.pause();
      state.player.setFrame(restFrame(state));
    }

    if (prefersReducedMotion) {
      gsap.set(state.host, { opacity: 1 });
      gsap.set(outgoing.host, { opacity: 0 });
      outgoing.player?.pause();
      crossfade = null;
      return;
    }

    crossfade = gsap
      .timeline({
        onComplete: () => {
          outgoing.player?.pause();
          crossfade = null;
        },
      })
      .to(
        outgoing.host,
        { opacity: 0, duration: CROSSFADE_DURATION, ease: "power2.in" },
        0,
      )
      .to(
        state.host,
        { opacity: 1, duration: CROSSFADE_DURATION, ease: "power2.out" },
        0,
      );
  }

  function getPlayerLayout(state) {
    return {
      fit: state === before ? "fit-height" : "cover",
      align: [0.5, 0.5],
    };
  }

  function syncPlayerLayout(state) {
    if (!state.player) return;
    state.player.resize();
    state.player.setLayout(getPlayerLayout(state));
  }

  function observeSizes() {
    const syncPlayers = debounce(() => {
      syncPlayerLayout(before);
      syncPlayerLayout(after);
    }, 100);

    if (!("ResizeObserver" in window)) {
      window.addEventListener("resize", () => {
        syncPlayers();
        navs.forEach((nav) => placeHighlight(nav, true));
      });
      return;
    }

    new ResizeObserver(syncPlayers).observe(lottieWrap);

    const navObserver = new ResizeObserver((entries) => {
      entries.forEach((entry) => placeHighlight(entry.target, true));
    });
    navs.forEach((nav) => navObserver.observe(nav));
  }

  function loadPlayers() {
    loadDotLottie()
      .then((DotLottie) => {
        before.player = createPlayer(DotLottie, before);
        after.player = createPlayer(DotLottie, after);
      })
      .catch((err) => {
        console.error("[hero] DotLottie failed to load:", err);
      });
  }

  function createPlayer(DotLottie, state) {
    const canvas = document.createElement("canvas");
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    state.host.appendChild(canvas);

    const player = new DotLottie({
      canvas,
      src: state.src,
      autoplay: false,
      loop: false,
      speed: LOTTIE_SPEED,
      renderConfig: LOTTIE_RENDER,
      layout: getPlayerLayout(state),
    });

    player.addEventListener("load", () => {
      requestAnimationFrame(() => {
        syncPlayerLayout(state);
        if (prefersReducedMotion) player.setFrame(restFrame(state));
        if (state === current) startActivePlayer();
      });
    });

    player.addEventListener("complete", () => {
      if (state === current) goTo(other(state));
    });

    player.addEventListener("loadError", () => {
      console.error("[hero] Lottie failed to load:", state.src);
    });

    return player;
  }

  function restFrame(state) {
    if (!prefersReducedMotion || !state.player) return 0;
    return Math.round((state.player.totalFrames - 1) * state.stillProgress);
  }

  function startActivePlayer() {
    if (!preloaderDone || !textDone || prefersReducedMotion) return;
    current.player?.play();
  }
}

/* -- Fixed footer height -- */
function initFooterHeight() {
  const footer = document.querySelector("footer");
  if (!footer) return;

  const update = () => {
    const isFixed = getComputedStyle(footer).position === "fixed";
    document.documentElement.style.setProperty(
      "--footer-height",
      isFixed ? `${footer.offsetHeight}px` : "0px",
    );
  };

  update();
  new ResizeObserver(update).observe(footer);
  window.addEventListener("resize", update);
}

/* -- Legal table of contents scroll offset -- */
function initLegalTocOffset() {
  const OFFSET_REM = 5.88;
  const tocLinks = document.querySelectorAll(
    '[data-legal="toc-wrap"] a[href^="#"]',
  );
  if (!tocLinks.length) return;

  const desktop = window.matchMedia("(min-width: 767px)");

  tocLinks.forEach((link) => {
    link.addEventListener("click", (e) => {
      if (!desktop.matches) return;

      const id = link.getAttribute("href").slice(1);
      const target = document.getElementById(id);
      if (!target) return;

      e.preventDefault();
      e.stopImmediatePropagation();

      const rootPx = parseFloat(
        getComputedStyle(document.documentElement).fontSize,
      );
      const targetY =
        target.getBoundingClientRect().top +
        window.pageYOffset -
        OFFSET_REM * rootPx;

      gsap.to(window, {
        scrollTo: { y: targetY, autoKill: false },
        duration: prefersReducedMotion ? 0 : 0.8,
        ease: "power2.inOut",
      });

      history.pushState(null, "", `#${id}`);
    });
  });
}

function debounce(fn, delay) {
  let timer;
  return () => {
    clearTimeout(timer);
    timer = setTimeout(fn, delay);
  };
}

document.addEventListener("DOMContentLoaded", () => {
  initFooterHeight();
  initClipboardInteraction();
  initPreloader();
  initVideoModal();
  initHeroAnimation();
  initLegalTocOffset();
});
