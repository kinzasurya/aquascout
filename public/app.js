/* ============================================================
   AquaScout PWA — Splash Auto-Load & Connect to Aqua Kinza Flow
   ============================================================ */

(function () {
  const splashScreen = document.getElementById("splashScreen");
  const connectScreen = document.getElementById("connectScreen");
  const splashProgress = document.getElementById("splashProgress");
  const splashPercent = document.getElementById("splashPercent");
  const splashStatus = document.getElementById("splashStatus");

  const deviceStatusText = document.getElementById("deviceStatusText");
  const connectBtn = document.getElementById("connectBtn");
  const connectProgressWrap = document.getElementById("connectProgressWrap");
  const connectedBanner = document.getElementById("connectedBanner");
  const connectProgress = document.getElementById("connectProgress");
  const connectStatusText = document.getElementById("connectStatusText");
  const connectPercent = document.getElementById("connectPercent");

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    });
  }

  function showConnectScreen() {
    splashScreen.classList.add("hidden");
    connectScreen.classList.remove("hidden");
    connectScreen.classList.add("fade-in");
  }

  const params = new URLSearchParams(window.location.search);
  if (params.get("view") === "connect") {
    showConnectScreen();
  } else {
    const durationMs = 2400;
    const startTime = performance.now();

    function tickSplash(now) {
      const elapsed = now - startTime;
      const pct = Math.min(100, Math.round((elapsed / durationMs) * 100));
      splashProgress.style.width = `${pct}%`;
      splashPercent.textContent = `${pct}%`;
      splashStatus.textContent = pct < 100 ? "Loading..." : "Ready";

      if (elapsed < durationMs) {
        requestAnimationFrame(tickSplash);
      } else {
        splashScreen.classList.add("fade-out");
        setTimeout(showConnectScreen, 350);
      }
    }

    requestAnimationFrame(tickSplash);
  }

  let isConnecting = false;
  connectBtn.addEventListener("click", () => {
    if (isConnecting) return;
    isConnecting = true;
    connectBtn.disabled = true;

    connectBtn.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>Connecting</span>`;
    deviceStatusText.textContent = "Connecting...";
    connectProgressWrap.classList.add("visible");
    connectStatusText.textContent = "Connecting to Aqua Kinza...";
    connectPercent.textContent = "20%";
    connectProgress.style.width = "20%";

    setTimeout(() => {
      connectProgress.style.width = "50%";
      connectPercent.textContent = "50%";
    }, 450);

    setTimeout(() => {
      connectBtn.classList.add("is-connected");
      connectBtn.innerHTML = `<span>Connected</span>`;
      deviceStatusText.textContent = "Connected";
      deviceStatusText.classList.add("is-connected");
      connectedBanner.style.display = "flex";
      connectStatusText.textContent = "Opening dashboard...";

      sessionStorage.setItem("aquascout_connected", "true");
      sessionStorage.setItem("aquascout_auv", "Aqua Kinza");
      sessionStorage.setItem("aquascout_connected_at", new Date().toISOString());

      const loadStart = performance.now();
      const loadDuration = 1200;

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
          }, 300);
        }
      }

      requestAnimationFrame(tickOpen);
    }, 1000);
  });
})();
