/* ==========================================================================
   GOAL RUSH — Complete Minecraft-Style 5v5 Arcade Football
   Plain JavaScript + Custom WebGL 1 + Web Audio API (Zero External Assets)
   1 game unit = 1 metre.
   ========================================================================== */

const CONFIG = {
  // Exact regulation football pitch dimensions (1 unit = 1 metre)
  pitch: {
    length: 105,
    width: 68,
    halfLength: 52.5,
    halfWidth: 34,
    centreCircleRadius: 9.15,
    penaltyAreaDepth: 16.5,
    penaltyAreaWidth: 40.32,
    goalAreaDepth: 5.5,
    goalAreaWidth: 18.32,
    penaltySpotDist: 11.0,
    cornerArcRadius: 1.0
  },

  // Exact goal dimensions
  goal: {
    width: 7.32,
    halfWidth: 3.66,
    height: 2.44,
    postRadius: 0.06, // ~0.12m post thickness
    depth: 2.2
  },

  // Minecraft-inspired stadium dimensions (~145m x 110m)
  stadium: {
    outerLength: 145,
    outerWidth: 110,
    standHeight: 28,
    roofHeight: 41,
    sideMargin: 10,
    endMargin: 12.5
  },

  // Three camera modes (ISOMETRIC default -> BROADCAST -> THIRD_PERSON)
  cameras: {
    defaultMode: "isometric",
    fovDegrees: 52,
    nearPlane: 0.25,
    farPlane: 280,
    isometric: {
      offsetX: 28,
      height: 31,
      offsetZ: 34,
      damping: 5.5
    },
    broadcast: {
      offsetX: 38.5,
      height: 20.5,
      offsetZ: 4.5,
      damping: 5.0
    },
    thirdPerson: {
      distance: 9.5,
      height: 4.3,
      lookAhead: 12.0,
      damping: 7.5
    }
  },

  // Match structure & timers (2 halves of 5 minutes = 300s each)
  match: {
    halfDurationSeconds: 300,
    kickoffSeconds: 1.2,
    goalCelebrationSeconds: 7.0,
    restartPauseSeconds: 1.1
  },

  // Player & Ball physics (diameter 0.22m physics, crisp visible rendering)
  player: {
    walkSpeed: 8.6,
    sprintSpeed: 12.6,
    turnSpeed: 13.0,
    radius: 0.52,
    dribbleOffset: 0.85,
    controlRadius: 1.25,
    tackleRadius: 1.15,
    tackleCooldown: 1.1
  },

  ball: {
    physicsRadius: 0.11, // 0.22m regulation diameter
    visualRadius: 0.24, // Clearly visible across Isometric/Broadcast 105m pitch
    gravity: 20.0,
    groundFriction: 2.2,
    bounceRestitution: 0.56,
    postBounce: 0.72,
    passSpeed: 23.0,
    passLoft: 1.8,
    shotSpeed: 33.5,
    shotLoft: 3.6
  },

  // 5v5 AI tuning
  ai: {
    teammateSpeed: 8.2,
    opponentWalkSpeed: 6.4,
    opponentSprintSpeed: 8.4,
    gkSpeed: 5.4,
    gkSaveRadius: 1.15,
    shootDistance: 23.0
  },

  // Web Audio volumes
  audio: {
    crowdBaseVolume: 0.045,
    crowdRoarVolume: 0.22,
    sfxVolume: 0.25
  },

  colors: {
    sky: [0.34, 0.67, 0.96],
    fog: [0.46, 0.74, 0.96],
    white: [1.0, 1.0, 1.0],
    shadow: [0.05, 0.2, 0.08],
    standStone: [0.32, 0.4, 0.54],
    standTrim: [0.16, 0.25, 0.42],
    roofSteel: [0.68, 0.74, 0.84],
    tunnelDark: [0.08, 0.1, 0.15],
    blueKit: [0.14, 0.46, 0.95],
    blueShorts: [0.95, 0.96, 0.99],
    blueGkKit: [0.98, 0.74, 0.14],
    redKit: [0.92, 0.18, 0.22],
    redShorts: [0.95, 0.96, 0.99],
    redGkKit: [0.14, 0.82, 0.44],
    gkGloves: [0.98, 0.98, 1.0],
    boots: [0.1, 0.12, 0.18],
    skinTones: [
      [0.95, 0.76, 0.6],
      [0.84, 0.59, 0.41],
      [0.56, 0.34, 0.18],
      [0.96, 0.82, 0.69]
    ],
    hairTones: [
      [0.14, 0.1, 0.07],
      [0.28, 0.18, 0.1],
      [0.08, 0.08, 0.1],
      [0.42, 0.28, 0.14]
    ],
    crowdPalette: [
      [0.16, 0.48, 0.96],
      [0.92, 0.22, 0.26],
      [0.98, 0.82, 0.22],
      [0.96, 0.98, 1.0],
      [0.24, 0.82, 0.95],
      [0.2, 0.86, 0.45]
    ]
  }
};

// ---------------------------------------------------------------------------
// Match States
// ---------------------------------------------------------------------------
const STATES = {
  MENU: "MENU",
  KICKOFF: "KICKOFF",
  PLAYING: "PLAYING",
  GOAL_CELEBRATION: "GOAL_CELEBRATION",
  THROW_IN: "THROW_IN",
  CORNER: "CORNER",
  GOAL_KICK: "GOAL_KICK",
  HALFTIME: "HALFTIME",
  SECOND_HALF: "SECOND_HALF",
  PAUSED: "PAUSED",
  FULL_TIME: "FULL_TIME"
};

// ---------------------------------------------------------------------------
// DOM References
// ---------------------------------------------------------------------------
const canvas = document.getElementById("gameCanvas");
const radarCanvas = document.getElementById("radarCanvas");
const radarCtx = radarCanvas ? radarCanvas.getContext("2d") : null;

const webglFallback = document.getElementById("webglFallback");
const gameHud = document.getElementById("gameHud");
const blueScoreEl = document.getElementById("blueScoreValue");
const redScoreEl = document.getElementById("redScoreValue");
const halfLabelEl = document.getElementById("halfLabel");
const matchTimerEl = document.getElementById("matchTimerValue");
const activePlayerEl = document.getElementById("activePlayerValue");
const possessionEl = document.getElementById("possessionValue");

const cameraHudBtn = document.getElementById("cameraHudButton");
const soundHudBtn = document.getElementById("soundHudButton");
const pauseHudBtn = document.getElementById("pauseHudButton");
const statusBannerEl = document.getElementById("statusBanner");

const menuOverlay = document.getElementById("menuOverlay");
const halftimeOverlay = document.getElementById("halftimeOverlay");
const pauseOverlay = document.getElementById("pauseOverlay");
const fulltimeOverlay = document.getElementById("fulltimeOverlay");
const controlsBar = document.getElementById("controlsBar");

const playBtn = document.getElementById("playButton");
const menuSoundBtn = document.getElementById("menuSoundButton");
const continueBtn = document.getElementById("continueButton");
const resumeBtn = document.getElementById("resumeButton");
const restartMatchBtn = document.getElementById("restartMatchButton");
const pauseSoundBtn = document.getElementById("pauseSoundButton");
const pauseMainMenuBtn = document.getElementById("pauseMainMenuButton");
const playAgainBtn = document.getElementById("playAgainButton");
const ftMainMenuBtn = document.getElementById("ftMainMenuButton");

const htBlueEl = document.getElementById("htBlueScore");
const htRedEl = document.getElementById("htRedScore");
const ftBlueEl = document.getElementById("ftBlueScore");
const ftRedEl = document.getElementById("ftRedScore");
const winnerBadgeEl = document.getElementById("winnerBadge");
const winnerMessageEl = document.getElementById("winnerMessage");

const camOptionBtns = Array.from(document.querySelectorAll(".cam-option"));

// ---------------------------------------------------------------------------
// Synthesized Web Audio Stadium Sound Engine
// ---------------------------------------------------------------------------
const AudioEngine = {
  ctx: null,
  enabled: true,
  initialized: false,
  crowdGain: null,
  crowdFilter: null,

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      return;
    }

    this.ctx = new AudioCtx();
    this.initialized = true;

    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i += 1) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.04 * white) / 1.04;
      data[i] = lastOut * 2.8;
    }

    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = buffer;
    noiseSrc.loop = true;

    this.crowdFilter = this.ctx.createBiquadFilter();
    this.crowdFilter.type = "bandpass";
    this.crowdFilter.frequency.value = 430;
    this.crowdFilter.Q.value = 0.7;

    this.crowdGain = this.ctx.createGain();
    this.crowdGain.gain.value = 0;

    noiseSrc.connect(this.crowdFilter);
    this.crowdFilter.connect(this.crowdGain);
    this.crowdGain.connect(this.ctx.destination);
    noiseSrc.start();
  },

  setCrowdActive(active) {
    if (!this.ctx || !this.crowdGain) return;
    const target = active && this.enabled ? CONFIG.audio.crowdBaseVolume : 0;
    this.crowdGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.16);
  },

  setGoalCheer(active) {
    if (!this.ctx || !this.crowdGain) return;
    const now = this.ctx.currentTime;
    if (active && this.enabled) {
      this.crowdFilter.frequency.setTargetAtTime(760, now, 0.12);
      this.crowdGain.gain.setTargetAtTime(CONFIG.audio.crowdRoarVolume, now, 0.1);
    } else {
      this.crowdFilter.frequency.setTargetAtTime(430, now, 0.3);
      const base =
        matchState.mode === STATES.PLAYING && this.enabled ? CONFIG.audio.crowdBaseVolume : 0;
      this.crowdGain.gain.setTargetAtTime(base, now, 0.3);
    }
  },

  playTone(freqStart, freqEnd, duration, type = "triangle", volScale = 1) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), now + duration);
    gain.gain.setValueAtTime(CONFIG.audio.sfxVolume * volScale, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  },

  playMenuClick() {
    this.init();
    this.playTone(540, 720, 0.07, "sine", 0.35);
  },

  playPass() {
    this.playTone(135, 48, 0.1, "triangle", 0.75);
  },

  playShoot() {
    this.playTone(175, 40, 0.14, "triangle", 1.15);
  },

  playTackle() {
    this.playTone(105, 36, 0.14, "sawtooth", 0.65);
  },

  playWhistle(long = false) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const dur = long ? 0.52 : 0.22;
    [2820, 2915].forEach((f) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(CONFIG.audio.sfxVolume * 0.35, now + 0.02);
      gain.gain.setValueAtTime(CONFIG.audio.sfxVolume * 0.3, now + dur - 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    });
  },

  playGoalFanfare() {
    if (!this.ctx || !this.enabled) return;
    this.setGoalCheer(true);
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const start = this.ctx.currentTime + idx * 0.09;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(CONFIG.audio.sfxVolume * 0.55, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  },

  toggleMute() {
    this.enabled = !this.enabled;
    if (this.enabled) this.init();
    const active =
      matchState.mode === STATES.PLAYING || matchState.mode === STATES.GOAL_CELEBRATION;
    this.setCrowdActive(active);
    if (!this.enabled) this.setGoalCheer(false);
    syncSoundButtons();
  }
};

// ---------------------------------------------------------------------------
// Match State, Players (5v5), Football, Cameras & Input
// ---------------------------------------------------------------------------
const keysDown = new Set();
const touchState = { up: false, down: false, left: false, right: false, sprint: false };

