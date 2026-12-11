(() => {
  if (window.__loveBitesPlayerInit) return;
  window.__loveBitesPlayerInit = true;

  const VIDEO_ID = "W4XiSFyYRE8"; // Def Leppard - Love Bites (oficial)
  const STORAGE_KEY = "love-bites-player";
  const SAVE_INTERVAL_MS = 1000;

  const loadState = () => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    } catch {
      return null;
    }
  };

  const saveState = (patch) => {
    try {
      const prev = loadState() || {};
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...prev, ...patch }));
    } catch {
      // Ignora falhas de storage (modo privado / bloqueio).
    }
  };

  const ensureUi = () => {
    let toggle = document.getElementById("music-player");
    if (toggle) return toggle;

    toggle = document.createElement("button");
    toggle.className = "music-player";
    toggle.id = "music-player";
    toggle.type = "button";
    toggle.setAttribute("aria-pressed", "false");
    toggle.setAttribute("aria-label", "Tocar Love Bites de Def Leppard");
    toggle.title = "Tocar Love Bites — Def Leppard";
    toggle.innerHTML = `
      <span class="music-player__icon" id="music-player-icon" aria-hidden="true">♪</span>
      <span class="music-player__text">
        <span class="music-player__label" id="music-player-label">Tocar música</span>
        <span class="music-player__title">Love Bites — Def Leppard</span>
      </span>
    `;

    const frame = document.createElement("div");
    frame.className = "music-player__frame";
    frame.setAttribute("aria-hidden", "true");
    frame.innerHTML = '<div id="love-bites-player"></div>';

    document.body.appendChild(toggle);
    document.body.appendChild(frame);
    return toggle;
  };

  const toggle = ensureUi();
  const icon = () => document.getElementById("music-player-icon");
  const label = () => document.getElementById("music-player-label");

  let player = null;
  let playerReady = false;
  let wantsToPlay = false;
  let startedByInteraction = false;
  let resumeApplied = false;

  const setUi = (playing) => {
    toggle.classList.toggle("is-playing", playing);
    toggle.setAttribute("aria-pressed", playing ? "true" : "false");
    toggle.setAttribute(
      "aria-label",
      playing
        ? "Pausar Love Bites de Def Leppard"
        : "Tocar Love Bites de Def Leppard",
    );
    const iconEl = icon();
    const labelEl = label();
    if (iconEl) iconEl.textContent = playing ? "❚❚" : "♪";
    if (labelEl) labelEl.textContent = playing ? "Tocando agora" : "Tocar música";
  };

  const getCurrentTime = () => {
    if (playerReady && player && typeof player.getCurrentTime === "function") {
      return Number(player.getCurrentTime()) || 0;
    }
    return 0;
  };

  const persist = () => {
    saveState({
      playing: wantsToPlay,
      time: getCurrentTime(),
      updatedAt: Date.now(),
    });
  };

  const play = () => {
    wantsToPlay = true;
    saveState({ playing: true, updatedAt: Date.now(), time: getCurrentTime() });
    if (playerReady && player && typeof player.playVideo === "function") {
      player.playVideo();
    }
  };

  const pause = () => {
    wantsToPlay = false;
    persist();
    saveState({ playing: false });
    if (playerReady && player && typeof player.pauseVideo === "function") {
      player.pauseVideo();
    }
  };

  const markInteractionStarted = () => {
    if (startedByInteraction) return;
    startedByInteraction = true;
    document.removeEventListener("pointerdown", startOnFirstInteraction, true);
    document.removeEventListener("keydown", startOnFirstInteraction, true);
    document.removeEventListener("touchstart", startOnFirstInteraction, true);
  };

  toggle.addEventListener("click", () => {
    markInteractionStarted();
    if (toggle.classList.contains("is-playing") || wantsToPlay) {
      pause();
    } else {
      play();
    }
  });

  const loadYouTubeApi = () => {
    if (window.YT && window.YT.Player) {
      if (typeof window.onYouTubeIframeAPIReady === "function") {
        window.onYouTubeIframeAPIReady();
      }
      return;
    }
    if (document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) return;
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    tag.async = true;
    document.head.appendChild(tag);
  };

  const applyResume = () => {
    if (resumeApplied || !playerReady || !player) return;
    const state = loadState();
    if (!state || !state.playing) return;
    resumeApplied = true;

    let time = Number(state.time) || 0;
    const updatedAt = Number(state.updatedAt) || 0;
    if (updatedAt > 0) {
      const elapsed = Math.max(0, (Date.now() - updatedAt) / 1000);
      // Compensa o tempo gasto no carregamento entre páginas.
      time += Math.min(elapsed, 3 * 60 * 60);
    }

    wantsToPlay = true;
    try {
      if (time > 1 && typeof player.seekTo === "function") {
        player.seekTo(time, true);
      }
    } catch {
      // Ignora falha de seek; ainda tentamos tocar.
    }
    play();
  };

  const previousReady = window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady = () => {
    if (typeof previousReady === "function") previousReady();
    if (player || !(window.YT && window.YT.Player)) return;

    player = new window.YT.Player("love-bites-player", {
      videoId: VIDEO_ID,
      width: 1,
      height: 1,
      playerVars: {
        autoplay: 0,
        controls: 0,
        disablekb: 1,
        fs: 0,
        modestbranding: 1,
        rel: 0,
        playsinline: 1,
      },
      events: {
        onReady: () => {
          playerReady = true;
          applyResume();
          if (wantsToPlay) play();
        },
        onStateChange: (event) => {
          const playing = event.data === window.YT.PlayerState.PLAYING;
          setUi(playing);
          if (playing) {
            wantsToPlay = true;
            persist();
          }
          if (event.data === window.YT.PlayerState.PAUSED) {
            persist();
          }
          if (event.data === window.YT.PlayerState.ENDED) {
            wantsToPlay = false;
            setUi(false);
            saveState({ playing: false, time: 0, updatedAt: Date.now() });
          }
        },
      },
    });
  };

  // Navegadores bloqueiam áudio automático sem interação. Ao abrir o site,
  // tentamos iniciar e, se for bloqueado, iniciamos no primeiro gesto.
  const startOnFirstInteraction = (event) => {
    if (startedByInteraction) return;
    // Deixa o botão controlar play/pause sem conflito.
    if (event && event.target && toggle.contains(event.target)) return;

    const state = loadState();
    markInteractionStarted();
    if (state && state.playing) {
      wantsToPlay = true;
      play();
    } else if (!state) {
      // Primeira visita: tenta iniciar no primeiro gesto.
      play();
    }
  };

  document.addEventListener("pointerdown", startOnFirstInteraction, true);
  document.addEventListener("keydown", startOnFirstInteraction, true);
  document.addEventListener("touchstart", startOnFirstInteraction, true);

  // Salva posição periodicamente para continuar ao trocar de página.
  window.setInterval(() => {
    if (wantsToPlay || toggle.classList.contains("is-playing")) persist();
  }, SAVE_INTERVAL_MS);
  window.addEventListener("pagehide", persist);
  window.addEventListener("beforeunload", persist);

  // Navegação contínua entre páginas internas: mantém o player tocando.
  const isInternalHtml = (anchor) => {
    if (!anchor || anchor.target || anchor.hasAttribute("download")) return false;
    const url = new URL(anchor.href, window.location.href);
    if (url.origin !== window.location.origin) return false;
    if (url.hash && url.pathname === window.location.pathname) return false;
    return /\.html?$/.test(url.pathname) || url.pathname.endsWith("/");
  };

  const runInlineScripts = (container) => {
    const scripts = Array.from(container.querySelectorAll("script"));
    for (const oldScript of scripts) {
      const src = oldScript.getAttribute("src") || "";
      if (src.includes("music-player.js") || src.includes("youtube.com/iframe_api")) {
        continue;
      }
      const type = (oldScript.getAttribute("type") || "").trim();
      if (type && type !== "text/javascript" && type !== "module") continue;
      // Evita reexecutar scripts que criam o player.
      if (!src && oldScript.textContent.includes("__loveBitesPlayerInit")) continue;

      const fresh = document.createElement("script");
      for (const attr of oldScript.attributes) {
        fresh.setAttribute(attr.name, attr.value);
      }
      fresh.textContent = oldScript.textContent;
      oldScript.replaceWith(fresh);
    }
  };

  const swapPage = async (url, push = true) => {
    const response = await fetch(url.href, { credentials: "same-origin" });
    if (!response.ok) throw new Error("Falha ao carregar página");
    const html = await response.text();
    const doc = new DOMParser().parseFromString(html, "text/html");

    // Preserva o player atual sem removê-lo do DOM (remover iframe pararia o áudio).
    const playerEl = document.getElementById("music-player");
    const frameEl = document.querySelector(".music-player__frame");

    document.title = doc.title;
    document.body.className = doc.body.className;

    // Remove apenas o conteúdo da página, mantendo o player anexado.
    Array.from(document.body.childNodes).forEach((node) => {
      if (node === playerEl || node === frameEl) return;
      node.remove();
    });

    // Insere o novo conteúdo antes do player.
    const temp = document.createElement("div");
    temp.innerHTML = doc.body.innerHTML;
    const refNode = playerEl || frameEl || null;
    Array.from(temp.childNodes).forEach((node) => {
      document.body.insertBefore(node, refNode);
    });

    // Garante que o script do player esteja presente (idempotente).
    if (!document.querySelector('script[src$="music-player.js"]')) {
      const s = document.createElement("script");
      s.src = "music-player.js";
      s.defer = true;
      document.body.appendChild(s);
    }

    runInlineScripts(document.body);

    if (push) window.history.pushState({ url: url.href }, "", url.href);
    window.scrollTo(0, 0);
  };

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented) return;
    if (event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = event.target.closest("a[href]");
    if (!isInternalHtml(anchor)) return;
    const url = new URL(anchor.href, window.location.href);
    if (url.href === window.location.href) return;
    event.preventDefault();
    persist();
    swapPage(url, true).catch(() => {
      window.location.href = url.href;
    });
  });

  window.addEventListener("popstate", (event) => {
    const url = new URL((event.state && event.state.url) || window.location.href);
    persist();
    swapPage(url, false).catch(() => {
      window.location.href = url.href;
    });
  });

  // Marca estado inicial para histórico.
  if (!window.history.state || !window.history.state.url) {
    window.history.replaceState({ url: window.location.href }, "", window.location.href);
  }

  loadYouTubeApi();
})();
