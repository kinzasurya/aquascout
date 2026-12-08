/* ============================================================
   AquaScout PWA — 3s Logo Opening Screen & Aqua Kinza Connect
   ============================================================ */

(function () {
  const splashScreen = document.getElementById("splashScreen");
  const connectScreen = document.getElementById("connectScreen");
  const deviceSignalBox = document.getElementById("deviceSignalBox");
  const deviceStatusText = document.getElementById("deviceStatusText");
  const connectBtn = document.getElementById("connectBtn");
  const connectingNote = document.getElementById("connectingNote");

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
    // Wait 3 seconds with logo + name (no progress bar), then open Connect screen
    setTimeout(() => {
      splashScreen.classList.add("fade-out");
      setTimeout(showConnectScreen, 420);
    }, 3000);
  }

  let isConnecting = false;
  connectBtn.addEventListener("click", () => {
    if (isConnecting) return;
    isConnecting = true;
    connectBtn.disabled = true;

    connectBtn.classList.add("is-connecting");
    connectBtn.innerHTML = `<span class="spinner" aria-hidden="true"></span>`;
    deviceStatusText.textContent = "Connecting...";

    // Step 1: Connecting -> Connected
    setTimeout(() => {
      connectBtn.classList.remove("is-connecting");
      connectBtn.classList.add("is-connected");
      connectBtn.innerHTML = `<span>Connected</span>`;

      deviceSignalBox.classList.add("is-connected");
      deviceStatusText.textContent = "Connected";
      deviceStatusText.classList.add("is-connected");

      connectingNote.textContent = "Connected to Aqua Kinza · Loading...";
      connectingNote.classList.add("visible");

      sessionStorage.setItem("aquascout_connected", "true");
      sessionStorage.setItem("aquascout_auv", "Aqua Kinza");
      sessionStorage.setItem("aquascout_connected_at", new Date().toISOString());

      // Step 2: Brief load, then open the new page
      setTimeout(() => {
        connectScreen.classList.add("fade-out");
        setTimeout(() => {
          window.location.href = "/dashboard.html";
        }, 320);
      }, 1200);
    }, 1000);
  });
})();