const matchState = {
  mode: STATES.MENU,
  pausedFrom: STATES.PLAYING,
  half: 1,
  remainingSeconds: CONFIG.match.halfDurationSeconds,
  blueScore: 0,
  redScore: 0,
  blueAttackDir: -1, // 1st half: Blue attacks North (-Z), Red attacks South (+Z)
  stateTimer: 0,
  nextKickoffTeam: "blue",
  celebratingTeam: null,
  scorer: null,
  restartMeta: null,
  elapsedTime: 0,
  lastFrameTime: 0
};

const cameraState = {
  mode: CONFIG.cameras.defaultMode, // "isometric" | "broadcast" | "thirdPerson"
  x: 28,
  y: 31,
  z: 34,
  lookX: 0,
  lookY: 0.8,
  lookZ: 0
};

const ball = {
  x: 0,
  y: CONFIG.ball.visualRadius,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  spinX: 0,
  spinZ: 0,
  carrier: null,
  lastTouchTeam: "blue",
  pickupLockTimer: 0
};

// 5v5 Team Blueprints (homeOffsetZ is relative to defending half; scaled by -attackDir)
const TEAM_SLOTS = [
  { role: "gk", num: 1, sideX: 0, depthZ: 49.5 },
  { role: "def", num: 4, sideX: -12, depthZ: 27 },
  { role: "mid", num: 8, sideX: 12, depthZ: 15 },
  { role: "wing", num: 10, sideX: -15, depthZ: 6 },
  { role: "fwd", num: 9, sideX: 0, depthZ: 1.5 }
];

const players = [];
let activePlayer = null;

function createTeams() {
  players.length = 0;
  ["blue", "red"].forEach((team) => {
    TEAM_SLOTS.forEach((slot, idx) => {
      players.push({
        team,
        role: slot.role,
        num: team === "blue" ? slot.num : slot.num + (slot.role === "gk" ? 0 : 1),
        sideX: team === "blue" ? slot.sideX : -slot.sideX,
        depthZ: slot.depthZ,
        x: 0,
        z: 0,
        vx: 0,
        vz: 0,
        yaw: 0,
        animPhase: idx * 1.1,
        kickTimer: 0,
        diveTimer: 0,
        diveDir: 1,
        tackleCooldown: 0,
        aiCooldown: 0,
        skin: CONFIG.colors.skinTones[(idx + (team === "red" ? 1 : 0)) % CONFIG.colors.skinTones.length],
        hair: CONFIG.colors.hairTones[(idx + (team === "red" ? 2 : 0)) % CONFIG.colors.hairTones.length]
      });
    });
  });
  activePlayer = players.find((p) => p.team === "blue" && p.role === "fwd");
}

function getTeamAttackDir(team) {
  return team === "blue" ? matchState.blueAttackDir : -matchState.blueAttackDir;
}

function resetForKickoff(kickoffTeam) {
  ball.carrier = null;
  ball.x = 0;
  ball.y = CONFIG.ball.visualRadius;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.pickupLockTimer = 0;
  ball.lastTouchTeam = kickoffTeam;

  players.forEach((p) => {
    const atkDir = getTeamAttackDir(p.team);
    // Defending half is opposite attack direction (-atkDir)
    let startZ = -atkDir * p.depthZ;
    let startX = p.sideX;

    // Non-kickoff team must stay outside the 9.15m centre circle
    if (p.team !== kickoffTeam && Math.hypot(startX, startZ) < CONFIG.pitch.centreCircleRadius + 1.0) {
      startZ = -atkDir * (CONFIG.pitch.centreCircleRadius + 1.4);
    }

    p.x = startX;
    p.z = startZ;
    p.vx = 0;
    p.vz = 0;
    p.yaw = atkDir < 0 ? Math.PI : 0;
    p.kickTimer = 0;
    p.diveTimer = 0;
    p.tackleCooldown = 0;
    p.aiCooldown = 0;
  });

  const kicker = players.find((p) => p.team === kickoffTeam && p.role === "fwd");
  if (kicker) {
    const atkDir = getTeamAttackDir(kickoffTeam);
    kicker.x = 0;
    kicker.z = -atkDir * 0.9;
    ball.carrier = kicker;
  }

  activePlayer =
    kickoffTeam === "blue" && kicker
      ? kicker
      : players.find((p) => p.team === "blue" && p.role === "fwd");
}

// ---------------------------------------------------------------------------
// HUD & UI Synchronization
// ---------------------------------------------------------------------------
function getCameraLabel(mode) {
  if (mode === "broadcast") return "Broadcast";
  if (mode === "thirdPerson") return "Third Person";
  return "Isometric";
}

function syncCameraButtons() {
  const label = getCameraLabel(cameraState.mode);
  cameraHudBtn.textContent = `📷 ${label}`;
  camOptionBtns.forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.cam === cameraState.mode);
  });
}

function syncSoundButtons() {
  const on = AudioEngine.enabled;
  soundHudBtn.textContent = on ? "🔊 Sound" : "🔇 Muted";
  soundHudBtn.classList.toggle("is-muted", !on);
  menuSoundBtn.textContent = on ? "🔊 Sound: ON" : "🔇 Sound: OFF";
  pauseSoundBtn.textContent = on ? "🔊 Sound: ON" : "🔇 Sound: OFF";
}

