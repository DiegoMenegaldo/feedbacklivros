(() => {
  if (window.__loveBitesPlayerInit) return;
  window.__loveBitesPlayerInit = true;

  const STORAGE_KEY = "love-bites-player";
  const SAVE_INTERVAL_MS = 1000;
  const TRACK_SRC = "love-bites.mp3";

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

    document.body.appendChild(toggle);
    return toggle;
  };

  const toggle = ensureUi();
  const icon = () => document.getElementById("music-player-icon");
  const label = () => document.getElementById("music-player-label");

  const resolveTrackUrl = () => {
    // Resolve relativo à página atual (funciona no dev e no build com base /feedbacklivros/).
    return new URL(TRACK_SRC, window.location.href).toString();
  };

  const audio = new Audio(resolveTrackUrl());
  audio.preload = "auto";
  audio.loop = false;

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
    return Number(audio.currentTime) || 0;
  };

  const persist = () => {
    saveState({
      playing: wantsToPlay,
      time: getCurrentTime(),
      updatedAt: Date.now(),
    });
  };

  const play = async () => {
    wantsToPlay = true;
    saveState({ playing: true, updatedAt: Date.now(), time: getCurrentTime() });
    try {
      await audio.play();
    } catch {
      // Autoplay pode ser bloqueado sem gesto do usuário.
    }
  };

  const pause = () => {
    wantsToPlay = false;
    persist();
    saveState({ playing: false });
    audio.pause();
    setUi(false);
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
    if (!audio.paused || wantsToPlay) {
      pause();
    } else {
      play();
    }
  });

  audio.addEventListener("playing", () => {
    wantsToPlay = true;
    setUi(true);
    persist();
  });

  audio.addEventListener("pause", () => {
    if (audio.ended) return;
    setUi(false);
    persist();
  });

  audio.addEventListener("ended", () => {
    wantsToPlay = false;
    setUi(false);
    saveState({ playing: false, time: 0, updatedAt: Date.now() });
  });

  const applyResume = async () => {
    if (resumeApplied) return;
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
      if (time > 1 && Number.isFinite(time)) {
        audio.currentTime = time;
      }
    } catch {
      // Ignora falha de seek; ainda tentamos tocar.
    }
    await play();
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
      applyResume();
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
    if (wantsToPlay || !audio.paused) persist();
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
      if (src.includes("music-player.js")) continue;
      const type = (oldScript.getAttribute("type") || "").trim();
      if (type && type !== "text/javascript" && type !== "module") continue;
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

    // Preserva o player atual sem removê-lo do DOM.
    const playerEl = document.getElementById("music-player");

    document.title = doc.title;
    document.body.className = doc.body.className;

    // Remove apenas o conteúdo da página, mantendo o player anexado.
    Array.from(document.body.childNodes).forEach((node) => {
      if (node === playerEl) return;
      // Remove também frame antigo do YouTube, se existir.
      if (node.nodeType === 1 && node.classList && node.classList.contains("music-player__frame")) return;
      node.remove();
    });

    // Insere o novo conteúdo antes do player.
    const temp = document.createElement("div");
    temp.innerHTML = doc.body.innerHTML;
    const refNode = playerEl || null;
    Array.from(temp.childNodes).forEach((node) => {
      // Não reinsere frame antigo do YouTube.
      if (node.nodeType === 1 && node.classList && node.classList.contains("music-player__frame")) return;
      // Não duplica o botão do player.
      if (node.nodeType === 1 && node.id === "music-player") return;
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

  // Retoma música ao carregar (em reload direto, o play pode exigir gesto).
  applyResume();
})();
