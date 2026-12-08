/* ============================================================
   AquaScout Dashboard — Live Aqua Kinza Telemetry & Route Map
   ============================================================ */

(function () {
  // Register Service Worker
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    });
  }

  // PWA Install Prompt
  let deferredPrompt = null;
  const installBtn = document.getElementById("installBtn");
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installBtn.style.display = "inline-flex";
  });

  installBtn.addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    installBtn.style.display = "none";
  });

  // Disconnect returns to Connect screen
  document.getElementById("disconnectBtn").addEventListener("click", () => {
    sessionStorage.removeItem("aquascout_connected");
    window.location.href = "/?view=connect";
  });

  // Tabs
  const tabBtns = document.querySelectorAll(".tab-btn");
  const tabPanels = document.querySelectorAll(".tab-panel");
  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      tabBtns.forEach((b) => {
        b.classList.toggle("active", b === btn);
        b.setAttribute("aria-selected", b === btn ? "true" : "false");
      });
      tabPanels.forEach((p) => {
        p.classList.toggle("active", p.id === `tab-${target}`);
      });
      if (target === "telemetry") {
        setTimeout(() => window.dispatchEvent(new Event("resize")), 20);
      }
    });
  });

  // Toast helper
  const toastEl = document.getElementById("toast");
  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
  }

  // ============================================================
  // Live Sensor Telemetry Simulation (Depth, Temp, Clarity)
  // ============================================================
  const valDepth = document.getElementById("valDepth");
  const valPressure = document.getElementById("valPressure");
  const valTemp = document.getElementById("valTemp");
  const valClarity = document.getElementById("valClarity");
  const valTurbidity = document.getElementById("valTurbidity");
  const valBattery = document.getElementById("valBattery");
  const sonarCoords = document.getElementById("sonarCoords");

  const state = {
    depth: 14.2,
    temp: 26.8,
    clarity: 92,
    battery: 94,
    patrolling: true,
    returning: false,
    routeT: 0.12,
    zone: "OYSTER BED ALPHA"
  };

  setInterval(() => {
    if (state.patrolling) {
      state.depth = +(13.2 + Math.sin(Date.now() / 4200) * 1.4).toFixed(1);
      state.temp = +(26.6 + Math.cos(Date.now() / 7500) * 0.3).toFixed(1);
      state.clarity = Math.round(90 + Math.sin(Date.now() / 6000) * 4);
    }
    const pressure = (1 + state.depth * 0.1).toFixed(2);
    const ntu = (1.1 + (100 - state.clarity) * 0.05).toFixed(1);

    valDepth.textContent = state.depth.toFixed(1);
    valPressure.textContent = `Pressure: ${pressure} atm`;
    valTemp.textContent = state.temp.toFixed(1);
    valClarity.textContent = String(state.clarity);
    valTurbidity.textContent = `${ntu} NTU · ${state.clarity >= 88 ? "Clear" : "Moderate"}`;
    valBattery.textContent = String(state.battery);
  }, 1200);

  // ============================================================
  // Research Observation Log (localStorage)
  // ============================================================
  const STORAGE_KEY = "aquascout_research_logs_v1";
  const defaultLogs = [
    {
      zone: "Oyster Bed Alpha · Sector B",
      time: "Today · 09:42",
      depth: "14.1 m",
      temp: "26.7 °C",
      clarity: "93%",
      note: "Healthy pearl-oyster cluster observed. Non-invasive photographic sweep completed."
    },
    {
      zone: "Reef Corridor · North",
      time: "Today · 09:18",
      depth: "12.8 m",
      temp: "26.9 °C",
      clarity: "91%",
      note: "Clear visibility for diver support. Stable sea-floor temperature logged for EAD study."
    }
  ];

  function getLogs() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      return Array.isArray(saved) && saved.length ? saved : defaultLogs;
    } catch {
      return defaultLogs;
    }
  }

  function saveLogs(logs) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
    } catch {}
  }

  const logListEl = document.getElementById("logList");
  function renderLogs() {
    const logs = getLogs();
    logListEl.innerHTML = logs
      .map(
        (entry) => `
      <div class="log-item">
        <div class="log-item-head">
          <span class="log-zone">${entry.zone}</span>
          <span class="log-time">${entry.time}</span>
        </div>
        <div class="log-metrics">Depth: ${entry.depth} · Temp: ${entry.temp} · Clarity: ${entry.clarity}</div>
        <div class="log-note">${entry.note}</div>
      </div>`
      )
      .join("");
  }

  renderLogs();

  document.getElementById("captureBtn").addEventListener("click", () => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const logs = getLogs();
    logs.unshift({
      zone: `${state.zone}`,
      time: `Just now · ${hh}:${mm}`,
      depth: `${state.depth.toFixed(1)} m`,
      temp: `${state.temp.toFixed(1)} °C`,
      clarity: `${state.clarity}%`,
      note: "Camera snapshot captured by Aqua Kinza · Stored for marine conservation researchers."
    });
    saveLogs(logs.slice(0, 25));
    renderLogs();
    showToast(`Habitat photo captured at ${state.depth.toFixed(1)} m`);
  });

  document.getElementById("exportLogsBtn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify({ auv: "Aqua Kinza", observations: getLogs() }, null, 2)], {
      type: "application/json"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "aqua-kinza-research-log.json";
    a.click();
    URL.revokeObjectURL(url);
    showToast("Research log exported as JSON");
  });

  // Route controls
  const missionBadge = document.getElementById("missionBadge");
  const toggleRouteBtn = document.getElementById("toggleRouteBtn");
  const returnDiverBtn = document.getElementById("returnDiverBtn");

  toggleRouteBtn.addEventListener("click", () => {
    state.patrolling = !state.patrolling;
    state.returning = false;
    toggleRouteBtn.querySelector("span").textContent = state.patrolling ? "Pause Route" : "Resume Route";
    missionBadge.textContent = state.patrolling ? "Patrolling Route" : "Holding Position";
    showToast(state.patrolling ? "Aqua Kinza resumed underwater route" : "Aqua Kinza holding steady buoyancy");
  });

  returnDiverBtn.addEventListener("click", () => {
    state.patrolling = true;
    state.returning = true;
    toggleRouteBtn.querySelector("span").textContent = "Pause Route";
    missionBadge.textContent = "Returning to Diver";
    showToast("Aqua Kinza navigating back to diver support point");
  });

  // ============================================================
  // Interactive Sonar & Pre-Programmed Underwater Route Canvas
  // ============================================================
  const canvas = document.getElementById("routeCanvas");
  const ctx = canvas.getContext("2d");

  const waypoints = [
    { x: 0.16, y: 0.72, name: "DIVER SUPPORT", color: "#F5D08A" },
    { x: 0.32, y: 0.34, name: "OYSTER BED ALPHA", color: "#2DD4BF" },
    { x: 0.62, y: 0.28, name: "REEF CORRIDOR", color: "#38BDF8" },
    { x: 0.82, y: 0.62, name: "OYSTER BED BETA", color: "#2DD4BF" },
    { x: 0.52, y: 0.78, name: "CONSERVATION ZONE", color: "#38BDF8" }
  ];

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  function getPosOnLoop(t, w, h) {
    const n = waypoints.length;
    const scaled = ((t % 1) + 1) % 1 * n;
    const idx = Math.floor(scaled);
    const next = (idx + 1) % n;
    const frac = scaled - idx;
    const p1 = waypoints[idx];
    const p2 = waypoints[next];
    return {
      x: (p1.x + (p2.x - p1.x) * frac) * w,
      y: (p1.y + (p2.y - p1.y) * frac) * h,
      angle: Math.atan2((p2.y - p1.y) * h, (p2.x - p1.x) * w),
      zone: p1.name
    };
  }

  let sweepAngle = 0;

  function draw() {
    const rect = canvas.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;

    ctx.clearRect(0, 0, w, h);

    // Concentric sonar rings
    const cx = w * 0.5;
    const cy = h * 0.52;
    ctx.strokeStyle = "rgba(0, 229, 255, 0.11)";
    ctx.lineWidth = 1;
    [55, 110, 165, 220].forEach((r) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Subtle sonar sweep wedge
    sweepAngle += 0.014;
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 220);
    grad.addColorStop(0, "rgba(0, 229, 255, 0.14)");
    grad.addColorStop(1, "rgba(0, 229, 255, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 220, sweepAngle, sweepAngle + 0.42);
    ctx.closePath();
    ctx.fill();

    // Dotted pre-programmed route loop
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    waypoints.forEach((pt, i) => {
      const px = pt.x * w;
      const py = pt.y * h;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Waypoint markers
    waypoints.forEach((pt) => {
      const px = pt.x * w;
      const py = pt.y * h;
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fillStyle = pt.color;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.strokeStyle = pt.color;
      ctx.globalAlpha = 0.28;
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.font = "600 10px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.fillStyle = "rgba(240, 249, 255, 0.82)";
      ctx.fillText(pt.name, px + 10, py + 3);
    });

    // Advance Aqua Kinza along route
    if (state.patrolling) {
      if (state.returning) {
        if (state.routeT > 0.015) {
          state.routeT -= 0.0045;
        } else {
          state.routeT = 0;
          state.returning = false;
          state.patrolling = false;
          toggleRouteBtn.querySelector("span").textContent = "Resume Route";
          missionBadge.textContent = "At Diver Point";
          showToast("Aqua Kinza arrived at Diver Support Point");
        }
      } else {
        state.routeT = (state.routeT + 0.0016) % 1;
      }
    }

    const pos = getPosOnLoop(state.routeT, w, h);
    state.zone = pos.zone;
    sonarCoords.textContent = `ZONE: ${pos.zone} · 24.48°N 54.37°E`;

    // Draw Aqua Kinza AUV Shark blip
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(pos.angle);

    // Glow halo
    const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 20);
    halo.addColorStop(0, "rgba(0, 229, 255, 0.55)");
    halo.addColorStop(1, "rgba(0, 229, 255, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();

    // Sleek shark silhouette arrow
    ctx.fillStyle = "#00E5FF";
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(-9, -7);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-9, 7);
    ctx.closePath();
    ctx.fill();

    ctx.restore();

    requestAnimationFrame(draw);
  }

  requestAnimationFrame(draw);
})();