function formatTimer(seconds) {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = String(Math.floor(clamped / 60)).padStart(2, "0");
  const secs = String(clamped % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

function showBanner(text, variantClass = "banner-info") {
  statusBannerEl.textContent = text;
  statusBannerEl.className = `status-banner ${variantClass}`;
}

function hideBanner() {
  statusBannerEl.classList.add("is-hidden");
}

function updateHUD() {
  blueScoreEl.textContent = String(matchState.blueScore);
  redScoreEl.textContent = String(matchState.redScore);
  matchTimerEl.textContent = formatTimer(matchState.remainingSeconds);
  halfLabelEl.textContent = matchState.half === 1 ? "1ST HALF" : "2ND HALF";

  if (activePlayer) {
    activePlayerEl.textContent = `BLUE #${activePlayer.num}`;
  }
  if (ball.carrier) {
    possessionEl.textContent = ball.carrier.team === "blue" ? "BLUE" : "RED";
  } else {
    possessionEl.textContent = "LOOSE";
  }
}

function syncScreens() {
  const m = matchState.mode;
  const inLiveMatch =
    m === STATES.KICKOFF ||
    m === STATES.PLAYING ||
    m === STATES.GOAL_CELEBRATION ||
    m === STATES.THROW_IN ||
    m === STATES.CORNER ||
    m === STATES.GOAL_KICK;

  menuOverlay.classList.toggle("is-hidden", m !== STATES.MENU);
  halftimeOverlay.classList.toggle("is-hidden", m !== STATES.HALFTIME);
  pauseOverlay.classList.toggle("is-hidden", m !== STATES.PAUSED);
  fulltimeOverlay.classList.toggle("is-hidden", m !== STATES.FULL_TIME);

  gameHud.classList.toggle("is-hidden", !inLiveMatch);
  radarCanvas.classList.toggle("is-hidden", !inLiveMatch);
  controlsBar.classList.toggle("is-hidden", !inLiveMatch);

  if (m === STATES.HALFTIME) {
    htBlueEl.textContent = String(matchState.blueScore);
    htRedEl.textContent = String(matchState.redScore);
  }

  if (m === STATES.FULL_TIME) {
    ftBlueEl.textContent = String(matchState.blueScore);
    ftRedEl.textContent = String(matchState.redScore);
    if (matchState.blueScore > matchState.redScore) {
      winnerBadgeEl.textContent = "BLUE TEAM WINS!";
      winnerMessageEl.textContent = "Victory in the 5v5 stadium final!";
    } else if (matchState.redScore > matchState.blueScore) {
      winnerBadgeEl.textContent = "RED TEAM WINS!";
      winnerMessageEl.textContent = "Red Team took the match. Try a rematch!";
    } else {
      winnerBadgeEl.textContent = "DRAW!";
      winnerMessageEl.textContent = "All square at full-time!";
    }
  }
}

// ---------------------------------------------------------------------------
// Match Lifecycle Actions
// ---------------------------------------------------------------------------
function startMatch() {
  AudioEngine.init();
  matchState.half = 1;
  matchState.remainingSeconds = CONFIG.match.halfDurationSeconds;
  matchState.blueScore = 0;
  matchState.redScore = 0;
  matchState.blueAttackDir = -1;
  matchState.celebratingTeam = null;
  matchState.scorer = null;

  resetForKickoff("blue");
  matchState.mode = STATES.KICKOFF;
  matchState.stateTimer = CONFIG.match.kickoffSeconds;

  snapCamera();
  syncScreens();
  updateHUD();
  AudioEngine.setCrowdActive(true);
  AudioEngine.playWhistle(false);
  showBanner("1ST HALF — KICK OFF!", "banner-info");
}

function startSecondHalf() {
  AudioEngine.playMenuClick();
  matchState.half = 2;
  matchState.remainingSeconds = CONFIG.match.halfDurationSeconds;
  // Switch teams' attacking directions at halftime!
  matchState.blueAttackDir = 1;
  matchState.mode = STATES.SECOND_HALF;

  resetForKickoff("red");
  matchState.mode = STATES.KICKOFF;
  matchState.stateTimer = CONFIG.match.kickoffSeconds;

  snapCamera();
  syncScreens();
  updateHUD();
  AudioEngine.setCrowdActive(true);
  AudioEngine.playWhistle(false);
  showBanner("2ND HALF — SIDES SWITCHED!", "banner-info");
}

function togglePause() {
  if (
    matchState.mode === STATES.PLAYING ||
    matchState.mode === STATES.KICKOFF ||
    matchState.mode === STATES.GOAL_CELEBRATION ||
    matchState.mode === STATES.THROW_IN ||
    matchState.mode === STATES.CORNER ||
    matchState.mode === STATES.GOAL_KICK
  ) {
    matchState.pausedFrom = matchState.mode;
    matchState.mode = STATES.PAUSED;
    AudioEngine.setCrowdActive(false);
    AudioEngine.setGoalCheer(false);
    syncScreens();
  } else if (matchState.mode === STATES.PAUSED) {
    matchState.mode = matchState.pausedFrom;
    AudioEngine.setCrowdActive(true);
    if (matchState.mode === STATES.GOAL_CELEBRATION) {
      AudioEngine.setGoalCheer(true);
    }
    syncScreens();
  }
}

function goToMainMenu() {
  AudioEngine.playMenuClick();
  AudioEngine.setCrowdActive(false);
  AudioEngine.setGoalCheer(false);
  hideBanner();
  matchState.mode = STATES.MENU;
  resetForKickoff("blue");
  matchState.mode = STATES.MENU;
  snapCamera();
  syncScreens();
}

function setCameraMode(mode) {
  if (mode === "isometric" || mode === "broadcast" || mode === "thirdPerson") {
    cameraState.mode = mode;
    syncCameraButtons();
  }
}

function cycleCameraMode() {
  const order = ["isometric", "broadcast", "thirdPerson"];
  const next = order[(order.indexOf(cameraState.mode) + 1) % order.length];
  setCameraMode(next);
}

// ---------------------------------------------------------------------------
// Player Actions: Pass (F), Shoot (Space), Switch Player (E)
// ---------------------------------------------------------------------------
function findBestPassTarget(fromPlayer = activePlayer) {
  if (!fromPlayer || ball.carrier !== fromPlayer) return null;

  const atkDir = getTeamAttackDir(fromPlayer.team);
  let best = null;
  let bestScore = -Infinity;

  players.forEach((p) => {
    if (p === fromPlayer || p.team !== fromPlayer.team || p.role === "gk") return;
    const dx = p.x - fromPlayer.x;
    const dz = p.z - fromPlayer.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 2.2 || dist > 48) return;

    // Prefer forward-supporting teammates not tightly blocked by an opponent
    const forwardBonus = ((p.z - fromPlayer.z) * atkDir) * 0.08;
    let blockedPenalty = 0;
    players.forEach((opp) => {
      if (opp.team === fromPlayer.team) return;
      const dOpp = Math.hypot(opp.x - p.x, opp.z - p.z);
      if (dOpp < 3.0) blockedPenalty += 1.5;
    });

    const score = 2.0 + forwardBonus - dist * 0.04 - blockedPenalty;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  });

  return best;
}

function executePass(fromPlayer, targetPlayer) {
  if (!fromPlayer || !targetPlayer || ball.carrier !== fromPlayer) return false;

  const dx = targetPlayer.x + targetPlayer.vx * 0.22 - ball.x;
  const dz = targetPlayer.z + targetPlayer.vz * 0.22 - ball.z;
  const dist = Math.max(0.1, Math.hypot(dx, dz));

  ball.carrier = null;
  ball.lastTouchTeam = fromPlayer.team;
  ball.pickupLockTimer = 0.22;
  ball.vx = (dx / dist) * CONFIG.ball.passSpeed;
  ball.vz = (dz / dist) * CONFIG.ball.passSpeed;
  ball.vy = CONFIG.ball.passLoft + Math.min(1.6, dist * 0.03);

  fromPlayer.yaw = Math.atan2(dx, dz);
  fromPlayer.kickTimer = 0.3;
  fromPlayer.tackleCooldown = 0.35;

  if (fromPlayer.team === "blue") {
    activePlayer = targetPlayer;
  }

  AudioEngine.playPass();
  return true;
}

function executeShot(fromPlayer, moveInput) {
  if (!fromPlayer || ball.carrier !== fromPlayer) return false;

  const atkDir = getTeamAttackDir(fromPlayer.team);
  const targetGoalZ = atkDir * CONFIG.pitch.halfLength;
  const oppGK = players.find((p) => p.team !== fromPlayer.team && p.role === "gk");
  const openSide = oppGK && oppGK.x >= 0 ? -1 : 1;

  // Aim based on player movement or open goal corner
  let targetX;
  if (moveInput && Math.abs(moveInput.x) > 0.25) {
    targetX = Math.sign(moveInput.x) * (CONFIG.goal.halfWidth * 0.72);
  } else {
    targetX = openSide * (CONFIG.goal.halfWidth * (0.55 + Math.random() * 0.25));
  }

  const dx = targetX - ball.x;
  const dz = targetGoalZ - ball.z;
  const dist = Math.max(0.1, Math.hypot(dx, dz));

  ball.carrier = null;
  ball.lastTouchTeam = fromPlayer.team;
  ball.pickupLockTimer = 0.26;
  ball.vx = (dx / dist) * CONFIG.ball.shotSpeed;
  ball.vz = (dz / dist) * CONFIG.ball.shotSpeed;
  ball.vy = CONFIG.ball.shotLoft;

  fromPlayer.yaw = Math.atan2(dx, dz);
  fromPlayer.kickTimer = 0.34;
  fromPlayer.tackleCooldown = 0.45;

  AudioEngine.playShoot();
  return true;
}

function switchControlledPlayer() {
  if (matchState.mode !== STATES.PLAYING) return;

  let best = null;
  let bestDist = Infinity;

  players.forEach((p) => {
    if (p.team !== "blue" || p.role === "gk" || p === activePlayer) return;
    const d = Math.hypot(p.x - ball.x, p.z - ball.z);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  });

  if (best) {
    activePlayer = best;
  }
}

// ---------------------------------------------------------------------------
// Fast Zero-Allocation Matrix & Custom WebGL 1 Minecraft Renderer
// ---------------------------------------------------------------------------
let gl = null;
let shader = null;
let boxMesh = null;
let textures = null;
let lastBoundTexture = null;

// Pre-allocated scratch matrices to keep 60fps smooth with zero GC spikes
const viewMatrix = new Float32Array(16);
const projMatrix = new Float32Array(16);
const vpMatrix = new Float32Array(16);
const modelMat = new Float32Array(16);
const mvpMat = new Float32Array(16);

function mat4Multiply(out, a, b) {
  for (let col = 0; col < 4; col += 1) {
    const b0 = b[col * 4];
    const b1 = b[col * 4 + 1];
    const b2 = b[col * 4 + 2];
    const b3 = b[col * 4 + 3];
    out[col * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
}

function setPerspective(out, fovRad, aspect, near, far) {
  const f = 1.0 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
}

function setLookAt(out, ex, ey, ez, tx, ty, tz) {
  let zx = ex - tx;
  let zy = ey - ty;
  let zz = ez - tz;
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len;
  zy /= len;
  zz /= len;

  // Up = (0, 1, 0)
  let xx = zz;
  let xy = 0;
  let xz = -zx;
  len = Math.hypot(xx, xz) || 1;
  xx /= len;
  xz /= len;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  out[0] = xx; out[4] = xy; out[8] = xz; out[12] = -(xx * ex + xy * ey + xz * ez);
  out[1] = yx; out[5] = yy; out[9] = yz; out[13] = -(yx * ex + yy * ey + yz * ez);
  out[2] = zx; out[6] = zy; out[10] = zz; out[14] = -(zx * ex + zy * ey + zz * ez);
  out[3] = 0;  out[7] = 0;  out[11] = 0;  out[15] = 1;
}

const VERTEX_SHADER_SRC = `
  attribute vec3 aPosition;
  attribute vec3 aNormal;
  attribute vec2 aTexCoord;

  uniform mat4 uMVP;
  uniform mat4 uModel;
  uniform mat4 uView;
  uniform vec2 uTexScale;

  varying vec3 vNormal;
  varying vec2 vTexCoord;
  varying float vDepth;

  void main(void) {
    vec4 worldPos = uModel * vec4(aPosition, 1.0);
    vec4 viewPos = uView * worldPos;
    gl_Position = uMVP * vec4(aPosition, 1.0);
    mat3 rotScale = mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz);
    vNormal = normalize(rotScale * aNormal);
    vTexCoord = aTexCoord * uTexScale;
    vDepth = -viewPos.z;
  }
`;

const FRAGMENT_SHADER_SRC = `
  precision mediump float;

  uniform sampler2D uTexture;
  uniform vec3 uTint;
  uniform vec3 uFogColor;
  uniform float uUseLighting;
  uniform float uFogEnabled;

  varying vec3 vNormal;
  varying vec2 vTexCoord;
  varying float vDepth;

  void main(void) {
    vec4 texel = texture2D(uTexture, vTexCoord);
    if (texel.a < 0.25) {
      discard;
    }

    vec3 sunDir = normalize(vec3(0.42, 0.86, 0.32));
    float diff = max(dot(normalize(vNormal), sunDir), 0.0);
    float light = mix(1.0, 0.64 + 0.4 * diff, uUseLighting);

    vec3 litColor = texel.rgb * uTint * light;
    float fogFactor = uFogEnabled * clamp((vDepth - 115.0) / 145.0, 0.0, 0.72);
    gl_FragColor = vec4(mix(litColor, uFogColor, fogFactor), texel.a);
  }
`;

function compileShader(type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s) || "Shader compile error");
  }
  return s;
}

function createBoxMesh() {
  const vertices = new Float32Array([
    -0.5, -0.5,  0.5,  0,  0,  1,  0, 1,   0.5, -0.5,  0.5,  0,  0,  1,  1, 1,
     0.5,  0.5,  0.5,  0,  0,  1,  1, 0,  -0.5,  0.5,  0.5,  0,  0,  1,  0, 0,
     0.5, -0.5, -0.5,  0,  0, -1,  0, 1,  -0.5, -0.5, -0.5,  0,  0, -1,  1, 1,
    -0.5,  0.5, -0.5,  0,  0, -1,  1, 0,   0.5,  0.5, -0.5,  0,  0, -1,  0, 0,
    -0.5,  0.5,  0.5,  0,  1,  0,  0, 1,   0.5,  0.5,  0.5,  0,  1,  0,  1, 1,
     0.5,  0.5, -0.5,  0,  1,  0,  1, 0,  -0.5,  0.5, -0.5,  0,  1,  0,  0, 0,
    -0.5, -0.5, -0.5,  0, -1,  0,  0, 1,   0.5, -0.5, -0.5,  0, -1,  0,  1, 1,
     0.5, -0.5,  0.5,  0, -1,  0,  1, 0,  -0.5, -0.5,  0.5,  0, -1,  0,  0, 0,
     0.5, -0.5,  0.5,  1,  0,  0,  0, 1,   0.5, -0.5, -0.5,  1,  0,  0,  1, 1,
     0.5,  0.5, -0.5,  1,  0,  0,  1, 0,   0.5,  0.5,  0.5,  1,  0,  0,  0, 0,
    -0.5, -0.5, -0.5, -1,  0,  0,  0, 1,  -0.5, -0.5,  0.5, -1,  0,  0,  1, 1,
    -0.5,  0.5,  0.5, -1,  0,  0,  1, 0,  -0.5,  0.5, -0.5, -1,  0,  0,  0, 0
  ]);
  const indices = new Uint16Array([
     0,  1,  2,   0,  2,  3,   4,  5,  6,   4,  6,  7,
     8,  9, 10,   8, 10, 11,  12, 13, 14,  12, 14, 15,
    16, 17, 18,  16, 18, 19,  20, 21, 22,  20, 22, 23
  ]);

  const vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

  const ibo = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

  return { vbo, ibo, count: indices.length };
}

function createPixelTexture(size, paintFn) {
  const tc = document.createElement("canvas");
  tc.width = size;
  tc.height = size;
  paintFn(tc.getContext("2d"), size);

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tc);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  return tex;
}

function createAllTextures() {
  const makeGrass = (pal) =>
    createPixelTexture(16, (tctx, sz) => {
      for (let y = 0; y < sz; y += 1) {
        for (let x = 0; x < sz; x += 1) {
          tctx.fillStyle = pal[(x * 37 + y * 17 + x * y * 7) % pal.length];
          tctx.fillRect(x, y, 1, 1);
        }
      }
    });

  return {
    grassLight: makeGrass(["#34cf5c", "#2cc253", "#3fd966", "#27b64c"]),
    grassDark: makeGrass(["#23a344", "#1f973e", "#28b04b", "#1c8d39"]),
    chalk: makeGrass(["#ffffff", "#f2f7ff", "#ffffff", "#eaf2fc"]),
    block: createPixelTexture(16, (tctx, sz) => {
      tctx.fillStyle = "#ffffff";
      tctx.fillRect(0, 0, sz, sz);
      tctx.fillStyle = "rgba(0, 0, 0, 0.14)";
      tctx.fillRect(0, 0, sz, 1);
      tctx.fillRect(0, 0, 1, sz);
    }),
    banner: createPixelTexture(32, (tctx) => {
      const cols = ["#2563eb", "#facc15", "#22c55e", "#ef4444"];
      for (let i = 0; i < 4; i += 1) {
        tctx.fillStyle = cols[i];
        tctx.fillRect(i * 8, 0, 8, 16);
        tctx.fillStyle = "rgba(15, 23, 42, 0.28)";
        tctx.fillRect(i * 8, 0, 8, 2);
        tctx.fillRect(i * 8, 14, 8, 2);
      }
    }),
    football: createPixelTexture(16, (tctx) => {
      tctx.fillStyle = "#ffffff";
      tctx.fillRect(0, 0, 16, 16);
      tctx.fillStyle = "#111827";
      tctx.fillRect(5, 5, 6, 6);
      tctx.fillRect(0, 0, 3, 3);
      tctx.fillRect(13, 0, 3, 3);
      tctx.fillRect(0, 13, 3, 3);
      tctx.fillRect(13, 13, 3, 3);
    }),
    goalNet: createPixelTexture(16, (tctx) => {
      tctx.clearRect(0, 0, 16, 16);
      tctx.fillStyle = "rgba(255, 255, 255, 0.88)";
      tctx.fillRect(0, 0, 16, 2);
      tctx.fillRect(0, 8, 16, 2);
      tctx.fillRect(0, 0, 2, 16);
      tctx.fillRect(8, 0, 2, 16);
    }),
    screen: createPixelTexture(64, (tctx) => {
      tctx.fillStyle = "#091326";
      tctx.fillRect(0, 0, 64, 64);
      tctx.fillStyle = "#facc15";
      tctx.fillRect(2, 2, 60, 4);
      tctx.fillRect(2, 58, 60, 4);
      tctx.fillStyle = "#2563eb";
      tctx.fillRect(8, 16, 20, 28);
      tctx.fillStyle = "#ef4444";
      tctx.fillRect(36, 16, 20, 28);
      tctx.fillStyle = "#ffffff";
      tctx.fillRect(29, 28, 6, 6);
    })
  };
}

