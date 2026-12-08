/* ============================================================
   AquaScout Dashboard — Power ON, Overview, Past Routes & Logs
   ============================================================ */

(function () {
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

  // Tab switching helper
  const tabBtns = document.querySelectorAll(".tab-btn");
  const tabPanels = document.querySelectorAll(".tab-panel");

  function switchTab(target) {
    tabBtns.forEach((b) => {
      const active = b.dataset.tab === target;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", active ? "true" : "false");
    });
    tabPanels.forEach((p) => {
      p.classList.toggle("active", p.id === `tab-${target}`);
    });
    if (target === "routes") {
      setTimeout(() => window.dispatchEvent(new Event("resize")), 20);
    }
  }

  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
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
  // Corner ON Button + Overview State
  // ============================================================
  const powerBtn = document.getElementById("powerBtn");
  const powerBtnLabel = document.getElementById("powerBtnLabel");
  const overviewTabBtn = document.getElementById("overviewTabBtn");
  const powerDot = document.getElementById("powerDot");
  const powerBannerTitle = document.getElementById("powerBannerTitle");
  const powerBannerSub = document.getElementById("powerBannerSub");
  const overviewModeTag = document.getElementById("overviewModeTag");
  const overviewSector = document.getElementById("overviewSector");
  const diveTimerEl = document.getElementById("diveTimer");

  const valDepth = document.getElementById("valDepth");
  const valPressure = document.getElementById("valPressure");
  const valTemp = document.getElementById("valTemp");
  const valClarity = document.getElementById("valClarity");
  const valTurbidity = document.getElementById("valTurbidity");
  const valBattery = document.getElementById("valBattery");
  const sonarCoords = document.getElementById("sonarCoords");

  const state = {
    poweredOn: false,
    secondsActive: 0,
    depth: 14.2,
    temp: 26.8,
    clarity: 92,
    battery: 94,
    replaying: true,
    routeIndex: 0,
    routeT: 0.1,
    zone: "OYSTER BED ALPHA"
  };

  function updatePowerUI() {
    powerBtn.classList.toggle("is-on", state.poweredOn);
    powerBtnLabel.textContent = state.poweredOn ? "ON · Active" : "ON";
    overviewTabBtn.classList.toggle("hidden", !state.poweredOn);
    powerDot.classList.toggle("active", state.poweredOn);
    powerBannerTitle.textContent = state.poweredOn ? "Aqua Kinza · Active" : "Aqua Kinza · Standby";
    powerBannerSub.textContent = state.poweredOn
      ? "Live sensors streaming · Non-invasive pearl-oyster habitat observation."
      : "Tap the ON button in the top corner to activate live sensors.";
    overviewModeTag.textContent = state.poweredOn ? "Live Telemetry" : "Standby";
  }

  let powerCountdownTimer = null;
  let isStarting = false;

  powerBtn.addEventListener("click", () => {
    if (isStarting) return;

    if (!state.poweredOn) {
      // Wait 5 seconds before actually powering ON
      isStarting = true;
      powerBtn.disabled = true;
      let remaining = 5;
      powerBtnLabel.textContent = `Starting ${remaining}s...`;
      showToast("Powering on Aqua Kinza in 5 seconds...");

      powerCountdownTimer = setInterval(() => {
        remaining -= 1;
        if (remaining > 0) {
          powerBtnLabel.textContent = `Starting ${remaining}s...`;
        } else {
          clearInterval(powerCountdownTimer);
          isStarting = false;
          powerBtn.disabled = false;
          state.poweredOn = true;
          updatePowerUI();
          switchTab("telemetry");
          showToast("Aqua Kinza is ON — showing Overview");
        }
      }, 1000);
    } else {
      state.poweredOn = false;
      updatePowerUI();
      switchTab("about");
      showToast("Aqua Kinza turned OFF");
    }
  });

  // Live sensor & dive timer tick
  setInterval(() => {
    if (state.poweredOn) {
      state.secondsActive += 1;
      const mins = String(Math.floor(state.secondsActive / 60)).padStart(2, "0");
      const secs = String(state.secondsActive % 60).padStart(2, "0");
      diveTimerEl.textContent = `${mins}:${secs}`;

      state.depth = +(13.4 + Math.sin(Date.now() / 4200) * 1.3).toFixed(1);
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
    overviewSector.textContent = `${state.zone} · 24.48°N 54.37°E`;
  }, 1000);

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
      time: "Yesterday · 15:18",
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

  function addLogEntry(note) {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const logs = getLogs();
    logs.unshift({
      zone: state.zone,
      time: `Just now · ${hh}:${mm}`,
      depth: `${state.depth.toFixed(1)} m`,
      temp: `${state.temp.toFixed(1)} °C`,
      clarity: `${state.clarity}%`,
      note
    });
    saveLogs(logs.slice(0, 25));
    renderLogs();
  }

  document.getElementById("captureBtn").addEventListener("click", () => {
    addLogEntry("Habitat photo captured by Aqua Kinza · Stored for marine conservation researchers.");
    showToast(`Habitat photo captured at ${state.depth.toFixed(1)} m`);
  });

  document.getElementById("logSnapshotBtn").addEventListener("click", () => {
    addLogEntry("Sensor snapshot recorded (depth, temperature, water clarity).");
    showToast("Sensor snapshot saved to Survey Log");
  });

  document.getElementById("returnDiverBtn").addEventListener("click", () => {
    showToast("Aqua Kinza navigating back to diver support point");
  });

  document.getElementById("exportLogsBtn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify({ auv: "Aqua Kinza", observations: getLogs() }, null, 2)], {
      type: "application/json"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "aqua-kinza-survey-log.json";
    a.click();
    URL.revokeObjectURL(url);
    showToast("Survey log exported as JSON");
  });

  // ============================================================
  // Past Routes Tab — Multi-Route Replay Canvas
  // ============================================================
  const pastRoutes = [
    {
      name: "Oyster Bed Alpha · 1.4 km · 34 min",
      depthRange: "14.2 m avg · 16.8 m max",
      stats: "92% Clear · 1.4 NTU",
      ph: "8.1",
      phNote: "Healthy alkaline",
      salinity: "40.2",
      oxygen: "6.8",
      temp: "26.7",
      habitat: "Healthy · Dense pearl-oyster bed",
      photos: "18 photos · Safe visibility for divers",
      waypoints: [
        { x: 0.16, y: 0.72, name: "DIVER SUPPORT", color: "#F5D08A" },
        { x: 0.32, y: 0.34, name: "OYSTER BED ALPHA", color: "#2DD4BF" },
        { x: 0.62, y: 0.28, name: "REEF CORRIDOR", color: "#38BDF8" },
        { x: 0.82, y: 0.62, name: "OYSTER BED BETA", color: "#2DD4BF" },
        { x: 0.52, y: 0.78, name: "CONSERVATION ZONE", color: "#38BDF8" }
      ]
    },
    {
      name: "Reef Corridor North · 1.1 km · 26 min",
      depthRange: "12.8 m avg · 15.1 m max",
      stats: "91% Clear · 1.6 NTU",
      ph: "8.2",
      phNote: "Optimal calcification",
      salinity: "39.8",
      oxygen: "7.1",
      temp: "26.9",
      habitat: "Stable · Active marine life nearby",
      photos: "12 photos · Calm current for divers",
      waypoints: [
        { x: 0.18, y: 0.65, name: "LAUNCH BUOY", color: "#F5D08A" },
        { x: 0.42, y: 0.26, name: "NORTH REEF", color: "#38BDF8" },
        { x: 0.76, y: 0.34, name: "CORAL EDGE", color: "#2DD4BF" },
        { x: 0.68, y: 0.74, name: "RETURN POINT", color: "#38BDF8" }
      ]
    },
    {
      name: "Abu Dhabi Pearl Bed · 1.9 km · 45 min",
      depthRange: "15.6 m avg · 18.4 m max",
      stats: "89% Clear · 1.9 NTU",
      ph: "8.0",
      phNote: "Normal seawater",
      salinity: "40.6",
      oxygen: "6.5",
      temp: "26.4",
      habitat: "Protected · EAD restoration sector",
      photos: "24 photos · Logged for EAD researchers",
      waypoints: [
        { x: 0.14, y: 0.54, name: "DIVER BOAT", color: "#F5D08A" },
        { x: 0.34, y: 0.24, name: "WEST OYSTER BED", color: "#2DD4BF" },
        { x: 0.58, y: 0.46, name: "DEEP CHANNEL", color: "#38BDF8" },
        { x: 0.84, y: 0.32, name: "EAST HABITAT", color: "#2DD4BF" },
        { x: 0.72, y: 0.78, name: "EAD MONITOR POINT", color: "#38BDF8" }
      ]
    }
  ];

  const routePills = document.querySelectorAll(".route-pill");
  const routeSummaryName = document.getElementById("routeSummaryName");
  const routeDepthRange = document.getElementById("routeDepthRange");
  const routeSummaryStats = document.getElementById("routeSummaryStats");
  const routeHabitat = document.getElementById("routeHabitat");
  const routePhotos = document.getElementById("routePhotos");
  const routePh = document.getElementById("routePh");
  const routePhNote = document.getElementById("routePhNote");
  const routeSalinity = document.getElementById("routeSalinity");
  const routeOxygen = document.getElementById("routeOxygen");
  const routeTemp = document.getElementById("routeTemp");
  const missionBadge = document.getElementById("missionBadge");
  const toggleRouteBtn = document.getElementById("toggleRouteBtn");
  const restartRouteBtn = document.getElementById("restartRouteBtn");

  routePills.forEach((pill) => {
    pill.addEventListener("click", () => {
      state.routeIndex = Number(pill.dataset.route);
      state.routeT = 0;
      routePills.forEach((p) => p.classList.toggle("active", p === pill));
      const r = pastRoutes[state.routeIndex];
      routeSummaryName.textContent = r.name;
      routeDepthRange.textContent = r.depthRange;
      routeSummaryStats.textContent = r.stats;
      routeHabitat.textContent = r.habitat;
      routePhotos.textContent = r.photos;
      routePh.textContent = r.ph;
      routePhNote.textContent = r.phNote;
      routeSalinity.textContent = r.salinity;
      routeOxygen.textContent = r.oxygen;
      routeTemp.textContent = r.temp;
    });
  });

  toggleRouteBtn.addEventListener("click", () => {
    state.replaying = !state.replaying;
    toggleRouteBtn.querySelector("span").textContent = state.replaying ? "Pause Replay" : "Resume Replay";
    missionBadge.textContent = state.replaying ? "Replaying Route" : "Paused";
  });

  restartRouteBtn.addEventListener("click", () => {
    state.routeT = 0;
    state.replaying = true;
    toggleRouteBtn.querySelector("span").textContent = "Pause Replay";
    missionBadge.textContent = "Replaying Route";
  });

  const canvas = document.getElementById("routeCanvas");
  const ctx = canvas.getContext("2d");

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  function getPosOnLoop(waypoints, t, w, h) {
    const n = waypoints.length;
    const scaled = (((t % 1) + 1) % 1) * n;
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

    if (w > 0 && h > 0) {
      const waypoints = pastRoutes[state.routeIndex].waypoints;
      ctx.clearRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.52;
      ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
      ctx.lineWidth = 1;
      [55, 110, 165, 220].forEach((r) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      });

      sweepAngle += 0.012;
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 220);
      grad.addColorStop(0, "rgba(56, 189, 248, 0.12)");
      grad.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, 220, sweepAngle, sweepAngle + 0.4);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = "rgba(147, 197, 253, 0.55)";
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

      waypoints.forEach((pt) => {
        const px = pt.x * w;
        const py = pt.y * h;
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fillStyle = pt.color;
        ctx.fill();

        ctx.font = "600 10px -apple-system, BlinkMacSystemFont, sans-serif";
        ctx.fillStyle = "rgba(240, 249, 255, 0.85)";
        ctx.fillText(pt.name, px + 9, py + 3);
      });

      if (state.replaying) {
        state.routeT = (state.routeT + 0.0016) % 1;
      }

      const pos = getPosOnLoop(waypoints, state.routeT, w, h);
      state.zone = pos.zone;
      sonarCoords.textContent = `${pos.zone} · 24.48°N 54.37°E`;

      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.rotate(pos.angle);
      ctx.fillStyle = "#38BDF8";
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(-9, -7);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-9, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    requestAnimationFrame(draw);
  }

  requestAnimationFrame(draw);
})();
