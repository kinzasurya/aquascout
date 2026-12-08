/* ============================================================
   AquaScout Dashboard — Visual Hazard Simulator (4 Scenarios),
   Past Routes w/ Incidents, Visual Camera/Sonar, ROI & Booth QR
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
    window.location.href = "/connect.html?view=connect";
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
    if (target === "routes" || target === "telemetry") {
      setTimeout(() => window.dispatchEvent(new Event("resize")), 25);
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
  const buoyancyVal = document.getElementById("buoyancyVal");
  const cameraModeVal = document.getElementById("cameraModeVal");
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
    routeView: "sonar",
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
    const shownClarity = Math.max(52, Math.min(99, state.clarity + state.clarityOffset));
    const pressure = (1 + shownDepth * 0.1).toFixed(2);
    const ntu = (1.1 + (100 - shownClarity) * 0.08).toFixed(1);

    valDepth.textContent = shownDepth.toFixed(1);
    valPressure.textContent = `Pressure: ${pressure} atm`;
    valTemp.textContent = state.temp.toFixed(1);
    valClarity.textContent = String(shownClarity);
    valTurbidity.textContent = `${ntu} NTU · ${shownClarity >= 85 ? "Clear" : "Low Visibility"}`;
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
  // 1. Live Visual Autonomous Hazard Simulation (#simCanvas)
  // ============================================================
  const simCanvas = document.getElementById("simCanvas");
  const simCtx = simCanvas.getContext("2d");
  const simStatusTag = document.getElementById("simStatusTag");
  const simHudBadge = document.getElementById("simHudBadge");
  const simHudRight = document.getElementById("simHudRight");
  const simSideBtn = document.getElementById("simSideBtn");
  const simPovBtn = document.getElementById("simPovBtn");
  const simBtns = document.querySelectorAll(".sim-trigger-btn");

  const hazardBanner = document.getElementById("hazardBanner");
  const hazardTitle = document.getElementById("hazardTitle");
  const hazardSub = document.getElementById("hazardSub");
  const hazardBadge = document.getElementById("hazardBadge");

  const sim = {
    viewMode: "side", // "side" | "pov"
    activeHazard: null, // null | "coral" | "current" | "net" | "sediment"
    startTime: 0,
    durationMs: 5600,
    scroll: 0,
    auvY: 0,
    auvPitch: 0,
    sonarPing: 0
  };

  simSideBtn.addEventListener("click", () => {
    sim.viewMode = "side";
    simSideBtn.classList.add("active");
    simPovBtn.classList.remove("active");
    simHudRight.textContent = "Side-Profile View";
  });

  simPovBtn.addEventListener("click", () => {
    sim.viewMode = "pov";
    simPovBtn.classList.add("active");
    simSideBtn.classList.remove("active");
    simHudRight.textContent = "Shark Front Camera (POV)";
  });

  const hazardConfigs = {
    coral: {
      title: "Coral Wall Detected at 1.2m — AI Rerouting +0.6m",
      sub: "Front sonar locked onto reef shelf · Autonomous buoyancy ascent active",
      clearedTitle: "Coral Wall Cleared — Resuming Safe Course",
      clearedSub: "Maintained 1.8m clearance above reef · Zero habitat disturbance",
      hud: "AVOIDANCE: CORAL WALL 1.2m · ASCENDING +0.6m",
      buoyancy: "Ascending (+0.6m Clearance)",
      camera: "Optical Tracking · Reef Mapped",
      safety: "AI Rerouting +0.6m (Coral Wall)",
      depthOff: -0.6,
      clarityOff: -5,
      logNote: "AI Avoidance: Coral wall detected at 1.2m — ascended +0.6m cleanly with zero reef contact.",
      snapLabel: "Coral Wall Cleared · +0.6m Margin"
    },
    current: {
      title: "Strong Cross-Current (2.4 kt) — Stabilizing Thrusters",
      sub: "Side-drift detected in Gulf channel · Counter-thrust & trim engaged",
      clearedTitle: "Current Stabilized — Holding Pre-Programmed Track",
      clearedSub: "Lateral drift kept under 0.1m · Safe diver escort maintained",
      hud: "STABILIZING: 2.4 kt CURRENT · THRUSTERS 78%",
      buoyancy: "Active Trim · Holding Depth",
      camera: "Gyro-Stabilized · Locked",
      safety: "Counter-Thrust Engaged (2.4 kt)",
      depthOff: 0.2,
      clarityOff: -6,
      logNote: "AI Stabilization: 2.4 kt Gulf cross-current countered automatically using side-thrusters.",
      snapLabel: "2.4 kt Current Stabilized · On Track"
    },
    net: {
      title: "Abandoned Fishing Net Ahead (1.5m) — Rerouting Around",
      sub: "Entanglement hazard identified · Braking and arcing over debris",
      clearedTitle: "Fishing Net Avoided — Tagged for Conservation Cleanup",
      clearedSub: "GPS pin saved for EAD marine cleanup team · Zero entanglement",
      hud: "HAZARD: GHOST NET 1.5m · ARCING OVER",
      buoyancy: "Evasive Arc (+0.8m Over Net)",
      camera: "Debris Tagged · GPS Logged",
      safety: "Avoiding Ghost Net · Cleanup Pin Saved",
      depthOff: -0.8,
      clarityOff: -4,
      logNote: "AI Hazard Avoidance: Abandoned fishing net detected at 1.5m — routed safely over debris and pinned GPS for cleanup.",
      snapLabel: "Ghost Net Avoided · Cleanup Pinned"
    },
    sediment: {
      title: "Dense Sediment Cloud — Switching to Sonar Guidance",
      sub: "Optical clarity dropped to 64% · Side-Scan Sonar guiding safely",
      clearedTitle: "Visibility Restored — Returning to Optical Camera Mode",
      clearedSub: "Navigated through turbidity plume using acoustic sonar pings",
      hud: "LOW VISIBILITY (64%) · SONAR GUIDANCE ACTIVE",
      buoyancy: "Steady Hold · Slow Survey Speed",
      camera: "Sonar Fallback Active (Murky Water)",
      safety: "Sonar Navigation · Safe Distance",
      depthOff: -0.2,
      clarityOff: -28,
      logNote: "AI Sensor Fallback: Dense sediment plume dropped clarity to 64% — switched seamlessly to Sonar Guidance.",
      snapLabel: "Sonar Guidance · Clarity Restored"
    }
  };

  function resizeSimCanvas() {
    const rect = simCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    simCanvas.width = rect.width * dpr;
    simCanvas.height = rect.height * dpr;
    simCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener("resize", resizeSimCanvas);
  resizeSimCanvas();

  function triggerHazard(type) {
    if (sim.activeHazard) return;
    const cfg = hazardConfigs[type];
    if (!cfg) return;

    sim.activeHazard = type;
    sim.startTime = performance.now();

    simBtns.forEach((b) => {
      b.disabled = true;
      b.classList.toggle("active", b.dataset.hazard === type);
    });

    hazardBanner.classList.remove("resolved");
    hazardBanner.classList.add("visible");
    hazardTitle.textContent = cfg.title;
    hazardSub.textContent = cfg.sub;
    hazardBadge.textContent = "AI Reacting";
    hazardBadge.style.background = "#fee2e2";
    hazardBadge.style.color = "#b91c1c";

    simStatusTag.textContent = "Hazard Active";
    simStatusTag.style.background = "#fee2e2";
    simStatusTag.style.color = "#b91c1c";
    simHudBadge.textContent = cfg.hud;

    state.depthOffset = cfg.depthOff;
    state.clarityOffset = cfg.clarityOff;
    buoyancyVal.textContent = cfg.buoyancy;
    cameraModeVal.textContent = cfg.camera;
    habitatSafetyVal.textContent = cfg.safety;
    habitatSafetyVal.style.color = "#b91c1c";
    overviewModeTag.textContent = "AI Avoidance";
    renderTelemetry();

    // Resolved phase at ~4.4s
    setTimeout(() => {
      hazardBanner.classList.add("resolved");
      hazardTitle.textContent = cfg.clearedTitle;
      hazardSub.textContent = cfg.clearedSub;
      hazardBadge.textContent = "Cleared";
      hazardBadge.style.background = "#dcfce7";
      hazardBadge.style.color = "#15803d";

      simStatusTag.textContent = "Hazard Cleared";
      simStatusTag.style.background = "#dcfce7";
      simStatusTag.style.color = "#15803d";

      state.depthOffset = 0;
      state.clarityOffset = 0;
      buoyancyVal.textContent = "Neutral · Balanced";
      cameraModeVal.textContent = "Ready · Observation Mode";
      habitatSafetyVal.textContent = "Non-Invasive · Safe Distance";
      habitatSafetyVal.style.color = "";
      overviewModeTag.textContent = state.poweredOn ? "Live Telemetry" : "Standby";
      renderTelemetry();

      addLogEntry(
        cfg.logNote,
        generateHabitatSnapshot(state.zone, state.depth, state.clarity, 95, cfg.snapLabel, type)
      );
      showToast(`${cfg.clearedTitle}`);
    }, 4300);

    // Finish & reset controls at ~5.8s
    setTimeout(() => {
      sim.activeHazard = null;
      hazardBanner.classList.remove("visible", "resolved");
      simStatusTag.textContent = "Cruising Normally";
      simStatusTag.style.background = "";
      simStatusTag.style.color = "";
      simHudBadge.textContent = "AUTOPILOT: NOMINAL · CLEARANCE 2.4m";
      simBtns.forEach((b) => {
        b.disabled = false;
        b.classList.remove("active");
      });
    }, 5800);
  }

  simBtns.forEach((btn) => {
    btn.addEventListener("click", () => triggerHazard(btn.dataset.hazard));
  });

  function drawSharkAUV(g, x, y, pitch, firingThrusters, sonarMode) {
    g.save();
    g.translate(x, y);
    g.rotate(pitch);

    // Stabilizing thruster plumes when countering current or climbing
    if (firingThrusters) {
      g.fillStyle = "rgba(56, 189, 248, 0.7)";
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.arc(-34 - i * 8, (Math.random() - 0.5) * 6, 3.2 - i * 0.7, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = "rgba(147, 197, 253, 0.85)";
      g.beginPath();
      g.moveTo(-4, 12);
      g.lineTo(-10, 26);
      g.lineTo(2, 26);
      g.closePath();
      g.fill();
    }

    // Sonar cone forward when in sonar mode or obstacle detected
    if (sonarMode) {
      sim.sonarPing = (sim.sonarPing + 0.04) % 1;
      const r = 24 + sim.sonarPing * 95;
      g.strokeStyle = `rgba(34, 197, 94, ${1 - sim.sonarPing})`;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(28, 0, r, -0.48, 0.48);
      g.stroke();
    }

    // Tail fin
    g.fillStyle = "#93c5fd";
    g.beginPath();
    g.moveTo(-26, 0);
    g.lineTo(-42, -13);
    g.lineTo(-34, 0);
    g.lineTo(-42, 12);
    g.closePath();
    g.fill();

    // Dorsal fin
    g.fillStyle = "#e2f1ff";
    g.beginPath();
    g.moveTo(-6, -8);
    g.lineTo(4, -22);
    g.lineTo(12, -8);
    g.closePath();
    g.fill();

    // Streamlined shark body
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.moveTo(-28, 0);
    g.quadraticCurveTo(0, -14, 34, 0);
    g.quadraticCurveTo(4, 14, -28, 0);
    g.closePath();
    g.fill();

    // Pectoral fin
    g.fillStyle = "#38bdf8";
    g.beginPath();
    g.moveTo(2, 5);
    g.lineTo(-10, 17);
    g.lineTo(10, 8);
    g.closePath();
    g.fill();

    // Camera eye
    g.fillStyle = "#181c3c";
    g.beginPath();
    g.arc(22, -2, 2.6, 0, Math.PI * 2);
    g.fill();

    g.restore();
  }

  function drawSharkPOV(g, w, h, now, p, hazardType) {
    // Camera pitch/tilt as shark dodges
    let pitchShift = 0;
    let rollAngle = Math.sin(now / 900) * 0.015;
    if (hazardType === "coral" && p > 0.1 && p < 0.85) {
      pitchShift = Math.sin(((p - 0.1) / 0.75) * Math.PI) * 44;
    } else if (hazardType === "net" && p > 0.1 && p < 0.85) {
      pitchShift = Math.sin(((p - 0.1) / 0.75) * Math.PI) * 52;
    } else if (hazardType === "current") {
      rollAngle = -0.07 + Math.sin(now / 150) * 0.025;
    }

    g.save();
    g.translate(w / 2, h / 2);
    g.rotate(rollAngle);
    g.translate(-w / 2, -h / 2 + pitchShift * 0.35);

    // Underwater forward view gradient
    const bg = g.createLinearGradient(0, -40, 0, h + 40);
    bg.addColorStop(0, "#19678f");
    bg.addColorStop(0.55, "#0e3b5c");
    bg.addColorStop(1, "#082036");
    g.fillStyle = bg;
    g.fillRect(-30, -50, w + 60, h + 100);

    // Sunbeams from surface
    for (let i = 0; i < 4; i++) {
      const rx = w * (0.14 + i * 0.24) + Math.sin(now / 1600 + i) * 14;
      const ray = g.createLinearGradient(rx, -30, rx + 24, h * 0.7);
      ray.addColorStop(0, "rgba(186, 230, 253, 0.16)");
      ray.addColorStop(1, "rgba(186, 230, 253, 0)");
      g.fillStyle = ray;
      g.beginPath();
      g.moveTo(rx, -30);
      g.lineTo(rx + 36, -30);
      g.lineTo(rx + 78, h * 0.72);
      g.lineTo(rx + 12, h * 0.72);
      g.closePath();
      g.fill();
    }

    // Perspective seafloor horizon
    const horizonY = h * 0.62 + pitchShift * 0.55;
    g.fillStyle = "#17374e";
    g.fillRect(-30, horizonY, w + 60, h + 80);

    // Perspective depth lines rushing toward the camera
    g.strokeStyle = "rgba(147, 197, 253, 0.16)";
    g.lineWidth = 1;
    for (let i = -3; i <= 3; i++) {
      g.beginPath();
      g.moveTo(w / 2 + i * 26, horizonY);
      g.lineTo(w / 2 + i * 165, h + 40);
      g.stroke();
    }

    // Passing pearl-oyster clusters rushing toward shark lens
    for (let i = 0; i < 6; i++) {
      const z = ((now / 1700 + i / 6) % 1);
      const scale = 0.25 + z * 1.4;
      const side = i % 2 === 0 ? -1 : 1;
      const ox = w / 2 + side * (35 + z * (w * 0.34));
      const oy = horizonY + z * (h * 0.44);
      g.fillStyle = i % 2 === 0 ? "#476980" : "#36566b";
      g.beginPath();
      g.ellipse(ox, oy, 16 * scale, 7 * scale, 0, 0, Math.PI * 2);
      g.fill();
    }

    // Hazard visuals directly in front of the shark's nose camera!
    if (hazardType === "net") {
      // Fishing net looming closer, then passing underneath as shark swims over
      const approach = Math.min(1.35, 0.32 + p * 1.25);
      const netW = 190 * approach;
      const netH = 115 * approach;
      const netX = w / 2 - netW / 2;
      const netY = h * 0.46 - netH / 2 + (p > 0.35 ? (p - 0.35) * 190 : 0);

      g.strokeStyle = "rgba(251, 191, 36, 0.9)";
      g.lineWidth = 2;
      const cols = 7;
      const rows = 5;
      for (let r = 0; r <= rows; r++) {
        const y = netY + (r / rows) * netH;
        g.beginPath();
        g.moveTo(netX, y);
        g.quadraticCurveTo(w / 2, y + 8, netX + netW, y);
        g.stroke();
      }
      for (let c = 0; c <= cols; c++) {
        const x = netX + (c / cols) * netW;
        g.beginPath();
        g.moveTo(x, netY);
        g.lineTo(x + Math.sin(c) * 6, netY + netH);
        g.stroke();
      }

      // Red/amber AI target box around fishing net
      g.strokeStyle = "#f59e0b";
      g.lineWidth = 2;
      g.strokeRect(netX - 6, netY - 6, netW + 12, netH + 12);
      const tag = p < 0.65 ? "FISHING NET AHEAD · SWIMMING OVER" : "NET CLEARED · GPS SAVED";
      g.font = "700 11px -apple-system, sans-serif";
      const tw = g.measureText(tag).width;
      g.fillStyle = p < 0.65 ? "rgba(180, 83, 9, 0.92)" : "rgba(21, 128, 61, 0.92)";
      g.fillRect(netX - 6, netY - 28, tw + 14, 20);
      g.fillStyle = "#ffffff";
      g.fillText(tag, netX + 1, netY - 14);
    } else if (hazardType === "coral") {
      // Coral wall rising ahead, then dropping below camera as shark climbs over
      const approach = Math.min(1.4, 0.35 + p * 1.2);
      const wallW = 240 * approach;
      const wallH = 105 * approach;
      const wallX = w / 2;
      const wallBaseY = h * 0.85 + (p > 0.35 ? (p - 0.35) * 185 : 0);

      g.fillStyle = "#ea580c";
      g.beginPath();
      g.moveTo(wallX - wallW * 0.5, wallBaseY);
      g.lineTo(wallX - wallW * 0.32, wallBaseY - wallH * 0.85);
      g.lineTo(wallX, wallBaseY - wallH);
      g.lineTo(wallX + wallW * 0.34, wallBaseY - wallH * 0.8);
      g.lineTo(wallX + wallW * 0.5, wallBaseY);
      g.closePath();
      g.fill();
      g.strokeStyle = "#fdba74";
      g.lineWidth = 2;
      g.stroke();

      g.strokeStyle = "#ef4444";
      g.lineWidth = 2;
      g.strokeRect(wallX - wallW * 0.5, wallBaseY - wallH, wallW, wallH);
      const tag = p < 0.65 ? "CORAL WALL 1.2m · CLIMBING +0.6m" : "REEF CLEARED SAFELY";
      g.font = "700 11px -apple-system, sans-serif";
      const tw = g.measureText(tag).width;
      g.fillStyle = p < 0.65 ? "rgba(185, 28, 28, 0.92)" : "rgba(21, 128, 61, 0.92)";
      g.fillRect(wallX - wallW * 0.5, wallBaseY - wallH - 24, tw + 14, 20);
      g.fillStyle = "#ffffff";
      g.fillText(tag, wallX - wallW * 0.5 + 7, wallBaseY - wallH - 10);
    } else if (hazardType === "current") {
      // Sideways current streaks whipping across lens
      g.strokeStyle = "rgba(186, 230, 253, 0.65)";
      g.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const cx = ((w - ((now * 0.45 + i * 80) % (w + 100))) + w + 100) % (w + 100) - 50;
        const cy = 24 + (i * 29) % (h - 48);
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + 55, cy);
        g.stroke();
      }
      const tag = "STRONG SIDE CURRENT · HOLDING STEADY";
      g.font = "700 11px -apple-system, sans-serif";
      const tw = g.measureText(tag).width;
      g.fillStyle = "rgba(37, 99, 235, 0.9)";
      g.fillRect(w / 2 - tw / 2 - 8, h * 0.44, tw + 16, 22);
      g.fillStyle = "#ffffff";
      g.fillText(tag, w / 2 - tw / 2, h * 0.44 + 15);
    } else if (hazardType === "sediment") {
      // Murky sand cloud + green Sonar Overlay
      const alpha = Math.sin(Math.min(1, p) * Math.PI) * 0.72;
      g.fillStyle = `rgba(148, 122, 82, ${alpha})`;
      g.fillRect(-30, -50, w + 60, h + 100);

      // Green sonar overlay rings on the POV lens
      g.strokeStyle = "rgba(34, 197, 94, 0.75)";
      g.lineWidth = 1.5;
      sim.sonarPing = (sim.sonarPing + 0.03) % 1;
      g.beginPath();
      g.arc(w / 2, h / 2, 20 + sim.sonarPing * 120, 0, Math.PI * 2);
      g.stroke();

      const tag = "CLOUDY WATER · SONAR VISION ACTIVE";
      g.font = "700 11px -apple-system, sans-serif";
      const tw = g.measureText(tag).width;
      g.fillStyle = "rgba(21, 128, 61, 0.92)";
      g.fillRect(w / 2 - tw / 2 - 8, h * 0.44, tw + 16, 22);
      g.fillStyle = "#ffffff";
      g.fillText(tag, w / 2 - tw / 2, h * 0.44 + 15);
    } else {
      // Calm normal cruising POV: oyster detection box
      const bx = w * 0.28;
      const by = h * 0.56;
      const bw = w * 0.44;
      const bh = h * 0.3;
      g.strokeStyle = "#22c55e";
      g.lineWidth = 1.8;
      g.strokeRect(bx, by, bw, bh);
      g.fillStyle = "rgba(21, 128, 61, 0.88)";
      g.fillRect(bx, by - 20, 175, 18);
      g.fillStyle = "#ffffff";
      g.font = "600 10.5px -apple-system, sans-serif";
      g.fillText("Oyster Bed · Clear Path Ahead", bx + 7, by - 7);
    }

    g.restore();

    // Subtle camera crosshair reticle in center
    g.strokeStyle = "rgba(226, 241, 255, 0.4)";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(w / 2 - 12, h / 2);
    g.lineTo(w / 2 + 12, h / 2);
    g.moveTo(w / 2, h / 2 - 12);
    g.lineTo(w / 2, h / 2 + 12);
    g.stroke();
  }

  function drawSimFrame(now) {
    const rect = simCanvas.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;

    if (w > 0 && h > 0) {
      let p = 0;
      if (sim.activeHazard) {
        p = Math.min(1, (now - sim.startTime) / 4800);
      }

      if (sim.viewMode === "pov") {
        drawSharkPOV(simCtx, w, h, now, p, sim.activeHazard);
        requestAnimationFrame(drawSimFrame);
        return;
      }

      sim.scroll += sim.activeHazard === "current" ? 3.2 : 1.4;

      // Underwater gradient
      const bg = simCtx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#153257");
      bg.addColorStop(0.7, "#112445");
      bg.addColorStop(1, "#0d1b36");
      simCtx.fillStyle = bg;
      simCtx.fillRect(0, 0, w, h);

      // Subtle depth grid lines
      simCtx.strokeStyle = "rgba(148, 163, 184, 0.12)";
      simCtx.lineWidth = 1;
      for (let y = 40; y < h - 30; y += 40) {
        simCtx.beginPath();
        simCtx.moveTo(0, y);
        simCtx.lineTo(w, y);
        simCtx.stroke();
      }

      // Moving sandy seabed
      simCtx.fillStyle = "#1d3554";
      simCtx.beginPath();
      simCtx.moveTo(0, h - 28);
      for (let x = 0; x <= w; x += 24) {
        simCtx.lineTo(x, h - 28 + Math.sin((x + sim.scroll) * 0.025) * 6);
      }
      simCtx.lineTo(w, h);
      simCtx.lineTo(0, h);
      simCtx.closePath();
      simCtx.fill();

      // Compute simulation progress (0..1)
      const auvX = w * 0.28;
      let targetY = h * 0.52 + Math.sin(now / 700) * 4;
      let targetPitch = Math.cos(now / 700) * 0.03;
      let thrusters = false;
      let sonar = false;

      if (sim.activeHazard === "coral") {
        sonar = true;
        // Coral wall moves from right to left across canvas
        const obsX = w + 50 - p * (w + 180);
        const obsH = 98;
        simCtx.fillStyle = "#ea580c";
        simCtx.beginPath();
        simCtx.moveTo(obsX - 38, h - 22);
        simCtx.lineTo(obsX - 24, h - 22 - obsH * 0.72);
        simCtx.lineTo(obsX - 6, h - 22 - obsH);
        simCtx.lineTo(obsX + 16, h - 22 - obsH * 0.85);
        simCtx.lineTo(obsX + 36, h - 22);
        simCtx.closePath();
        simCtx.fill();
        simCtx.strokeStyle = "#fdba74";
        simCtx.lineWidth = 1.5;
        simCtx.stroke();

        // Label on coral wall
        simCtx.font = "600 10px -apple-system, sans-serif";
        simCtx.fillStyle = "#fed7aa";
        simCtx.fillText("CORAL WALL", obsX - 30, h - 28 - obsH);

        // AUV climbs up smoothly as coral approaches
        if (p > 0.08 && p < 0.82) {
          const climb = Math.sin(((p - 0.08) / 0.74) * Math.PI);
          targetY = h * 0.52 - climb * 64;
          targetPitch = p < 0.42 ? -0.26 : 0.14;
          thrusters = true;

          // Green clearance arc
          simCtx.save();
          simCtx.setLineDash([5, 5]);
          simCtx.strokeStyle = "#22c55e";
          simCtx.lineWidth = 1.8;
          simCtx.beginPath();
          simCtx.moveTo(auvX + 24, targetY);
          simCtx.quadraticCurveTo(obsX, h - 42 - obsH, obsX + 80, h * 0.52);
          simCtx.stroke();
          simCtx.restore();
        }
      } else if (sim.activeHazard === "current") {
        thrusters = true;
        // Fast horizontal current streaks sweeping left
        simCtx.strokeStyle = "rgba(125, 211, 252, 0.55)";
        simCtx.lineWidth = 2;
        for (let i = 0; i < 12; i++) {
          const cx = ((w - ((sim.scroll * 3.5 + i * 95) % (w + 120))) + w + 120) % (w + 120) - 60;
          const cy = 28 + (i * 31) % (h - 65);
          simCtx.beginPath();
          simCtx.moveTo(cx, cy);
          simCtx.lineTo(cx + 46, cy);
          simCtx.stroke();
        }
        targetY = h * 0.52 + Math.sin(now / 140) * 5;
        targetPitch = -0.09;
      } else if (sim.activeHazard === "net") {
        sonar = true;
        const netX = w + 60 - p * (w + 180);
        const netY = h * 0.54;
        // Draw tangled ghost net mesh
        simCtx.save();
        simCtx.strokeStyle = "rgba(251, 191, 36, 0.85)";
        simCtx.lineWidth = 1.4;
        for (let r = -22; r <= 22; r += 11) {
          simCtx.beginPath();
          simCtx.moveTo(netX - 28, netY + r);
          simCtx.lineTo(netX + 28, netY + r + Math.sin(r) * 4);
          simCtx.stroke();
        }
        for (let c = -24; c <= 24; c += 12) {
          simCtx.beginPath();
          simCtx.moveTo(netX + c, netY - 26);
          simCtx.lineTo(netX + c + 4, netY + 28);
          simCtx.stroke();
        }
        simCtx.font = "600 10px -apple-system, sans-serif";
        simCtx.fillStyle = "#fde68a";
        simCtx.fillText("GHOST NET", netX - 26, netY - 32);
        simCtx.restore();

        if (p > 0.08 && p < 0.84) {
          const arc = Math.sin(((p - 0.08) / 0.76) * Math.PI);
          targetY = h * 0.54 - arc * 68;
          targetPitch = p < 0.44 ? -0.28 : 0.16;
          thrusters = true;
        }
      } else if (sim.activeHazard === "sediment") {
        sonar = true;
        // Drifting murky sediment cloud
        const cloudX = w + 100 - p * (w + 260);
        const cloudGrad = simCtx.createRadialGradient(cloudX, h * 0.55, 18, cloudX, h * 0.55, 130);
        cloudGrad.addColorStop(0, "rgba(180, 145, 95, 0.78)");
        cloudGrad.addColorStop(0.6, "rgba(148, 120, 82, 0.45)");
        cloudGrad.addColorStop(1, "rgba(148, 120, 82, 0)");
        simCtx.fillStyle = cloudGrad;
        simCtx.beginPath();
        simCtx.arc(cloudX, h * 0.55, 130, 0, Math.PI * 2);
        simCtx.fill();

        simCtx.font = "600 10px -apple-system, sans-serif";
        simCtx.fillStyle = "#fef3c7";
        simCtx.fillText("SEDIMENT PLUME · SONAR GUIDANCE", cloudX - 85, h * 0.25);
        targetY = h * 0.44;
      }

      sim.auvY += (targetY - sim.auvY) * 0.14;
      sim.auvPitch += (targetPitch - sim.auvPitch) * 0.14;

      drawSharkAUV(simCtx, auvX, sim.auvY || h * 0.52, sim.auvPitch, thrusters, sonar);
    }

    requestAnimationFrame(drawSimFrame);
  }
  requestAnimationFrame(drawSimFrame);

  // ============================================================
  // 2. Dynamic Category-Aware Habitat Camera Snapshot Generator
  // ============================================================
  function generateHabitatSnapshot(zone, depthVal, clarityVal, healthPct, customLabel, category) {
    const cat = category || "oyster";
    const c = document.createElement("canvas");
    c.width = 480;
    c.height = 300;
    const g = c.getContext("2d");

    // Category-specific underwater lighting gradient
    const bg = g.createLinearGradient(0, 0, 0, 300);
    if (cat === "sediment") {
      bg.addColorStop(0, "#3b4c47");
      bg.addColorStop(0.55, "#2b3733");
      bg.addColorStop(1, "#182220");
    } else if (cat === "current") {
      bg.addColorStop(0, "#0f5b8a");
      bg.addColorStop(0.55, "#0a3b61");
      bg.addColorStop(1, "#072038");
    } else if (cat === "coral") {
      bg.addColorStop(0, "#14577a");
      bg.addColorStop(0.55, "#0e3857");
      bg.addColorStop(1, "#092138");
    } else {
      bg.addColorStop(0, "#124e70");
      bg.addColorStop(0.55, "#0c3452");
      bg.addColorStop(1, "#082036");
    }
    g.fillStyle = bg;
    g.fillRect(0, 0, 480, 300);

    // Subtle sunlight shafts
    for (let i = 0; i < 4; i++) {
      const rx = 50 + i * 115;
      const ray = g.createLinearGradient(rx, 0, rx + 40, 220);
      ray.addColorStop(0, cat === "sediment" ? "rgba(214, 200, 165, 0.10)" : "rgba(186, 230, 253, 0.16)");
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

    // Seafloor contour
    g.fillStyle = cat === "sediment" ? "#4b4232" : "#1a3b52";
    g.beginPath();
    g.moveTo(0, 218);
    g.quadraticCurveTo(140, 190, 270, 214);
    g.quadraticCurveTo(380, 232, 480, 202);
    g.lineTo(480, 300);
    g.lineTo(0, 300);
    g.closePath();
    g.fill();

    let bx = 98, by = 142, bw = 278, bh = 116;
    let boxColor = "#22c55e";
    let pillBg = "rgba(21, 128, 61, 0.92)";
    let defaultLabel = `Oyster Cluster Health: ${healthPct}% · Safe for Diver Descent`;

    if (cat === "coral") {
      // Towering Coral Wall with reef ridges
      g.fillStyle = "#c2410c";
      g.beginPath();
      g.moveTo(110, 268);
      g.lineTo(145, 132);
      g.lineTo(205, 96);
      g.lineTo(265, 118);
      g.lineTo(318, 92);
      g.lineTo(372, 148);
      g.lineTo(398, 268);
      g.closePath();
      g.fill();

      g.fillStyle = "#ea580c";
      g.beginPath();
      g.moveTo(140, 268);
      g.lineTo(185, 148);
      g.lineTo(240, 112);
      g.lineTo(300, 138);
      g.lineTo(355, 268);
      g.closePath();
      g.fill();

      g.strokeStyle = "#fdba74";
      g.lineWidth = 2;
      g.stroke();

      bx = 112; by = 92; bw = 276; bh = 172;
      boxColor = "#f97316";
      pillBg = "rgba(194, 65, 12, 0.94)";
      defaultLabel = "Coral Wall Detected · +0.6m Safe Clearance";
    } else if (cat === "current") {
      // Strong Cross-Current streaks + leaning seagrass
      g.strokeStyle = "rgba(125, 211, 252, 0.72)";
      g.lineWidth = 2.4;
      for (let i = 0; i < 16; i++) {
        const sx = 24 + ((i * 73) % 340);
        const sy = 56 + ((i * 37) % 165);
        g.beginPath();
        g.moveTo(sx, sy);
        g.lineTo(sx + 88, sy + 6);
        g.stroke();
      }
      // Leaning kelp/seagrass blades
      g.strokeStyle = "#2dd4bf";
      g.lineWidth = 3;
      for (let i = 0; i < 11; i++) {
        const kx = 55 + i * 38;
        g.beginPath();
        g.moveTo(kx, 265);
        g.quadraticCurveTo(kx + 28, 225, kx + 62, 198);
        g.stroke();
      }
      bx = 82; by = 116; bw = 314; bh = 128;
      boxColor = "#38bdf8";
      pillBg = "rgba(29, 78, 216, 0.92)";
      defaultLabel = "Strong Current (2.4 kt) · Thrusters Holding Course";
    } else if (cat === "net") {
      // Abandoned Ghost Fishing Net draped over reef
      g.save();
      g.strokeStyle = "rgba(251, 191, 36, 0.92)";
      g.lineWidth = 2.1;
      for (let r = 0; r <= 6; r++) {
        const ny = 104 + r * 24;
        g.beginPath();
        g.moveTo(118, ny);
        g.quadraticCurveTo(240, ny + 18, 362, ny - 4);
        g.stroke();
      }
      for (let col = 0; col <= 9; col++) {
        const nx = 118 + col * 27;
        g.beginPath();
        g.moveTo(nx, 100);
        g.quadraticCurveTo(nx + 10, 175, nx - 6, 252);
        g.stroke();
      }
      g.restore();

      bx = 108; by = 96; bw = 264; bh = 160;
      boxColor = "#f59e0b";
      pillBg = "rgba(180, 83, 9, 0.94)";
      defaultLabel = "Abandoned Fishing Net · GPS Tagged for Cleanup";
    } else if (cat === "sediment") {
      // Murky sand plume + green Sonar Vision overlay rings
      const plume = g.createRadialGradient(240, 175, 25, 240, 175, 195);
      plume.addColorStop(0, "rgba(194, 160, 108, 0.85)");
      plume.addColorStop(0.55, "rgba(155, 128, 86, 0.55)");
      plume.addColorStop(1, "rgba(155, 128, 86, 0)");
      g.fillStyle = plume;
      g.fillRect(0, 0, 480, 300);

      // Green sonar vision circles
      g.strokeStyle = "rgba(34, 197, 94, 0.82)";
      g.lineWidth = 1.6;
      [42, 82, 122].forEach((r) => {
        g.beginPath();
        g.arc(240, 160, r, 0, Math.PI * 2);
        g.stroke();
      });

      bx = 96; by = 104; bw = 288; bh = 148;
      boxColor = "#22c55e";
      pillBg = "rgba(21, 128, 61, 0.92)";
      defaultLabel = "Sediment Cloud (Low Clarity) · Sonar Vision Active";
    } else {
      // Natural Pearl Oyster Bed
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
    }

    // Bounding Box + Label Pill
    g.strokeStyle = boxColor;
    g.lineWidth = 2;
    g.strokeRect(bx, by, bw, bh);

    const labelText = customLabel || defaultLabel;
    g.font = "600 11.5px -apple-system, BlinkMacSystemFont, sans-serif";
    const tw = g.measureText(labelText).width;
    g.fillStyle = pillBg;
    g.fillRect(bx, by - 24, tw + 16, 22);
    g.fillStyle = "#ffffff";
    g.fillText(labelText, bx + 8, by - 9);

    g.fillStyle = "rgba(15, 23, 42, 0.76)";
    g.fillRect(12, 12, 238, 24);
    g.fillStyle = "#e2f1ff";
    g.font = "600 11px ui-monospace, monospace";
    g.fillText(`AQUA KINZA · ${cat.toUpperCase()} VIEW`, 20, 28);

    g.fillStyle = "rgba(15, 23, 42, 0.76)";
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

  const captureCategories = [
    { key: "coral", name: "Coral Wall", note: "Coral Wall detected — safe clearance confirmed for divers." },
    { key: "net", name: "Fishing Net", note: "Abandoned Fishing Net spotted — GPS saved for marine cleanup." },
    { key: "current", name: "Strong Current", note: "Strong Cross-Current recorded — Aqua Kinza holding steady." },
    { key: "sediment", name: "Sediment Cloud", note: "Sediment Cloud captured — Sonar Vision active in low visibility." },
    { key: "oyster", name: "Oyster Bed", note: "Healthy Pearl Oyster Bed observed — safe for diver descent." }
  ];
  let captureIdx = 0;

  document.getElementById("captureBtn").addEventListener("click", () => {
    const health = 92 + Math.floor(Math.random() * 6);
    let chosen = null;
    if (sim.activeHazard) {
      chosen = captureCategories.find((c) => c.key === sim.activeHazard) || captureCategories[0];
    } else {
      chosen = captureCategories[captureIdx % captureCategories.length];
      captureIdx += 1;
    }

    const shownDepth = state.depth + state.depthOffset;
    const shownClarity = Math.max(52, Math.min(99, state.clarity + state.clarityOffset));
    const snap = generateHabitatSnapshot(state.zone, shownDepth, shownClarity, health, null, chosen.key);
    addLogEntry(`${chosen.name} Photo: ${chosen.note}`, snap);

    photoPreviewImg.src = snap;
    photoMetaRow.innerHTML = `<span><strong>${chosen.name}</strong> · ${state.zone}</span><span>${shownDepth.toFixed(1)} m · ${state.temp.toFixed(1)} °C · Clarity ${shownClarity}%</span>`;
    photoModal.classList.add("open");
    showToast(`${chosen.name} photo captured & saved to Survey Log`);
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

    const hrsPerDive = selectedPkg === "pro" ? 2.2 : 1.5;
    const annualHours = Math.round(divesPerMonth * 12 * hrsPerDive);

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
  // 4. Past Routes Tab — Incidents + Side-Scan Sonar / Camera
  // ============================================================
  const pastRoutes = [
    {
      name: "Oyster Bed Alpha · 1.4 km · 34 min",
      depthRange: "14.2 m average · 16.8 m deepest",
      stats: "92% Clear · Easy to see",
      ph: "8.1",
      phNote: "Healthy for shells",
      salinity: "Normal",
      oxygen: "High",
      temp: "26.7",
      habitat: "Healthy · Lots of pearl oysters",
      photos: "18 photos · Clear & safe for divers",
      incidents: [
        {
          x: 0.47,
          y: 0.31,
          label: "Coral Wall",
          text: "<strong>09:24 · Tall Coral Wall:</strong> Aqua Kinza swam up and over the coral so it wouldn't bump or damage it."
        },
        {
          x: 0.72,
          y: 0.45,
          label: "Sand Cloud",
          text: "<strong>09:35 · Sand Cloud:</strong> Stirred-up sand made the water cloudy, so it switched to sonar to see until the water cleared."
        }
      ],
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
      depthRange: "12.8 m average · 15.1 m deepest",
      stats: "91% Clear · Good visibility",
      ph: "8.2",
      phNote: "Great for oysters",
      salinity: "Normal",
      oxygen: "High",
      temp: "26.9",
      habitat: "Healthy · Fish & oysters active",
      photos: "12 photos · Calm water for divers",
      incidents: [
        {
          x: 0.58,
          y: 0.3,
          label: "Fishing Net",
          text: "<strong>15:09 · Old Fishing Net:</strong> Spotted a floating net ahead, swam safely over it, and saved the location for cleanup."
        },
        {
          x: 0.72,
          y: 0.54,
          label: "Strong Current",
          text: "<strong>15:16 · Strong Water Current:</strong> Used its side thrusters to push back and stay straight on its path."
        }
      ],
      waypoints: [
        { x: 0.18, y: 0.65, name: "LAUNCH BUOY", color: "#F5D08A" },
        { x: 0.42, y: 0.26, name: "NORTH REEF", color: "#38BDF8" },
        { x: 0.76, y: 0.34, name: "CORAL EDGE", color: "#2DD4BF" },
        { x: 0.68, y: 0.74, name: "RETURN POINT", color: "#38BDF8" }
      ]
    },
    {
      name: "Abu Dhabi Pearl Bed · 1.9 km · 45 min",
      depthRange: "15.6 m average · 18.4 m deepest",
      stats: "89% Clear · Slightly hazy",
      ph: "8.0",
      phNote: "Normal sea balance",
      salinity: "Normal",
      oxygen: "Good",
      temp: "26.4",
      habitat: "Protected · EAD study area",
      photos: "24 photos · Saved for EAD team",
      incidents: [
        {
          x: 0.46,
          y: 0.35,
          label: "Cloudy Patch",
          text: "<strong>11:12 · Cloudy, Cooler Patch:</strong> Noticed a drop in water clarity and saved the readings for marine researchers."
        },
        {
          x: 0.78,
          y: 0.55,
          label: "Rock Edge",
          text: "<strong>11:29 · Steep Rock Edge:</strong> Lifted up automatically to glide safely over the rock and finish the route."
        }
      ],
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
  const routeIncidentList = document.getElementById("routeIncidentList");
  const missionBadge = document.getElementById("missionBadge");
  const toggleRouteBtn = document.getElementById("toggleRouteBtn");
  const restartRouteBtn = document.getElementById("restartRouteBtn");
  const viewSonarBtn = document.getElementById("viewSonarBtn");
  const viewCameraBtn = document.getElementById("viewCameraBtn");

  function renderRouteDetails(index) {
    const r = pastRoutes[index];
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
    routeIncidentList.innerHTML = r.incidents
      .map((inc) => `<li class="incident-item">${inc.text}</li>`)
      .join("");
  }
  renderRouteDetails(0);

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
      renderRouteDetails(state.routeIndex);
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
    // Reuse the Shark POV renderer in Past Routes, showing that route's real hazard as Aqua Kinza passes it!
    let routeHazard = null;
    let hazardProgress = 0;
    if (state.routeT > 0.22 && state.routeT < 0.56) {
      hazardProgress = (state.routeT - 0.22) / 0.34;
      if (state.routeIndex === 0) routeHazard = "coral";
      else if (state.routeIndex === 1) routeHazard = "net";
      else routeHazard = "sediment";
    } else if (state.routeT > 0.66 && state.routeT < 0.92) {
      hazardProgress = (state.routeT - 0.66) / 0.26;
      if (state.routeIndex === 0) routeHazard = "sediment";
      else if (state.routeIndex === 1) routeHazard = "current";
      else routeHazard = "coral";
    }
    drawSharkPOV(ctx, w, h, performance.now(), hazardProgress, routeHazard);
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

        // Draw past route incident pins (amber warning triangles)
        route.incidents.forEach((inc) => {
          const ix = inc.x * w;
          const iy = inc.y * h;
          ctx.fillStyle = "#f59e0b";
          ctx.beginPath();
          ctx.moveTo(ix, iy - 8);
          ctx.lineTo(ix + 8, iy + 6);
          ctx.lineTo(ix - 8, iy + 6);
          ctx.closePath();
          ctx.fill();
          ctx.font = "700 9.5px -apple-system, sans-serif";
          ctx.fillStyle = "#fde68a";
          ctx.fillText(`! ${inc.label}`, ix + 10, iy + 4);
        });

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