function initWebGL() {
  gl =
    canvas.getContext("webgl", { antialias: false }) ||
    canvas.getContext("experimental-webgl", { antialias: false });
  if (!gl) {
    webglFallback.classList.remove("is-hidden");
    return false;
  }

  const prog = gl.createProgram();
  gl.attachShader(prog, compileShader(gl.VERTEX_SHADER, VERTEX_SHADER_SRC));
  gl.attachShader(prog, compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  shader = {
    aPosition: gl.getAttribLocation(prog, "aPosition"),
    aNormal: gl.getAttribLocation(prog, "aNormal"),
    aTexCoord: gl.getAttribLocation(prog, "aTexCoord"),
    uMVP: gl.getUniformLocation(prog, "uMVP"),
    uModel: gl.getUniformLocation(prog, "uModel"),
    uView: gl.getUniformLocation(prog, "uView"),
    uTexScale: gl.getUniformLocation(prog, "uTexScale"),
    uTexture: gl.getUniformLocation(prog, "uTexture"),
    uTint: gl.getUniformLocation(prog, "uTint"),
    uFogColor: gl.getUniformLocation(prog, "uFogColor"),
    uUseLighting: gl.getUniformLocation(prog, "uUseLighting"),
    uFogEnabled: gl.getUniformLocation(prog, "uFogEnabled")
  };

  boxMesh = createBoxMesh();
  textures = createAllTextures();

  const stride = 8 * 4;
  gl.bindBuffer(gl.ARRAY_BUFFER, boxMesh.vbo);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, boxMesh.ibo);
  gl.enableVertexAttribArray(shader.aPosition);
  gl.vertexAttribPointer(shader.aPosition, 3, gl.FLOAT, false, stride, 0);
  gl.enableVertexAttribArray(shader.aNormal);
  gl.vertexAttribPointer(shader.aNormal, 3, gl.FLOAT, false, stride, 3 * 4);
  gl.enableVertexAttribArray(shader.aTexCoord);
  gl.vertexAttribPointer(shader.aTexCoord, 2, gl.FLOAT, false, stride, 6 * 4);

  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.cullFace(gl.BACK);

  const [r, g, b] = CONFIG.colors.sky;
  gl.clearColor(r, g, b, 1);
  gl.uniform3fv(shader.uFogColor, CONFIG.colors.fog);
  gl.uniform1i(shader.uTexture, 0);
  return true;
}

/**
 * Zero-allocation box draw helper for crisp 60fps Minecraft rendering.
 */
function drawBox(x, y, z, sx, sy, sz, texture, tint = CONFIG.colors.white, texU = 1, texV = 1, rotY = 0, rotX = 0, rotZ = 0, useLight = 1, fog = 1) {
  // Build R = Ry * Rx * Rz * S directly into modelMat
  const cy = Math.cos(rotY), sy_ = Math.sin(rotY);
  const cx = Math.cos(rotX), sx_ = Math.sin(rotX);
  const cz = Math.cos(rotZ), sz_ = Math.sin(rotZ);

  const r00 = cy * cz + sy_ * sx_ * sz_;
  const r01 = -cy * sz_ + sy_ * sx_ * cz;
  const r02 = sy_ * cx;

  const r10 = cx * sz_;
  const r11 = cx * cz;
  const r12 = -sx_;

  const r20 = -sy_ * cz + cy * sx_ * sz_;
  const r21 = sy_ * sz_ + cy * sx_ * cz;
  const r22 = cy * cx;

  modelMat[0] = r00 * sx; modelMat[4] = r01 * sy; modelMat[8] = r02 * sz; modelMat[12] = x;
  modelMat[1] = r10 * sx; modelMat[5] = r11 * sy; modelMat[9] = r12 * sz; modelMat[13] = y;
  modelMat[2] = r20 * sx; modelMat[6] = r21 * sy; modelMat[10] = r22 * sz; modelMat[14] = z;
  modelMat[3] = 0;        modelMat[7] = 0;        modelMat[11] = 0;        modelMat[15] = 1;

  mat4Multiply(mvpMat, vpMatrix, modelMat);

  if (lastBoundTexture !== texture) {
    gl.bindTexture(gl.TEXTURE_2D, texture);
    lastBoundTexture = texture;
  }

  gl.uniformMatrix4fv(shader.uModel, false, modelMat);
  gl.uniformMatrix4fv(shader.uMVP, false, mvpMat);
  gl.uniform2f(shader.uTexScale, texU, texV);
  gl.uniform3fv(shader.uTint, tint);
  gl.uniform1f(shader.uUseLighting, useLight);
  gl.uniform1f(shader.uFogEnabled, fog);

  gl.drawElements(gl.TRIANGLES, boxMesh.count, gl.UNSIGNED_SHORT, 0);
}

// ---------------------------------------------------------------------------
// Precomputed Minecraft Stadium Crowd (~380 Visible Spectators on Top of Tiers)
// ---------------------------------------------------------------------------
const CROWD = [];
(function buildCrowdList() {
  const { halfWidth, halfLength } = CONFIG.pitch;
  // Tier tops in drawStadium() are at y = 7.0, 16.5, and 26.0
  const sideTiers = [
    { dist: halfWidth + 10.2, y: 7.55 },
    { dist: halfWidth + 14.8, y: 17.05 },
    { dist: halfWidth + 19.4, y: 26.55 }
  ];
  const endTiers = [
    { dist: halfLength + 12.2, y: 7.55 },
    { dist: halfLength + 16.8, y: 17.05 },
    { dist: halfLength + 21.4, y: 26.55 }
  ];

  let idx = 0;
  [-1, 1].forEach((side) => {
    sideTiers.forEach((tier, tIdx) => {
      for (let z = -50; z <= 50; z += 2.8) {
        if (tIdx === 0 && Math.abs(z) < 4.2) continue; // Entrance tunnel gap
        CROWD.push({
          x: side * tier.dist,
          y: tier.y,
          z,
          facingYaw: side < 0 ? Math.PI / 2 : -Math.PI / 2,
          color: CONFIG.colors.crowdPalette[idx % CONFIG.colors.crowdPalette.length],
          phase: idx * 0.65
        });
        idx += 1;
      }
    });
  });

  [-1, 1].forEach((end) => {
    endTiers.forEach((tier, tIdx) => {
      for (let x = -38; x <= 38; x += 2.9) {
        if (tIdx === 0 && Math.abs(x) < 4.5) continue; // Entrance tunnel gap
        CROWD.push({
          x,
          y: tier.y,
          z: end * tier.dist,
          facingYaw: end < 0 ? 0 : Math.PI,
          color: CONFIG.colors.crowdPalette[idx % CONFIG.colors.crowdPalette.length],
          phase: idx * 0.72
        });
        idx += 1;
      }
    });
  });
})();

// ---------------------------------------------------------------------------
// Scene Drawing: 105x68 Pitch, 7.32x2.44 Goals, 145x110 Stadium, 10 Players
// ---------------------------------------------------------------------------
function drawPitch() {
  const {
    length,
    width,
    halfLength,
    halfWidth,
    centreCircleRadius,
    penaltyAreaDepth,
    penaltyAreaWidth,
    goalAreaDepth,
    goalAreaWidth,
    penaltySpotDist,
    cornerArcRadius
  } = CONFIG.pitch;
  const { white, shadow, standTrim } = CONFIG.colors;

  // Outer stadium apron floor (145m x 110m)
  drawBox(0, -0.55, 0, CONFIG.stadium.outerWidth, 1, CONFIG.stadium.outerLength, textures.block, standTrim, 20, 26);

  // Grass stripes (14 bands across 105m)
  const bands = 14;
  const bandLen = length / bands;
  for (let i = 0; i < bands; i += 1) {
    const z = -halfLength + (i + 0.5) * bandLen;
    const tex = i % 2 === 0 ? textures.grassLight : textures.grassDark;
    drawBox(0, -0.48, z, width + 5, 1, bandLen + 0.04, tex, white, 18, 2);
  }

  // White boundary lines (Touchlines, Goal lines, Halfway line)
  const lineH = 0.04;
  const lineW = 0.18;
  drawBox(-halfWidth, 0.02, 0, lineW, lineH, length, textures.chalk, white, 1, 20, 0, 0, 0, 0.3);
  drawBox(halfWidth, 0.02, 0, lineW, lineH, length, textures.chalk, white, 1, 20, 0, 0, 0, 0.3);
  drawBox(0, 0.02, -halfLength, width, lineH, lineW, textures.chalk, white, 14, 1, 0, 0, 0, 0.3);
  drawBox(0, 0.02, halfLength, width, lineH, lineW, textures.chalk, white, 14, 1, 0, 0, 0, 0.3);
  drawBox(0, 0.02, 0, width, lineH, lineW, textures.chalk, white, 14, 1, 0, 0, 0, 0.3);

  // Centre spot & 9.15m Centre circle
  drawBox(0, 0.025, 0, 0.45, lineH, 0.45, textures.chalk, white, 1, 1, 0, 0, 0, 0.3);
  const segs = 24;
  const segLen = (Math.PI * 2 * centreCircleRadius) / segs + 0.08;
  for (let i = 0; i < segs; i += 1) {
    const a = (i / segs) * Math.PI * 2;
    drawBox(
      Math.cos(a) * centreCircleRadius,
      0.02,
      Math.sin(a) * centreCircleRadius,
      lineW,
      lineH,
      segLen,
      textures.chalk,
      white,
      1,
      1,
      -a,
      0,
      0,
      0.3
    );
  }

  // Penalty areas (16.5m x 40.32m), Goal areas (5.5m x 18.32m), Spots (11m)
  [-1, 1].forEach((endDir) => {
    const gz = endDir * halfLength;
    const penZ = gz - endDir * penaltyAreaDepth;
    const goalZ = gz - endDir * goalAreaDepth;

    // 16.5m Penalty box
    drawBox(0, 0.02, penZ, penaltyAreaWidth, lineH, lineW, textures.chalk, white, 8, 1, 0, 0, 0, 0.3);
    [-penaltyAreaWidth / 2, penaltyAreaWidth / 2].forEach((px) => {
      drawBox(px, 0.02, (gz + penZ) / 2, lineW, lineH, penaltyAreaDepth, textures.chalk, white, 1, 4, 0, 0, 0, 0.3);
    });

    // 5.5m Goal area
    drawBox(0, 0.02, goalZ, goalAreaWidth, lineH, lineW, textures.chalk, white, 4, 1, 0, 0, 0, 0.3);
    [-goalAreaWidth / 2, goalAreaWidth / 2].forEach((gx) => {
      drawBox(gx, 0.02, (gz + goalZ) / 2, lineW, lineH, goalAreaDepth, textures.chalk, white, 1, 2, 0, 0, 0, 0.3);
    });

    // 11m Penalty spot
    drawBox(0, 0.025, gz - endDir * penaltySpotDist, 0.4, lineH, 0.4, textures.chalk, white, 1, 1, 0, 0, 0, 0.3);
  });

  // 4 Corner Arcs (1m radius) & 4 Corner Flags
  const wave = Math.sin(matchState.elapsedTime * 6) * 0.16;
  [-halfWidth, halfWidth].forEach((cx) => {
    [-halfLength, halfLength].forEach((cz) => {
      // Corner arc segments
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 3) * (Math.PI / 2);
        const sx = cx < 0 ? 1 : -1;
        const sz = cz < 0 ? 1 : -1;
        drawBox(
          cx + sx * Math.cos(a) * cornerArcRadius,
          0.02,
          cz + sz * Math.sin(a) * cornerArcRadius,
          0.2,
          lineH,
          0.35,
          textures.chalk,
          white,
          1,
          1,
          0,
          0,
          0,
          0.3
        );
      }

      // Flagpole + waving flag
      drawBox(cx, 0.75, cz, 0.08, 1.5, 0.08, textures.chalk, white);
      drawBox(
        cx + (cx < 0 ? 0.24 : -0.24),
        1.32,
        cz + wave,
        0.44,
        0.28,
        0.06,
        textures.chalk,
        cz < 0 ? CONFIG.colors.blueKit : CONFIG.colors.redKit
      );
    });
  });

  // Team Dugouts along West touchline
  [-12, 12].forEach((dz, i) => {
    drawBox(-halfWidth - 4.2, 1.0, dz, 2.2, 2.0, 7.5, textures.block, shadow);
    drawBox(
      -halfWidth - 4.2,
      2.05,
      dz,
      2.4,
      0.18,
      7.8,
      textures.chalk,
      i === 0 ? CONFIG.colors.blueKit : CONFIG.colors.redKit
    );
  });
}

