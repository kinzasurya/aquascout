/* ============================================================
   AquaScout PWA — Splash Auto-Load & Connect to Aqua Kinza Flow
   ============================================================ */

(function () {
  const splashScreen = document.getElementById("splashScreen");
  const connectScreen = document.getElementById("connectScreen");
  const splashProgress = document.getElementById("splashProgress");
  const splashPercent = document.getElementById("splashPercent");
  const splashStatus = document.getElementById("splashStatus");

  const auvCard = document.getElementById("auvCard");
  const connectBtn = document.getElementById("connectBtn");
  const connectBtnLabel = document.getElementById("connectBtnLabel");
  const connectProgressWrap = document.getElementById("connectProgressWrap");
  const connectedBanner = document.getElementById("connectedBanner");
  const connectProgress = document.getElementById("connectProgress");
  const connectStatusText = document.getElementById("connectStatusText");
  const connectPercent = document.getElementById("connectPercent");

  // Register Service Worker for PWA install & offline support
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    });
  }

  // Generate subtle rising underwater bubbles
  const bubbleLayer = document.getElementById("bubbleLayer");
  if (bubbleLayer) {
    for (let i = 0; i < 16; i++) {
      const b = document.createElement("div");
      b.className = "bubble";
      const size = 5 + Math.random() * 14;
      b.style.width = `${size}px`;
      b.style.height = `${size}px`;
      b.style.left = `${Math.random() * 100}%`;
      b.style.animationDuration = `${8 + Math.random() * 10}s`;
      b.style.animationDelay = `${Math.random() * 6}s`;
      bubbleLayer.appendChild(b);
    }
  }

  function showConnectScreen() {
    splashScreen.classList.add("hidden");
    connectScreen.classList.remove("hidden");
    connectScreen.classList.add("fade-in");
  }

  // Allow direct return to Connect screen when disconnecting from dashboard
  const params = new URLSearchParams(window.location.search);
  if (params.get("view") === "connect") {
    showConnectScreen();
  } else {
    // Auto-load Splash Screen without clicking anything (~2.7s)
    const stages = [
      { at: 0, text: "Initializing sonar array..." },
      { at: 35, text: "Calibrating depth & clarity sensors..." },
      { at: 70, text: "Scanning for Aqua Kinza..." },
      { at: 95, text: "Ready" }
    ];

    const durationMs = 2700;
    const startTime = performance.now();

    function tickSplash(now) {
      const elapsed = now - startTime;
      const pct = Math.min(100, Math.round((elapsed / durationMs) * 100));
      splashProgress.style.width = `${pct}%`;
      splashPercent.textContent = `${pct}%`;

      for (let i = stages.length - 1; i >= 0; i--) {
        if (pct >= stages[i].at) {
          splashStatus.textContent = stages[i].text;
          break;
        }
      }

      if (elapsed < durationMs) {
        requestAnimationFrame(tickSplash);
      } else {
        splashScreen.classList.add("fade-out");
        setTimeout(showConnectScreen, 500);
      }
    }

    requestAnimationFrame(tickSplash);
  }

  // Connect Button Handler: Connecting -> Connected -> Load & Open Dashboard Page
  let isConnecting = false;
  connectBtn.addEventListener("click", () => {
    if (isConnecting) return;
    isConnecting = true;
    connectBtn.disabled = true;

    connectBtn.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>Connecting...</span>`;
    connectProgressWrap.classList.add("visible");
    connectStatusText.textContent = "Establishing acoustic link with Aqua Kinza...";
    connectPercent.textContent = "15%";
    connectProgress.style.width = "15%";

    // Phase 1: Acoustic handshake (~1.0s)
    setTimeout(() => {
      connectProgress.style.width = "48%";
      connectPercent.textContent = "48%";
      connectStatusText.textContent = "Verifying AUV telemetry & waterproof seal...";
    }, 550);

    // Phase 2: Connected confirmation (~1.1s)
    setTimeout(() => {
      auvCard.classList.add("connected-state");
      connectBtn.classList.add("is-connected");
      connectBtn.innerHTML = `
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M20 6 9 17l-5-5" />
        </svg>
        <span>Connected</span>
      `;
      connectedBanner.style.display = "flex";
      connectStatusText.textContent = "Connected! Loading Aqua Kinza dashboard...";

      // Save connected state in sessionStorage
      sessionStorage.setItem("aquascout_connected", "true");
      sessionStorage.setItem("aquascout_auv", "Aqua Kinza");
      sessionStorage.setItem("aquascout_connected_at", new Date().toISOString());

      // Smoothly finish progress bar and open the new page
      const loadStart = performance.now();
      const loadDuration = 1350;

      function tickOpen(now) {
        const elapsed = now - loadStart;
        const pct = Math.min(100, 50 + Math.round((elapsed / loadDuration) * 50));
        connectProgress.style.width = `${pct}%`;
        connectPercent.textContent = `${pct}%`;

        if (elapsed < loadDuration) {
          requestAnimationFrame(tickOpen);
        } else {
          connectScreen.classList.add("fade-out");
          setTimeout(() => {
            window.location.href = "/dashboard.html";
          }, 350);
        }
      }

      requestAnimationFrame(tickOpen);
    }, 1150);
  });
})();
