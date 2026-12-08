/* ============================================================
   AquaScout Dashboard — Power ON, Reef Hazard, Visual Camera,
   Past Routes (Sonar/Camera), ROI Calculator & Booth QR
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

  // Tab switching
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
  // Booth QR Modal
  // ============================================================
  const qrModal = document.getElementById("qrModal");
  const openQr = () => qrModal.classList.add("open");
  const closeQr = () => qrModal.classList.remove("open");

  document.getElementById("qrBtn").addEventListener("click", openQr);
  document.getElementById("qrCloseBtn").addEventListener("click", closeQr);
  document.getElementById("qrDoneBtn").addEventListener("click", closeQr);
  qrModal.addEventListener("click", (e) => {
    if (e.target === qrModal) closeQr();
  });

  document.getElementById("copyUrlBtn").addEventListener("click", () => {
    const url = "https://aquascout-pwa-production.up.railway.app";
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(() => showToast("Live link copied to clipboard"));
    } else {
      showToast(url);
    }
  });

  // ============================================================
  // Corner ON Button (5s Delay) + Live Telemetry State
  // ============================================================
  const powerBtn = document.getElementById("powerBtn");
  const powerBtnLabel = document.getElementById("powerBtnLabel");
  const overviewTabBtn = document.getElementById("overviewTabBtn");
  const powerDot = document.getElementById("powerDot");
  const powerBannerTitle = document.getElementById("powerBannerTitle");
  const powerBannerSub = document.getElementById("powerBannerSub");
  const overviewModeTag = document.getElementById("overviewModeTag");
  const overviewSector = document.getElementById("overviewSector");
  const habitatSafetyVal = document.getElementById("habitatSafetyVal");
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
    depthOffset: 0,
    clarityOffset: 0,
    temp: 26.8,
    clarity: 92,
    battery: 94,
    replaying: true,
    routeView: "sonar", // "sonar" | "camera"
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

  function renderTelemetry() {
    const shownDepth = +(state.depth + state.depthOffset).toFixed(1);
    const shownClarity = Math.max(60, Math.min(99, state.clarity + state.clarityOffset));
    const pressure = (1 + shownDepth * 0.1).toFixed(2);
    const ntu = (1.1 + (100 - shownClarity) * 0.05).toFixed(1);

    valDepth.textContent = shownDepth.toFixed(1);
    valPressure.textContent = `Pressure: ${pressure} atm`;
    valTemp.textContent = state.temp.toFixed(1);
    valClarity.textContent = String(shownClarity);
    valTurbidity.textContent = `${ntu} NTU · ${shownClarity >= 88 ? "Clear" : "Sediment Plume"}`;
    valBattery.textContent = String(state.battery);
    overviewSector.textContent = `${state.zone} · 24.48°N 54.37°E`;
  }

  setInterval(() => {
    if (state.poweredOn) {
      state.secondsActive += 1;
      const mins = String(Math.floor(state.secondsActive / 60)).padStart(2, "0");
      const secs = String(state.secondsActive % 60).padStart(2, "0");
      diveTimerEl.textContent = `${mins}:${secs}`;

      state.depth = +(13.4 + Math.sin(Date.now() / 4200) * 1.1).toFixed(1);
      state.temp = +(26.6 + Math.cos(Date.now() / 7500) * 0.3).toFixed(1);
      state.clarity = Math.round(90 + Math.sin(Date.now() / 6000) * 4);
    }
    renderTelemetry();
  }, 1000);

  // ============================================================
  // 1. Live "Simulate Reef Hazard" / AI Obstacle Avoidance
  // ============================================================
  const hazardBtn = document.getElementById("hazardBtn");
  const hazardBanner = document.getElementById("hazardBanner");
  const hazardTitle = document.getElementById("hazardTitle");
  const hazardSub = document.getElementById("hazardSub");
  const hazardBadge = document.getElementById("hazardBadge");
  let hazardRunning = false;

  hazardBtn.addEventListener("click", () => {
    if (hazardRunning) return;
    hazardRunning = true;
    hazardBtn.disabled = true;

    // Phase 1: Obstacle Detected
    hazardBanner.classList.remove("resolved");
    hazardBanner.classList.add("visible");
    hazardTitle.textContent = "Coral Wall Detected at 1.2m — AI Rerouting +0.5m";
    hazardSub.textContent = "Front sonar triggered · Adjusting buoyancy upward to protect reef";
    hazardBadge.textContent = "AI Avoiding";
    hazardBadge.style.background = "#fee2e2";
    hazardBadge.style.color = "#b91c1c";

    state.depthOffset = -0.5;
    state.clarityOffset = -7;
    habitatSafetyVal.textContent = "AI Rerouting +0.5m (Coral Clearance)";
    habitatSafetyVal.style.color = "#b91c1c";
    overviewModeTag.textContent = "Obstacle Avoidance";
    renderTelemetry();

    // Phase 2: Clearing obstacle
    setTimeout(() => {
      hazardTitle.textContent = "Autonomous Ascent Complete — Clearing Reef Shelf";
      hazardSub.textContent = "Maintaining 1.8m safe margin above pearl-oyster habitat";
      hazardBadge.textContent = "Clearing";
      state.depthOffset = -0.7;
      state.clarityOffset = -3;
      renderTelemetry();
    }, 1800);

    // Phase 3: Cleared safely
    setTimeout(() => {
      hazardBanner.classList.add("resolved");
      hazardTitle.textContent = "Reef Hazard Cleared — Resuming Safe Course";
      hazardSub.textContent = "Zero reef contact · Avoidance maneuver logged for researchers";
      hazardBadge.textContent = "Cleared";
      hazardBadge.style.background = "#dcfce7";
      hazardBadge.style.color = "#15803d";

      state.depthOffset = 0;
      state.clarityOffset = 0;
      habitatSafetyVal.textContent = "Non-Invasive · Safe Distance";
      habitatSafetyVal.style.color = "";
      overviewModeTag.textContent = state.poweredOn ? "Live Telemetry" : "Standby";
      renderTelemetry();

      addLogEntry(
        "AI Obstacle Avoidance: Coral wall detected at 1.2m — autonomously rerouted +0.5m with zero reef contact.",
        generateHabitatSnapshot(state.zone, state.depth, state.clarity, 96, "Reef Cleared · +0.5m Margin")
      );
      showToast("AI avoidance complete — reef cleared safely");
    }, 3600);

    setTimeout(() => {
      hazardBanner.classList.remove("visible", "resolved");
      hazardRunning = false;
      hazardBtn.disabled = false;
    }, 6200);
  });

  // ============================================================
  // 2. Visual Habitat Camera Generator + Modal + Survey Log
  // ============================================================
  function generateHabitatSnapshot(zone, depthVal, clarityVal, healthPct, customLabel) {
    const c = document.createElement("canvas");
    c.width = 480;
    c.height = 300;
    const g = c.getContext("2d");

    // Realistic underwater turquoise-to-navy seabed gradient
    const bg = g.createLinearGradient(0, 0, 0, 300);
    bg.addColorStop(0, "#124e70");
    bg.addColorStop(0.55, "#0c3452");
    bg.addColorStop(1, "#082036");
    g.fillStyle = bg;
    g.fillRect(0, 0, 480, 300);

    // Subtle sunlight shafts from surface
    for (let i = 0; i < 4; i++) {
      const rx = 50 + i * 115;
      const ray = g.createLinearGradient(rx, 0, rx + 40, 220);
      ray.addColorStop(0, "rgba(186, 230, 253, 0.16)");
      ray.addColorStop(1, "rgba(186, 230, 253, 0)");
      g.fillStyle = ray;
      g.beginPath();
      g.moveTo(rx, 0);
      g.lineTo(rx + 46, 0);
      g.lineTo(rx + 92, 230);
      g.lineTo(rx + 20, 230);
      g.closePath();
      g.fill();
    }

    // Sandy Arabian Gulf seafloor contour
    g.fillStyle = "#1a3b52";
    g.beginPath();
    g.moveTo(0, 215);
    g.quadraticCurveTo(140, 185, 270, 210);
    g.quadraticCurveTo(380, 230, 480, 198);
    g.lineTo(480, 300);
    g.lineTo(0, 300);
    g.closePath();
    g.fill();

    // Reef shelf & pearl-oyster cluster shapes
    const seed = Math.round((depthVal * 10 + clarityVal) % 30);
    for (let i = 0; i < 14; i++) {
      const ox = 115 + ((i * 23 + seed * 7) % 230);
      const oy = 185 + ((i * 19 + seed * 3) % 68);
      const rx = 14 + (i % 4) * 4;
      const ry = 8 + (i % 3) * 3;
      g.fillStyle = i % 3 === 0 ? "#4c6d82" : i % 2 === 0 ? "#38576d" : "#617c8c";
      g.beginPath();
      g.ellipse(ox, oy, rx, ry, (i % 5) * 0.2 - 0.4, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "rgba(226, 242, 255, 0.28)";
      g.lineWidth = 1;
      g.stroke();
    }

    // Floating marine particles
    g.fillStyle = "rgba(224, 242, 254, 0.35)";
    for (let i = 0; i < 24; i++) {
      g.beginPath();
      g.arc((i * 47 + seed * 11) % 470, (i * 31 + seed * 5) % 240, 1.3, 0, Math.PI * 2);
      g.fill();
    }

    // AI Overlay Bounding Box around Oyster Cluster
    const bx = 98;
    const by = 148;
    const bw = 278;
    const bh = 114;
    g.strokeStyle = "#22c55e";
    g.lineWidth = 2;
    g.strokeRect(bx, by, bw, bh);

    // Label pill above AI box
    const labelText = customLabel || `Oyster Cluster Health: ${healthPct}% · Safe for Diver Descent`;
    g.font = "600 11.5px -apple-system, BlinkMacSystemFont, sans-serif";
    const tw = g.measureText(labelText).width;
    g.fillStyle = "rgba(21, 128, 61, 0.92)";
    g.fillRect(bx, by - 24, tw + 16, 22);
    g.fillStyle = "#ffffff";
    g.fillText(labelText, bx + 8, by - 9);

    // Top-left Camera HUD
    g.fillStyle = "rgba(15, 23, 42, 0.72)";
    g.fillRect(12, 12, 225, 24);
    g.fillStyle = "#e2f1ff";
    g.font = "600 11px ui-monospace, monospace";
    g.fillText(`AQUA KINZA CAM · ${zone}`, 20, 28);

    // Bottom-right Depth/Clarity HUD
    g.fillStyle = "rgba(15, 23, 42, 0.72)";
    g.fillRect(318, 12, 150, 24);
    g.fillStyle = "#bae6fd";
    g.fillText(`${Number(depthVal).toFixed(1)}m · Clarity ${clarityVal}%`, 326, 28);

    return c.toDataURL("image/png");
  }

  const photoModal = document.getElementById("photoModal");
  const photoPreviewImg = document.getElementById("photoPreviewImg");
  const photoMetaRow = document.getElementById("photoMetaRow");
  const closePhotoModal = () => photoModal.classList.remove("open");

  document.getElementById("photoCloseBtn").addEventListener("click", closePhotoModal);
  document.getElementById("photoDoneBtn").addEventListener("click", closePhotoModal);
  document.getElementById("photoViewLogBtn").addEventListener("click", () => {
    closePhotoModal();
    switchTab("logs");
  });
  photoModal.addEventListener("click", (e) => {
    if (e.target === photoModal) closePhotoModal();
  });

  // Research Observation Log with Thumbnails
  const STORAGE_KEY = "aquascout_research_logs_v2";
  const defaultLogs = [
    {
      zone: "Oyster Bed Alpha · Sector B",
      time: "Today · 09:42",
      depth: "14.1 m",
      temp: "26.7 °C",
      clarity: "93%",
      note: "Healthy pearl-oyster cluster observed (94% health). Safe for diver descent.",
      thumb: generateHabitatSnapshot("OYSTER BED ALPHA", 14.1, 93, 94)
    },
    {
      zone: "Reef Corridor · North",
      time: "Yesterday · 15:18",
      depth: "12.8 m",
      temp: "26.9 °C",
      clarity: "91%",
      note: "Clear visibility for diver support. Stable sea-floor temperature logged for EAD study.",
      thumb: generateHabitatSnapshot("REEF CORRIDOR", 12.8, 91, 91)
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
        (entry, idx) => `
      <div class="log-item">
        <div class="log-item-row">
          ${entry.thumb ? `<img class="log-thumb" data-log-idx="${idx}" src="${entry.thumb}" alt="Habitat scan thumbnail" />` : ""}
          <div class="log-body">
            <div class="log-item-head">
              <span class="log-zone">${entry.zone}</span>
              <span class="log-time">${entry.time}</span>
            </div>
            <div class="log-metrics">Depth: ${entry.depth} · Temp: ${entry.temp} · Clarity: ${entry.clarity}</div>
            <div class="log-note">${entry.note}</div>
          </div>
        </div>
      </div>`
      )
      .join("");

    logListEl.querySelectorAll(".log-thumb").forEach((img) => {
      img.addEventListener("click", () => {
        const item = getLogs()[Number(img.dataset.logIdx)];
        if (!item || !item.thumb) return;
        photoPreviewImg.src = item.thumb;
        photoMetaRow.innerHTML = `<span><strong>${item.zone}</strong></span><span>${item.depth} · ${item.temp} · Clarity ${item.clarity}</span>`;
        photoModal.classList.add("open");
      });
    });
  }
  renderLogs();

  function addLogEntry(note, thumbUrl) {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const logs = getLogs();
    logs.unshift({
      zone: state.zone,
      time: `Just now · ${hh}:${mm}`,
      depth: `${(state.depth + state.depthOffset).toFixed(1)} m`,
      temp: `${state.temp.toFixed(1)} °C`,
      clarity: `${state.clarity}%`,
      note,
      thumb: thumbUrl || ""
    });
    saveLogs(logs.slice(0, 15));
    renderLogs();
  }

  document.getElementById("captureBtn").addEventListener("click", () => {
    const health = 92 + Math.floor(Math.random() * 6);
    const snap = generateHabitatSnapshot(state.zone, state.depth + state.depthOffset, state.clarity, health);
    addLogEntry(`Habitat photo captured — Oyster Cluster Health: ${health}% · Safe for Diver Descent.`, snap);

    photoPreviewImg.src = snap;
    photoMetaRow.innerHTML = `<span><strong>${state.zone}</strong> · Health ${health}%</span><span>${(state.depth + state.depthOffset).toFixed(1)} m · ${state.temp.toFixed(1)} °C · Clarity ${state.clarity}%</span>`;
    photoModal.classList.add("open");
    showToast("Habitat photo captured & added to Survey Log");
  });

  document.getElementById("logSnapshotBtn").addEventListener("click", () => {
    addLogEntry("Sensor snapshot recorded (depth, temperature, water clarity).");
    showToast("Sensor snapshot saved to Survey Log");
  });

  document.getElementById("returnDiverBtn").addEventListener("click", () => {
    showToast("Aqua Kinza navigating back to diver support point");
  });

  document.getElementById("exportLogsBtn").addEventListener("click", () => {
    const cleanLogs = getLogs().map(({ thumb, ...rest }) => rest);
    const blob = new Blob([JSON.stringify({ auv: "Aqua Kinza", observations: cleanLogs }, null, 2)], {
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
  // 3. Interactive Package & ROI Calculator (Pricing Tab)
  // ============================================================
  const pkgBasicBtn = document.getElementById("pkgBasicBtn");
  const pkgProBtn = document.getElementById("pkgProBtn");
  const calcDivesSlider = document.getElementById("calcDivesSlider");
  const calcDivesLabel = document.getElementById("calcDivesLabel");
  const calcMaintCheck = document.getElementById("calcMaintCheck");
  const calcDataCheck = document.getElementById("calcDataCheck");

  const roiTotalUsd = document.getElementById("roiTotalUsd");
  const roiTotalAed = document.getElementById("roiTotalAed");
  const roiHoursSaved = document.getElementById("roiHoursSaved");
  const roiRiskCut = document.getElementById("roiRiskCut");
  const roiRiskNote = document.getElementById("roiRiskNote");
  const roiSavingsUsd = document.getElementById("roiSavingsUsd");
  const roiSavingsAed = document.getElementById("roiSavingsAed");

  let selectedPkg = "basic";

  function fmtNum(n) {
    return n.toLocaleString("en-US");
  }

  function updateROI() {
    const divesPerMonth = Number(calcDivesSlider.value);
    calcDivesLabel.textContent = `${divesPerMonth} dives / month`;

    const hwCost = selectedPkg === "pro" ? 22000 : 15000;
    const maintCost = calcMaintCheck.checked ? 2000 : 0;
    const dataCost = calcDataCheck.checked ? 5000 : 0;
    const totalUsd = hwCost + maintCost + dataCost;
    const totalAed = Math.round(totalUsd * 3.67);

    // Survey hours saved per dive (1.5h Basic, 2.2h Pro with Side-Scan Sonar & eDNA)
    const hrsPerDive = selectedPkg === "pro" ? 2.2 : 1.5;
    const annualHours = Math.round(divesPerMonth * 12 * hrsPerDive);

    // Diver risk reduction & boat charter cost saved (~$250 Basic / $340 Pro per dive)
    const riskPct = selectedPkg === "pro" ? 84 : 62;
    const savingsPerDive = selectedPkg === "pro" ? 340 : 250;
    const annualSavingsUsd = divesPerMonth * 12 * savingsPerDive;
    const annualSavingsAed = Math.round(annualSavingsUsd * 3.67);

    roiTotalUsd.textContent = `$${fmtNum(totalUsd)}`;
    roiTotalAed.textContent = `~${fmtNum(totalAed)} AED`;
    roiHoursSaved.textContent = `${fmtNum(annualHours)} hrs`;
    roiRiskCut.textContent = `${riskPct}%`;
    roiRiskNote.textContent = selectedPkg === "pro" ? "Side-Scan Sonar + eDNA pre-scan" : "Pre-dive visual scouting";
    roiSavingsUsd.textContent = `$${fmtNum(annualSavingsUsd)}/yr`;
    roiSavingsAed.textContent = `~${fmtNum(annualSavingsAed)} AED/yr`;
  }

  pkgBasicBtn.addEventListener("click", () => {
    selectedPkg = "basic";
    pkgBasicBtn.classList.add("active");
    pkgProBtn.classList.remove("active");
    updateROI();
  });

  pkgProBtn.addEventListener("click", () => {
    selectedPkg = "pro";
    pkgProBtn.classList.add("active");
    pkgBasicBtn.classList.remove("active");
    updateROI();
  });

  calcDivesSlider.addEventListener("input", updateROI);
  calcMaintCheck.addEventListener("change", updateROI);
  calcDataCheck.addEventListener("change", updateROI);
  updateROI();

  // ============================================================
  // 4. Past Routes Tab — Side-Scan Sonar + Habitat Camera Toggle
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
  const viewSonarBtn = document.getElementById("viewSonarBtn");
  const viewCameraBtn = document.getElementById("viewCameraBtn");

  viewSonarBtn.addEventListener("click", () => {
    state.routeView = "sonar";
    viewSonarBtn.classList.add("active");
    viewCameraBtn.classList.remove("active");
  });

  viewCameraBtn.addEventListener("click", () => {
    state.routeView = "camera";
    viewCameraBtn.classList.add("active");
    viewSonarBtn.classList.remove("active");
  });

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
  let camScroll = 0;

  function drawCameraView(w, h, route) {
    if (state.replaying) camScroll += 0.65;

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#124e70");
    bg.addColorStop(0.55, "#0b324f");
    bg.addColorStop(1, "#071d32");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Drifting light shafts
    for (let i = 0; i < 4; i++) {
      const rx = ((i * (w / 3.2) - camScroll * 0.4) % (w + 120) + (w + 120)) % (w + 120) - 60;
      const ray = ctx.createLinearGradient(rx, 0, rx + 35, h * 0.78);
      ray.addColorStop(0, "rgba(186, 230, 253, 0.14)");
      ray.addColorStop(1, "rgba(186, 230, 253, 0)");
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + 42, 0);
      ctx.lineTo(rx + 85, h * 0.78);
      ctx.lineTo(rx + 18, h * 0.78);
      ctx.closePath();
      ctx.fill();
    }

    // Moving seabed silhouette
    ctx.fillStyle = "#193a50";
    ctx.beginPath();
    ctx.moveTo(0, h * 0.74);
    for (let x = 0; x <= w; x += 24) {
      const y = h * 0.74 + Math.sin((x + camScroll * 1.4) * 0.018) * 10;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Gliding oyster clusters
    for (let i = 0; i < 10; i++) {
      const ox = ((i * 95 - camScroll * 1.6) % (w + 90) + (w + 90)) % (w + 90) - 45;
      const oy = h * 0.76 + (i % 3) * 14;
      ctx.fillStyle = i % 2 === 0 ? "#4a6c82" : "#3a5a70";
      ctx.beginPath();
      ctx.ellipse(ox, oy, 18, 9, 0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Live AI detection box
    const bx = w * 0.24;
    const by = h * 0.56;
    const bw = Math.min(260, w * 0.48);
    const bh = h * 0.32;
    ctx.strokeStyle = "#22c55e";
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);

    const tag = `Oyster Cluster Health: 94% · pH ${route.ph}`;
    ctx.font = "600 11px -apple-system, BlinkMacSystemFont, sans-serif";
    const tw = ctx.measureText(tag).width;
    ctx.fillStyle = "rgba(21, 128, 61, 0.9)";
    ctx.fillRect(bx, by - 22, tw + 14, 20);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(tag, bx + 7, by - 8);
  }

  function draw() {
    const rect = canvas.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;

    if (w > 0 && h > 0) {
      const route = pastRoutes[state.routeIndex];
      const waypoints = route.waypoints;
      if (state.replaying) {
        state.routeT = (state.routeT + 0.0016) % 1;
      }
      const pos = getPosOnLoop(waypoints, state.routeT, w, h);
      state.zone = pos.zone;
      sonarCoords.textContent =
        state.routeView === "camera"
          ? `LIVE CAM · ${pos.zone} · pH ${route.ph}`
          : `SONAR · ${pos.zone} · 24.48°N 54.37°E`;

      if (state.routeView === "camera") {
        drawCameraView(w, h, route);
      } else {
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
        grad.addColorStop(0, "rgba(56, 189, 248, 0.14)");
        grad.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, 220, sweepAngle, sweepAngle + 0.42);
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
    }

    requestAnimationFrame(draw);
  }

  requestAnimationFrame(draw);
})();