function drawGoal(goalZ, outDir) {
  const { width, halfWidth, height, postRadius, depth } = CONFIG.goal;
  const thick = postRadius * 2;
  const backZ = goalZ + outDir * depth;

  // Two vertical white posts + crossbar (7.32m x 2.44m)
  drawBox(-halfWidth, height / 2, goalZ, thick, height, thick, textures.chalk);
  drawBox(halfWidth, height / 2, goalZ, thick, height, thick, textures.chalk);
  drawBox(0, height, goalZ, width + thick, thick, thick, textures.chalk);

  // Back frame stanchions
  [-halfWidth, halfWidth].forEach((px) => {
    drawBox(px, height / 2, backZ, thick * 0.8, height, thick * 0.8, textures.chalk);
    drawBox(px, height, (goalZ + backZ) / 2, thick * 0.8, thick * 0.8, depth, textures.chalk);
    drawBox(px, 0.05, (goalZ + backZ) / 2, thick * 0.8, 0.08, depth, textures.chalk);
  });
  drawBox(0, height, backZ, width, thick * 0.8, thick * 0.8, textures.chalk);

  // Visible Minecraft-style alpha-cutout goal net
  gl.disable(gl.CULL_FACE);
  drawBox(0, height / 2, backZ, width, height, 0.08, textures.goalNet, CONFIG.colors.white, 8, 3, 0, 0, 0, 0.25);
  drawBox(0, height, (goalZ + backZ) / 2, width, 0.08, depth, textures.goalNet, CONFIG.colors.white, 8, 3, 0, 0, 0, 0.25);
  [-halfWidth, halfWidth].forEach((px) => {
    drawBox(px, height / 2, (goalZ + backZ) / 2, 0.08, height, depth, textures.goalNet, CONFIG.colors.white, 3, 3, 0, 0, 0, 0.25);
  });
  gl.enable(gl.CULL_FACE);
}

function drawStadium() {
  const { halfWidth, halfLength } = CONFIG.pitch;
  const { outerLength, outerWidth, roofHeight } = CONFIG.stadium;
  const { standStone, standTrim, roofSteel, tunnelDark, white } = CONFIG.colors;

  // LED Advertising Boards surrounding the pitch
  [-1, 1].forEach((side) => {
    drawBox(side * (halfWidth + 5.6), 0.55, 0, 0.4, 1.1, CONFIG.pitch.length + 12, textures.banner, white, 18, 1);
  });
  [-1, 1].forEach((end) => {
    drawBox(0, 0.55, end * (halfLength + 6.5), CONFIG.pitch.width + 11.5, 1.1, 0.4, textures.banner, white, 12, 1);
  });

  // 4-Sided Multi-Tiered Minecraft Stands (leaving ~10m touchline & ~12.5m goal clearance)
  const tierDepth = 4.6;
  [-1, 1].forEach((side) => {
    for (let t = 0; t < 3; t += 1) {
      const tx = side * (halfWidth + 10.5 + t * 4.5);
      const th = 7 + t * 9.5; // Reaches ~26m
      drawBox(
        tx,
        th / 2,
        0,
        tierDepth,
        th,
        outerLength - 18,
        textures.block,
        t % 2 === 0 ? standStone : standTrim,
        2,
        16
      );
    }
    // Side Entrance Tunnel
    drawBox(side * (halfWidth + 8.3), 2.0, 0, 0.6, 4.0, 7.0, textures.block, tunnelDark);
  });

  [-1, 1].forEach((end) => {
    for (let t = 0; t < 3; t += 1) {
      const tz = end * (halfLength + 12.5 + t * 4.5);
      const th = 7 + t * 9.5;
      drawBox(
        0,
        th / 2,
        tz,
        outerWidth - 10,
        th,
        tierDepth,
        textures.block,
        t % 2 === 0 ? standStone : standTrim,
        16,
        2
      );
    }
    // End Entrance Tunnel
    drawBox(0, 2.0, end * (halfLength + 10.3), 8.0, 4.0, 0.6, textures.block, tunnelDark);

    // Large Stadium Screen & Stadium Banner at both ends
    drawBox(0, 29, end * (halfLength + 17), 22, 7.5, 1.2, textures.screen, white, 1, 1, 0, 0, 0, 0.15);
    drawBox(0, 17, end * (halfLength + 13.5), 34, 1.6, 0.5, textures.banner, white, 6, 1);
  });

  // Enclosed Stadium Roof & Supporting Beams (41m high, open central sky over pitch)
  const roofRimX = halfWidth + 9; // 43m
  const roofRimZ = halfLength + 11; // 63.5m
  const roofWidthSide = outerWidth / 2 - roofRimX; // 12m
  const roofDepthEnd = outerLength / 2 - roofRimZ; // 9m

  [-1, 1].forEach((side) => {
    drawBox(side * (roofRimX + roofWidthSide / 2), roofHeight, 0, roofWidthSide + 2, 1.4, outerLength, textures.block, roofSteel, 3, 18);
  });
  [-1, 1].forEach((end) => {
    drawBox(0, roofHeight, end * (roofRimZ + roofDepthEnd / 2), outerWidth, 1.4, roofDepthEnd + 2, textures.block, roofSteel, 16, 3);
  });

  // Roof Support Columns & 4 Corner Floodlights
  [-1, 1].forEach((sx) => {
    [-1, 1].forEach((sz) => {
      const cx = sx * (outerWidth / 2 - 2);
      const cz = sz * (outerLength / 2 - 2);
      drawBox(cx, roofHeight / 2, cz, 2.2, roofHeight, 2.2, textures.block, roofSteel);
      drawBox(sx * (roofRimX - 0.5), 36, sz * (roofRimZ - 0.5), 4.2, 2.6, 3.0, textures.chalk, [1, 0.96, 0.7], 1, 1, 0, 0, 0, 0);
    });
  });

  // Populated Minecraft Spectators (cheering wave + raised arms/flags on goals)
  const isGoal = matchState.mode === STATES.GOAL_CELEBRATION;
  const amp = isGoal ? 1.15 : 0.24;
  const speed = isGoal ? 12.0 : 4.2;

  for (let i = 0; i < CROWD.length; i += 1) {
    const c = CROWD[i];
    const hop = Math.max(0, Math.sin(matchState.elapsedTime * speed + c.phase)) * amp;
    drawBox(c.x, c.y + hop, c.z, 0.85, 1.15, 0.85, textures.block, c.color, 1, 1, c.facingYaw);
    drawBox(c.x, c.y + 0.88 + hop, c.z, 0.56, 0.56, 0.56, textures.chalk, [0.95, 0.78, 0.62], 1, 1, c.facingYaw);

    // During goal celebrations, spectators raise both cheering arms / flags!
    if (isGoal) {
      const cosY = Math.cos(c.facingYaw);
      const sinY = Math.sin(c.facingYaw);
      drawBox(c.x - 0.55 * cosY, c.y + 1.05 + hop, c.z + 0.55 * sinY, 0.24, 0.85, 0.24, textures.block, c.color, 1, 1, c.facingYaw);
      drawBox(c.x + 0.55 * cosY, c.y + 1.05 + hop, c.z - 0.55 * sinY, 0.24, 0.85, 0.24, textures.block, c.color, 1, 1, c.facingYaw);
    }
  }
}

function drawMinecraftPlayer(p) {
  const { blueKit, blueShorts, blueGkKit, redKit, redShorts, redGkKit, gkGloves, boots, shadow, white } =
    CONFIG.colors;

  const isGK = p.role === "gk";
  const jersey =
    p.team === "blue" ? (isGK ? blueGkKit : blueKit) : isGK ? redGkKit : redKit;
  const shorts = p.team === "blue" ? blueShorts : redShorts;

  const speed = Math.hypot(p.vx, p.vz);
  const isCelebrating = matchState.mode === STATES.GOAL_CELEBRATION && p.team === matchState.celebratingTeam;
  const swing = speed > 0.35 ? Math.sin(p.animPhase) * 0.45 : 0;
  let bobY = speed > 0.35 ? Math.abs(Math.cos(p.animPhase)) * 0.08 : 0;
  let armRaise = 0;
  let bodyDive = 0;

  if (isCelebrating) {
    bobY = Math.abs(Math.sin(p.animPhase)) * 0.65;
    armRaise = 2.2;
  } else if (p.diveTimer > 0) {
    const arc = Math.sin((p.diveTimer / 0.6) * Math.PI);
    bobY = arc * 0.6;
    bodyDive = p.diveDir * 1.1 * arc;
    armRaise = 1.7;
  }

  const kickPush = p.kickTimer > 0 ? Math.sin((1 - p.kickTimer / 0.32) * Math.PI) * 0.75 : 0;

  // Ground shadow
  drawBox(p.x, 0.03, p.z, 0.95, 0.04, 0.85, textures.chalk, shadow, 1, 1, 0, 0, 0, 0);

  // Active controlled player golden marker ring & overhead diamond indicator
  if (p === activePlayer && matchState.mode !== STATES.MENU) {
    drawBox(p.x, 0.04, p.z, 1.45, 0.05, 1.45, textures.chalk, [0.98, 0.82, 0.14], 1, 1, 0, 0, 0, 0);
    const hover = Math.sin(matchState.elapsedTime * 6) * 0.12;
    drawBox(p.x, 2.45 + hover + bobY, p.z, 0.32, 0.32, 0.32, textures.chalk, [0.98, 0.82, 0.14], 1, 1, matchState.elapsedTime * 3, 0, 0, 0);
  }

  const cosY = Math.cos(p.yaw);
  const sinY = Math.sin(p.yaw);
  const wx = (lx, lz) => p.x + lx * cosY + lz * sinY;
  const wz = (lx, lz) => p.z - lx * sinY + lz * cosY;

  // Legs (Shorts + Socks + Boots)
  [-1, 1].forEach((side) => {
    const legSwing = side === -1 ? swing : -swing - kickPush;
    const lx = side * 0.14;
    drawBox(wx(lx, legSwing * 0.18), 0.56 + bobY, wz(lx, legSwing * 0.18), 0.24, 0.34, 0.28, textures.block, shorts, 1, 1, p.yaw, legSwing, bodyDive);
    drawBox(wx(lx, legSwing * 0.26), 0.28 + bobY, wz(lx, legSwing * 0.26), 0.2, 0.32, 0.22, textures.block, white, 1, 1, p.yaw, legSwing, bodyDive);
    drawBox(wx(lx, legSwing * 0.28 + 0.05), 0.08 + bobY, wz(lx, legSwing * 0.28 + 0.05), 0.22, 0.14, 0.32, textures.block, boots, 1, 1, p.yaw, legSwing, bodyDive);
  });

  // Torso (Kit)
  drawBox(p.x, 1.08 + bobY, p.z, 0.56, 0.68, 0.34, textures.block, jersey, 1, 1, p.yaw, 0, bodyDive);

  // Arms
  [-1, 1].forEach((side) => {
    const armSwing = isCelebrating || p.diveTimer > 0 ? -armRaise : side * swing * 0.9;
    const ax = side * 0.39;
    const ay = isCelebrating || p.diveTimer > 0 ? 1.48 + bobY : 1.08 + bobY;
    drawBox(wx(ax, 0), ay, wz(ax, 0), 0.2, 0.6, 0.22, textures.block, isGK ? gkGloves : jersey, 1, 1, p.yaw, armSwing, bodyDive);
  });

  // Blocky Head + Hair
  drawBox(p.x, 1.66 + bobY, p.z, 0.44, 0.44, 0.44, textures.block, p.skin, 1, 1, p.yaw, 0, bodyDive);
  drawBox(p.x, 1.88 + bobY, p.z, 0.47, 0.16, 0.47, textures.block, p.hair, 1, 1, p.yaw, 0, bodyDive);
}

function drawFootball() {
  const r = CONFIG.ball.visualRadius;
  const shadowScale = Math.max(0.45, 1 - (ball.y - r) * 0.15);
  drawBox(ball.x, 0.03, ball.z, r * 2.2 * shadowScale, 0.04, r * 2.2 * shadowScale, textures.chalk, CONFIG.colors.shadow, 1, 1, 0, 0, 0, 0);
  drawBox(ball.x, ball.y, ball.z, r * 2, r * 2, r * 2, textures.football, CONFIG.colors.white, 1, 1, 0, ball.spinX, ball.spinZ);
}

function renderScene() {
  if (!gl) return;
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  lastBoundTexture = null;

  const aspect = canvas.width / Math.max(1, canvas.height);
  setPerspective(projMatrix, (CONFIG.cameras.fovDegrees * Math.PI) / 180, aspect, CONFIG.cameras.nearPlane, CONFIG.cameras.farPlane);
  setLookAt(viewMatrix, cameraState.x, cameraState.y, cameraState.z, cameraState.lookX, cameraState.lookY, cameraState.lookZ);
  mat4Multiply(vpMatrix, projMatrix, viewMatrix);
  gl.uniformMatrix4fv(shader.uView, false, viewMatrix);

  drawPitch();
  drawGoal(-CONFIG.pitch.halfLength, -1);
  drawGoal(CONFIG.pitch.halfLength, 1);
  drawStadium();
  players.forEach(drawMinecraftPlayer);
  drawFootball();
}

// ---------------------------------------------------------------------------
// 3 Camera Modes (ISOMETRIC -> BROADCAST -> THIRD_PERSON)
// ---------------------------------------------------------------------------
function getDesiredCamera() {
  const focusX = activePlayer ? activePlayer.x * 0.45 + ball.x * 0.55 : ball.x;
  const focusZ = activePlayer ? activePlayer.z * 0.45 + ball.z * 0.55 : ball.z;

  if (cameraState.mode === "broadcast") {
    const c = CONFIG.cameras.broadcast;
    return {
      x: c.offsetX,
      y: c.height,
      z: focusZ * 0.62 + c.offsetZ,
      lx: focusX * 0.35,
      ly: 0.8,
      lz: focusZ * 0.82,
      damp: c.damping
    };
  }

  if (cameraState.mode === "thirdPerson" && activePlayer) {
    const c = CONFIG.cameras.thirdPerson;
    const atkDir = getTeamAttackDir("blue");
    const swayX = Math.sin(activePlayer.yaw) * 1.8;
    return {
      x: activePlayer.x - swayX,
      y: c.height,
      z: activePlayer.z - atkDir * c.distance,
      lx: activePlayer.x + swayX * 0.5,
      ly: 1.2,
      lz: activePlayer.z + atkDir * c.lookAhead,
      damp: c.damping
    };
  }

  // Default: CAMERA 1 — ISOMETRIC (elevated diagonal view inside stadium bowl)
  const c = CONFIG.cameras.isometric;
  return {
    x: focusX * 0.35 + c.offsetX,
    y: c.height,
    z: focusZ * 0.42 + c.offsetZ,
    lx: focusX * 0.55,
    ly: 0.6,
    lz: focusZ * 0.65,
    damp: c.damping
  };
}

function snapCamera() {
  const d = getDesiredCamera();
  cameraState.x = d.x;
  cameraState.y = d.y;
  cameraState.z = d.z;
  cameraState.lookX = d.lx;
  cameraState.lookY = d.ly;
  cameraState.lookZ = d.lz;
}

function updateCamera(deltaSeconds) {
  const d = getDesiredCamera();
  const t = 1 - Math.exp(-d.damp * deltaSeconds);
  cameraState.x += (d.x - cameraState.x) * t;
  cameraState.y += (d.y - cameraState.y) * t;
  cameraState.z += (d.z - cameraState.z) * t;
  cameraState.lookX += (d.lx - cameraState.lookX) * t;
  cameraState.lookY += (d.ly - cameraState.lookY) * t;
  cameraState.lookZ += (d.lz - cameraState.lookZ) * t;
}

// ---------------------------------------------------------------------------
// Pitch Radar
// ---------------------------------------------------------------------------
function drawRadar() {
  if (!radarCtx) return;
  const w = radarCanvas.width;
  const h = radarCanvas.height;
  const pad = 5;
  const mw = w - pad * 2;
  const mh = h - pad * 2;
  const toX = (wx) => pad + ((wx + CONFIG.pitch.halfWidth) / CONFIG.pitch.width) * mw;
  const toY = (wz) => pad + ((wz + CONFIG.pitch.halfLength) / CONFIG.pitch.length) * mh;

  radarCtx.clearRect(0, 0, w, h);
  radarCtx.fillStyle = "rgba(22, 108, 48, 0.9)";
  radarCtx.fillRect(pad, pad, mw, mh);

  radarCtx.strokeStyle = "rgba(255,255,255,0.75)";
  radarCtx.lineWidth = 1;
  radarCtx.strokeRect(pad, pad, mw, mh);
  radarCtx.beginPath();
  radarCtx.moveTo(pad, h / 2);
  radarCtx.lineTo(w - pad, h / 2);
  radarCtx.stroke();

  players.forEach((p) => {
    const px = toX(p.x);
    const py = toY(p.z);
    if (p === activePlayer) {
      radarCtx.strokeStyle = "#facc15";
      radarCtx.lineWidth = 1.6;
      radarCtx.beginPath();
      radarCtx.arc(px, py, 5, 0, Math.PI * 2);
      radarCtx.stroke();
    }
    radarCtx.fillStyle = p.team === "blue" ? "#3b82f6" : "#ef4444";
    radarCtx.beginPath();
    radarCtx.arc(px, py, 3, 0, Math.PI * 2);
    radarCtx.fill();
  });

  radarCtx.fillStyle = "#fde047";
  radarCtx.beginPath();
  radarCtx.arc(toX(ball.x), toY(ball.z), 2.6, 0, Math.PI * 2);
  radarCtx.fill();
}

// ---------------------------------------------------------------------------
// Movement Input (Camera-Relative Across All 3 Views)
// ---------------------------------------------------------------------------
function getMoveInput() {
  let sf = 0;
  let sr = 0;
  if (keysDown.has("KeyW") || keysDown.has("ArrowUp") || touchState.up) sf += 1;
  if (keysDown.has("KeyS") || keysDown.has("ArrowDown") || touchState.down) sf -= 1;
  if (keysDown.has("KeyD") || keysDown.has("ArrowRight") || touchState.right) sr += 1;
  if (keysDown.has("KeyA") || keysDown.has("ArrowLeft") || touchState.left) sr -= 1;

  const mag = Math.hypot(sf, sr);
  const sprint = keysDown.has("ShiftLeft") || keysDown.has("ShiftRight") || touchState.sprint;
  if (mag === 0) return { x: 0, z: 0, mag: 0, sprint };

  // Compute horizontal forward & right vectors from the current camera orientation
  let fx = cameraState.lookX - cameraState.x;
  let fz = cameraState.lookZ - cameraState.z;
  const fl = Math.hypot(fx, fz) || 1;
  fx /= fl;
  fz /= fl;

  const rx = -fz;
  const rz = fx;
  const nf = sf / mag;
  const nr = sr / mag;
  const wx = fx * nf + rx * nr;
  const wz = fz * nf + rz * nr;
  const wl = Math.hypot(wx, wz) || 1;

  return { x: wx / wl, z: wz / wl, mag, sprint };
}

// ---------------------------------------------------------------------------
// Gameplay Simulation: Movement, AI, Collisions, Goals & Match States
// ---------------------------------------------------------------------------
function clampPlayer(p) {
  const hw = CONFIG.pitch.halfWidth - CONFIG.player.radius;
  const hl = CONFIG.pitch.halfLength - CONFIG.player.radius;
  p.x = Math.max(-hw, Math.min(hw, p.x));
  p.z = Math.max(-hl, Math.min(hl, p.z));
}

function steerToward(p, tx, tz, speed, dt) {
  const dx = tx - p.x;
  const dz = tz - p.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.25) {
    p.vx = 0;
    p.vz = 0;
    return;
  }
  p.vx = (dx / d) * speed;
  p.vz = (dz / d) * speed;
  p.x += p.vx * dt;
  p.z += p.vz * dt;

  const targetYaw = Math.atan2(p.vx, p.vz);
  let diff = targetYaw - p.yaw;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  p.yaw += diff * Math.min(1, dt * CONFIG.player.turnSpeed);
  clampPlayer(p);
}

function separatePlayers() {
  const minDist = CONFIG.player.radius * 2;
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.001 && d < minDist) {
        const push = (minDist - d) * 0.5;
        const nx = dx / d;
        const nz = dz / d;
        a.x -= nx * push;
        a.z -= nz * push;
        b.x += nx * push;
        b.z += nz * push;
      }
    }
  }
}

function updateOutfieldAI(p, dt) {
  if (p.aiCooldown > 0) p.aiCooldown = Math.max(0, p.aiCooldown - dt);

  const atkDir = getTeamAttackDir(p.team);
  const teamHasBall = ball.carrier && ball.carrier.team === p.team;

  if (ball.carrier === p) {
    const goalZ = atkDir * CONFIG.pitch.halfLength;
    const distGoal = Math.hypot(p.x, goalZ - p.z);

    if (distGoal < CONFIG.ai.shootDistance && p.aiCooldown <= 0) {
      executeShot(p, null);
      p.aiCooldown = 1.0;
      return;
    }

    const nearestOpp = players
      .filter((o) => o.team !== p.team && o.role !== "gk")
      .reduce((m, o) => Math.min(m, Math.hypot(o.x - p.x, o.z - p.z)), Infinity);

    if (nearestOpp < 4.5 && p.aiCooldown <= 0) {
      const mate = findBestPassTarget(p);
      if (mate && (mate.z - p.z) * atkDir > 1) {
        executePass(p, mate);
        p.aiCooldown = 1.0;
        return;
      }
    }

    steerToward(p, p.x * 0.72, goalZ, CONFIG.ai.opponentWalkSpeed, dt);
    return;
  }

  // Closest AI defender on the non-possessing team presses the ball
  const teamAI = players.filter((o) => o.team === p.team && o.role !== "gk" && o !== activePlayer);
  teamAI.sort((a, b) => Math.hypot(a.x - ball.x, a.z - ball.z) - Math.hypot(b.x - ball.x, b.z - ball.z));
  if (!teamHasBall && teamAI[0] === p) {
    steerToward(p, ball.x, ball.z, CONFIG.ai.opponentSprintSpeed, dt);
    return;
  }

  // Attacking/defending support shape
  const lead = teamHasBall ? atkDir * 15 : -atkDir * 8;
  const targetZ = Math.max(
    -CONFIG.pitch.halfLength + 9,
    Math.min(CONFIG.pitch.halfLength - 9, -atkDir * p.depthZ * 0.4 + ball.z * 0.6 + lead)
  );
  const targetX = p.sideX + Math.sin(matchState.elapsedTime * 1.2 + p.num) * 2.4;
  const spd = p.team === "blue" ? CONFIG.ai.teammateSpeed : CONFIG.ai.opponentWalkSpeed;
  steerToward(p, targetX, targetZ, spd, dt);
}

function updateGoalkeeperAI(gk, dt) {
  if (gk.aiCooldown > 0) gk.aiCooldown = Math.max(0, gk.aiCooldown - dt);

  const atkDir = getTeamAttackDir(gk.team);
  const homeGoalZ = -atkDir * (CONFIG.pitch.halfLength - 2.2);

  if (ball.carrier === gk) {
    if (gk.aiCooldown <= 0) {
      const mate = players.find((p) => p.team === gk.team && p.role !== "gk");
      if (mate) executePass(gk, mate);
    }
    return;
  }

  const maxX = CONFIG.goal.halfWidth * 0.85;
  const trackX = Math.max(-maxX, Math.min(maxX, ball.x * 0.68));
  const trackZ = Math.abs(ball.z - homeGoalZ) < 14 ? homeGoalZ + atkDir * 1.4 : homeGoalZ;

  steerToward(gk, trackX, trackZ, CONFIG.ai.gkSpeed, dt);
  gk.yaw = atkDir > 0 ? 0 : Math.PI;

  // Attempt save on incoming shots
  if (!ball.carrier && ball.pickupLockTimer <= 0) {
    const d = Math.hypot(ball.x - gk.x, ball.z - gk.z);
    if (d < CONFIG.ai.gkSaveRadius && ball.y < CONFIG.goal.height) {
      if (Math.hypot(ball.vx, ball.vz) > 13) {
        gk.diveTimer = 0.6;
        gk.diveDir = ball.x >= gk.x ? -1 : 1;
        AudioEngine.playTackle();
        showBanner("SAVE!", "banner-info");
        window.setTimeout(() => {
          if (matchState.mode === STATES.PLAYING) hideBanner();
        }, 900);
      }
      ball.carrier = gk;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      gk.aiCooldown = 0.7;
    }
  }
}

function triggerGoal(scoringTeam) {
  if (matchState.mode !== STATES.PLAYING) return;

  if (scoringTeam === "blue") {
    matchState.blueScore += 1;
    matchState.nextKickoffTeam = "red";
    showBanner(
      `GOAL! BLUE SCORES! (${matchState.blueScore} - ${matchState.redScore})`,
      "banner-goal-blue"
    );
  } else {
    matchState.redScore += 1;
    matchState.nextKickoffTeam = "blue";
    showBanner(
      `GOAL! RED SCORES! (${matchState.blueScore} - ${matchState.redScore})`,
      "banner-goal-red"
    );
  }

  matchState.celebratingTeam = scoringTeam;
  matchState.scorer = ball.carrier || players.find((p) => p.team === scoringTeam && p.role === "fwd");
  matchState.mode = STATES.GOAL_CELEBRATION;
  matchState.stateTimer = CONFIG.match.goalCelebrationSeconds;
  ball.carrier = null;

  players.forEach((p) => {
    p.vx = 0;
    p.vz = 0;
  });

  AudioEngine.playWhistle(false);
  AudioEngine.playGoalFanfare();
  updateHUD();
}

function handleGoalpostAndCrossbarCollisions() {
  const { halfLength } = CONFIG.pitch;
  const { halfWidth, height, postRadius } = CONFIG.goal;
  const hitR = postRadius + CONFIG.ball.physicsRadius;

  [-halfLength, halfLength].forEach((gz) => {
    // Left & right goalposts
    [-halfWidth, halfWidth].forEach((px) => {
      if (ball.y <= height + hitR) {
        const dx = ball.x - px;
        const dz = ball.z - gz;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.001 && dist < hitR) {
          const nx = dx / dist;
          const nz = dz / dist;
          ball.x = px + nx * hitR;
          ball.z = gz + nz * hitR;
          const dot = ball.vx * nx + ball.vz * nz;
          if (dot < 0) {
            ball.vx = (ball.vx - 2 * dot * nx) * CONFIG.ball.postBounce;
            ball.vz = (ball.vz - 2 * dot * nz) * CONFIG.ball.postBounce;
            AudioEngine.playTackle();
          }
        }
      }
    });

    // Horizontal crossbar
    if (Math.abs(ball.x) <= halfWidth + postRadius) {
      const dy = ball.y - height;
      const dz = ball.z - gz;
      const dist = Math.hypot(dy, dz);
      if (dist > 0.001 && dist < hitR) {
        const ny = dy / dist;
        const nz = dz / dist;
        ball.y = height + ny * hitR;
        ball.z = gz + nz * hitR;
        const dot = ball.vy * ny + ball.vz * nz;
        if (dot < 0) {
          ball.vy = (ball.vy - 2 * dot * ny) * CONFIG.ball.postBounce;
          ball.vz = (ball.vz - 2 * dot * nz) * CONFIG.ball.postBounce;
          AudioEngine.playTackle();
        }
      }
    }
  });
}

function checkValidGoal() {
  if (matchState.mode !== STATES.PLAYING) return false;

  const { halfLength } = CONFIG.pitch;
  const { halfWidth, height } = CONFIG.goal;
  const r = CONFIG.ball.physicsRadius;

  // Entire ball must cross the goal plane inside both posts and below crossbar
  if (Math.abs(ball.x) < halfWidth - r && ball.y < height - r) {
    if (ball.z < -halfLength - r) {
      const scoringTeam = matchState.blueAttackDir === -1 ? "blue" : "red";
      ball.vx *= 0.22;
      ball.vz *= 0.22;
      triggerGoal(scoringTeam);
      return true;
    }
    if (ball.z > halfLength + r) {
      const scoringTeam = matchState.blueAttackDir === 1 ? "blue" : "red";
      ball.vx *= 0.22;
      ball.vz *= 0.22;
      triggerGoal(scoringTeam);
      return true;
    }
  }
  return false;
}

function triggerRestartState(type, team, rx, rz) {
  matchState.mode = type;
  matchState.stateTimer = CONFIG.match.restartPauseSeconds;
  matchState.restartMeta = { type, team, rx, rz };

  ball.carrier = null;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.x = rx;
  ball.z = rz;
  ball.y = CONFIG.ball.visualRadius;

  AudioEngine.playWhistle(false);
  const label = type === STATES.THROW_IN ? "THROW-IN" : type === STATES.CORNER ? "CORNER KICK" : "GOAL KICK";
  showBanner(`${team.toUpperCase()} ${label}`, "banner-info");
}

function updateBall(dt) {
  if (ball.pickupLockTimer > 0) ball.pickupLockTimer = Math.max(0, ball.pickupLockTimer - dt);

  const { halfWidth, halfLength } = CONFIG.pitch;
  const { halfWidth: halfGoal, depth: goalDepth } = CONFIG.goal;
  const r = CONFIG.ball.physicsRadius;

  if (ball.carrier) {
    const c = ball.carrier;
    ball.x = c.x + Math.sin(c.yaw) * CONFIG.player.dribbleOffset;
    ball.z = c.z + Math.cos(c.yaw) * CONFIG.player.dribbleOffset;
    ball.y = CONFIG.ball.visualRadius;
    ball.spinX += Math.hypot(c.vx, c.vz) * dt * 2.2;

    if (checkValidGoal()) return;

    // Opposing tackle check
    players.forEach((other) => {
      if (other.team === c.team || other.role === "gk" || other.tackleCooldown > 0 || c.tackleCooldown > 0) return;
      if (Math.hypot(other.x - ball.x, other.z - ball.z) < CONFIG.player.tackleRadius) {
        ball.carrier = other;
        ball.lastTouchTeam = other.team;
        c.tackleCooldown = CONFIG.player.tackleCooldown;
        other.tackleCooldown = 0.5;
        AudioEngine.playTackle();
        if (other.team === "blue") activePlayer = other;
      }
    });
    return;
  }

  // Free ball motion & net containment
  ball.vy -= CONFIG.ball.gravity * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.spinX += ball.vz * dt * 1.3;
  ball.spinZ -= ball.vx * dt * 1.3;

  if (ball.y <= CONFIG.ball.visualRadius) {
    ball.y = CONFIG.ball.visualRadius;
    ball.vy = ball.vy < -1.4 ? -ball.vy * CONFIG.ball.bounceRestitution : 0;
    const fric = Math.exp(-CONFIG.ball.groundFriction * dt);
    ball.vx *= fric;
    ball.vz *= fric;
  }

  // Keep ball caught inside the goal net during celebrations
  if (matchState.mode === STATES.GOAL_CELEBRATION) {
    ball.x = Math.max(-halfGoal + 0.3, Math.min(halfGoal - 0.3, ball.x));
    if (ball.z < -halfLength - goalDepth + 0.3) {
      ball.z = -halfLength - goalDepth + 0.3;
      ball.vz = 0;
      ball.vx *= 0.6;
    } else if (ball.z > halfLength + goalDepth - 0.3) {
      ball.z = halfLength + goalDepth - 0.3;
      ball.vz = 0;
      ball.vx *= 0.6;
    }
    return;
  }

  handleGoalpostAndCrossbarCollisions();
  if (checkValidGoal()) return;

  // Out-of-bounds checks (Throw-in / Corner / Goal Kick)
  if (matchState.mode === STATES.PLAYING) {
    if (Math.abs(ball.x) > halfWidth + r) {
      const team = ball.lastTouchTeam === "blue" ? "red" : "blue";
      const rx = Math.sign(ball.x) * (halfWidth - 1.0);
      const rz = Math.max(-halfLength + 2, Math.min(halfLength - 2, ball.z));
      triggerRestartState(STATES.THROW_IN, team, rx, rz);
      return;
    }

    if (Math.abs(ball.z) > halfLength + r && Math.abs(ball.x) >= halfGoal) {
      // Determine which team is defending this goal line
      const defendingTeam =
        ball.z < 0
          ? matchState.blueAttackDir === -1
            ? "red"
            : "blue"
          : matchState.blueAttackDir === 1
          ? "red"
          : "blue";
      const attackingTeam = defendingTeam === "blue" ? "red" : "blue";

      if (ball.lastTouchTeam === attackingTeam) {
        const gkZ = ball.z < 0 ? -halfLength + 4.0 : halfLength - 4.0;
        triggerRestartState(STATES.GOAL_KICK, defendingTeam, 0, gkZ);
      } else {
        const cx = ball.x >= 0 ? halfWidth - 1.4 : -halfWidth + 1.4;
        const cz = ball.z < 0 ? -halfLength + 1.4 : halfLength - 1.4;
        triggerRestartState(STATES.CORNER, attackingTeam, cx, cz);
      }
      return;
    }
  }

  // Loose ball pickup
  if (matchState.mode === STATES.PLAYING && ball.pickupLockTimer <= 0 && ball.y < 1.45) {
    for (let i = 0; i < players.length; i += 1) {
      const p = players[i];
      if (p.role === "gk" || p.tackleCooldown > 0) continue;
      if (Math.hypot(p.x - ball.x, p.z - ball.z) < CONFIG.player.controlRadius) {
        ball.carrier = p;
        ball.lastTouchTeam = p.team;
        if (p.team === "blue") activePlayer = p;
        break;
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Main Update Loop
// ---------------------------------------------------------------------------
function updateMatch(dt, moveInput) {
  const m = matchState.mode;
  if (m === STATES.MENU || m === STATES.PAUSED || m === STATES.HALFTIME || m === STATES.FULL_TIME) {
    updateCamera(dt);
    return;
  }

  matchState.elapsedTime += dt;

  if (m === STATES.KICKOFF) {
    matchState.stateTimer -= dt;
    updateCamera(dt);
    if (matchState.stateTimer <= 0) {
      matchState.mode = STATES.PLAYING;
      hideBanner();
    }
    return;
  }

  if (m === STATES.THROW_IN || m === STATES.CORNER || m === STATES.GOAL_KICK) {
    matchState.stateTimer -= dt;
    updateCamera(dt);
    if (matchState.stateTimer <= 0 && matchState.restartMeta) {
      const { type, team, rx, rz } = matchState.restartMeta;
      const taker =
        type === STATES.GOAL_KICK
          ? players.find((p) => p.team === team && p.role === "gk")
          : players
              .filter((p) => p.team === team && p.role !== "gk")
              .sort((a, b) => Math.hypot(a.x - rx, a.z - rz) - Math.hypot(b.x - rx, b.z - rz))[0];

      if (taker) {
        taker.x = rx;
        taker.z = rz;
        taker.yaw = getTeamAttackDir(team) > 0 ? 0 : Math.PI;
        ball.carrier = taker;
        ball.lastTouchTeam = team;
        if (team === "blue") activePlayer = taker;
      }
      matchState.restartMeta = null;
      matchState.mode = STATES.PLAYING;
      hideBanner();
      updateHUD();
    }
    return;
  }

  if (m === STATES.GOAL_CELEBRATION) {
    matchState.stateTimer -= dt;
    updateBall(dt);

    // Scoring player & teammates celebrate (jumping, raised arms, grouping near scorer)
    players.forEach((p) => {
      if (p.team === matchState.celebratingTeam) {
        p.animPhase += dt * 11;
        if (matchState.scorer && p !== matchState.scorer && p.role !== "gk") {
          const dx = matchState.scorer.x - p.x;
          const dz = matchState.scorer.z - p.z;
          const d = Math.hypot(dx, dz);
          if (d > 2.6) {
            p.x += (dx / d) * 4.5 * dt;
            p.z += (dz / d) * 4.5 * dt;
            p.yaw = Math.atan2(dx, dz);
          }
        }
      }
    });

    updateCamera(dt);
    if (matchState.stateTimer <= 0) {
      AudioEngine.setGoalCheer(false);
      hideBanner();
      resetForKickoff(matchState.nextKickoffTeam);
      matchState.mode = STATES.KICKOFF;
      matchState.stateTimer = CONFIG.match.kickoffSeconds;
      snapCamera();
      AudioEngine.playWhistle(false);
      showBanner("CENTRE KICK OFF!", "banner-info");
      updateHUD();
    }
    return;
  }

  // Active Match Play (STATES.PLAYING)
  matchState.remainingSeconds -= dt;
  if (matchState.remainingSeconds <= 0) {
    matchState.remainingSeconds = 0;
    AudioEngine.setCrowdActive(false);
    hideBanner();

    if (matchState.half === 1) {
      matchState.mode = STATES.HALFTIME;
      AudioEngine.playWhistle(false);
    } else {
      matchState.mode = STATES.FULL_TIME;
      AudioEngine.playWhistle(true);
    }
    updateHUD();
    syncScreens();
    return;
  }

  // Update all 10 players
  players.forEach((p) => {
    if (p.kickTimer > 0) p.kickTimer = Math.max(0, p.kickTimer - dt);
    if (p.diveTimer > 0) p.diveTimer = Math.max(0, p.diveTimer - dt);
    if (p.tackleCooldown > 0) p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);

    if (p === activePlayer) {
      if (moveInput.mag > 0.05) {
        const spd = moveInput.sprint ? CONFIG.player.sprintSpeed : CONFIG.player.walkSpeed;
        p.vx = moveInput.x * spd;
        p.vz = moveInput.z * spd;
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        p.animPhase += (moveInput.sprint ? 14 : 10) * dt;

        const targetYaw = Math.atan2(p.vx, p.vz);
        let diff = targetYaw - p.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.yaw += diff * Math.min(1, dt * CONFIG.player.turnSpeed);
        clampPlayer(p);
      } else {
        p.vx = 0;
        p.vz = 0;
      }
    } else if (p.role === "gk") {
      updateGoalkeeperAI(p, dt);
    } else {
      updateOutfieldAI(p, dt);
    }

    if (p !== activePlayer && Math.hypot(p.vx, p.vz) > 0.35) {
      p.animPhase += 10.5 * dt;
    }
  });

  separatePlayers();
  updateBall(dt);
  updateCamera(dt);
  updateHUD();
}

function gameLoop(timestamp) {
  if (!matchState.lastFrameTime) matchState.lastFrameTime = timestamp;
  const dt = Math.min((timestamp - matchState.lastFrameTime) / 1000, 0.05);
  matchState.lastFrameTime = timestamp;

  updateMatch(dt, getMoveInput());
  renderScene();

  const m = matchState.mode;
  if (m !== STATES.MENU && m !== STATES.HALFTIME && m !== STATES.FULL_TIME) {
    drawRadar();
  }

  window.requestAnimationFrame(gameLoop);
}

// ---------------------------------------------------------------------------
// Input & Event Wiring
// ---------------------------------------------------------------------------
function handleResize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.floor(window.innerWidth * dpr));
  const h = Math.max(1, Math.floor(window.innerHeight * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
}

function bindHold(id, prop) {
  const el = document.getElementById(id);
  if (!el) return;
  const on = (e) => {
    e.preventDefault();
    touchState[prop] = true;
  };
  const off = () => {
    touchState[prop] = false;
  };
  el.addEventListener("pointerdown", on);
  el.addEventListener("pointerup", off);
  el.addEventListener("pointerleave", off);
  el.addEventListener("pointercancel", off);
}

function init() {
  createTeams();
  resetForKickoff("blue");
  matchState.mode = STATES.MENU;
  snapCamera();
  handleResize();

  if (!initWebGL()) return;

  // Camera option buttons (Main Menu + Pause Menu + HUD)
  camOptionBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      AudioEngine.playMenuClick();
      setCameraMode(btn.dataset.cam);
      btn.blur();
    });
  });

  cameraHudBtn.addEventListener("click", () => {
    cycleCameraMode();
    cameraHudBtn.blur();
  });

  [soundHudBtn, menuSoundBtn, pauseSoundBtn].forEach((btn) => {
    btn.addEventListener("click", () => {
      AudioEngine.toggleMute();
      btn.blur();
    });
  });

  playBtn.addEventListener("click", () => {
    startMatch();
    playBtn.blur();
  });
  playAgainBtn.addEventListener("click", () => {
    startMatch();
    playAgainBtn.blur();
  });
  restartMatchBtn.addEventListener("click", () => {
    startMatch();
    restartMatchBtn.blur();
  });
  continueBtn.addEventListener("click", () => {
    startSecondHalf();
    continueBtn.blur();
  });
  pauseHudBtn.addEventListener("click", () => {
    togglePause();
    pauseHudBtn.blur();
  });
  resumeBtn.addEventListener("click", () => {
    togglePause();
    resumeBtn.blur();
  });
  pauseMainMenuBtn.addEventListener("click", () => {
    goToMainMenu();
    pauseMainMenuBtn.blur();
  });
  ftMainMenuBtn.addEventListener("click", () => {
    goToMainMenu();
    ftMainMenuBtn.blur();
  });

  bindHold("btnUp", "up");
  bindHold("btnDown", "down");
  bindHold("btnLeft", "left");
  bindHold("btnRight", "right");
  bindHold("btnSprint", "sprint");

  document.getElementById("btnSwitch").addEventListener("click", (e) => {
    switchControlledPlayer();
    e.currentTarget.blur();
  });
  document.getElementById("btnPass").addEventListener("click", (e) => {
    if (matchState.mode === STATES.PLAYING) {
      const mate = findBestPassTarget();
      if (mate) executePass(activePlayer, mate);
    }
    e.currentTarget.blur();
  });
  document.getElementById("btnShoot").addEventListener("click", (e) => {
    if (matchState.mode === STATES.PLAYING) {
      executeShot(activePlayer, getMoveInput());
    }
    e.currentTarget.blur();
  });

  window.addEventListener("keydown", (e) => {
    keysDown.add(e.code);

    if (e.key === "Escape") {
      if (!e.repeat) togglePause();
      return;
    }

    if (e.key === "v" || e.key === "V") {
      if (!e.repeat) cycleCameraMode();
      return;
    }

    if (e.key === "m" || e.key === "M") {
      if (!e.repeat) AudioEngine.toggleMute();
      return;
    }

    if (matchState.mode !== STATES.PLAYING) return;

    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }

    if (!e.repeat) {
      if (e.key === "f" || e.key === "F") {
        const mate = findBestPassTarget();
        if (mate) executePass(activePlayer, mate);
      } else if (e.code === "Space") {
        executeShot(activePlayer, getMoveInput());
      } else if (e.key === "e" || e.key === "E") {
        switchControlledPlayer();
      }
    }
  });

  window.addEventListener("keyup", (e) => keysDown.delete(e.code));
  window.addEventListener("blur", () => {
    keysDown.clear();
    Object.keys(touchState).forEach((k) => {
      touchState[k] = false;
    });
  });
  window.addEventListener("resize", handleResize);

  syncCameraButtons();
  syncSoundButtons();
  syncScreens();
  updateHUD();
  renderScene();
  window.requestAnimationFrame(gameLoop);
}

init();
