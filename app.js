const STORAGE_KEY = "rutiamigo-state-v1";
const TIMER_CIRCUMFERENCE = 326.73;

const petConfig = {
  name: "Pompon",
  levels: [
    { level: 1, minPoints: 0, stage: "Explorador", message: "Listo para empezar contigo" },
    { level: 2, minPoints: 50, stage: "Compañero", message: "Aprendió a celebrar tus logros" },
    { level: 3, minPoints: 120, stage: "Guardián", message: "Te acompaña en rutinas largas" },
    { level: 4, minPoints: 220, stage: "Héroe", message: "Brilla cuando completas misiones" }
  ],
  moods: [
    { minTasks: 0, name: "Calmo", text: "Esperando tu primera misión", className: "mood-calm" },
    { minTasks: 1, name: "Feliz", text: "Feliz por tu progreso", className: "mood-happy" },
    { minTasks: 4, name: "Orgulloso", text: "Muy orgulloso de tus pasos", className: "mood-proud" },
    { minTasks: 8, name: "Energizado", text: "Energía tranquila activada", className: "mood-energized" }
  ],
  accessories: [
    { id: "visor", name: "Visor azul", unlockPoints: 0, symbol: "▰" },
    { id: "cape", name: "Capa mini", unlockPoints: 40, symbol: "◢" },
    { id: "badge", name: "Medalla XP", unlockPoints: 90, symbol: "★" },
    { id: "crown", name: "Corona calma", unlockPoints: 160, symbol: "♛" }
  ]
};

const defaultState = {
  childName: "Santi",
  points: 0,
  todayStars: 0,
  sound: true,
  routines: [
    {
      id: "morning",
      name: "Mañana",
      icon: "☀",
      steps: [
        { title: "Lavarse la cara", icon: "◌", seconds: 90, points: 5 },
        { title: "Vestirse", icon: "▣", seconds: 180, points: 8 },
        { title: "Desayunar", icon: "◉", seconds: 300, points: 10 },
        { title: "Preparar mochila", icon: "▰", seconds: 120, points: 7 }
      ]
    },
    {
      id: "homework",
      name: "Tarea escolar",
      icon: "✎",
      steps: [
        { title: "Preparar útiles", icon: "▤", seconds: 120, points: 5 },
        { title: "Leer consigna", icon: "◎", seconds: 90, points: 5 },
        { title: "Trabajar 10 minutos", icon: "✍", seconds: 600, points: 12 },
        { title: "Guardar todo", icon: "□", seconds: 120, points: 6 }
      ]
    },
    {
      id: "afternoon",
      name: "Tarde",
      icon: "◍",
      steps: [
        { title: "Lavarse las manos", icon: "◇", seconds: 60, points: 5 },
        { title: "Sentarse a merendar", icon: "●", seconds: 240, points: 8 },
        { title: "Llevar plato a la cocina", icon: "◻", seconds: 90, points: 5 }
      ]
    },
    {
      id: "night",
      name: "Noche",
      icon: "☾",
      steps: [
        { title: "Guardar juguetes", icon: "⬡", seconds: 180, points: 8 },
        { title: "Ponerse pijama", icon: "☾", seconds: 150, points: 7 },
        { title: "Cepillarse los dientes", icon: "▱", seconds: 120, points: 7 },
        { title: "Elegir cuento", icon: "▥", seconds: 120, points: 5 }
      ]
    }
  ],
  rewards: [
    { title: "Elegir un cuento", cost: 20 },
    { title: "Sticker para Mimo", cost: 30 },
    { title: "10 minutos de juego", cost: 45 },
    { title: "Elegir música tranquila", cost: 25 }
  ]
};

let state = loadState();
let currentScreen = "homeScreen";
let activeRoutine = null;
let activeStepIndex = 0;
let completedSteps = new Set();
let remainingSeconds = 0;
let totalSeconds = 0;
let timerId = null;
let paused = false;

const screens = [...document.querySelectorAll(".screen")];
const screenTitle = document.querySelector("#screenTitle");
const screenEyebrow = document.querySelector("#screenEyebrow");
const backButton = document.querySelector("#backButton");
const settingsButton = document.querySelector("#settingsButton");

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return structuredClone(defaultState);
  try {
    const parsed = JSON.parse(saved);
    const clean = structuredClone(defaultState);
    clean.childName = parsed.childName || clean.childName;
    clean.points = Number(parsed.points) || 0;
    clean.todayStars = Number(parsed.todayStars) || 0;
    clean.sound = typeof parsed.sound === "boolean" ? parsed.sound : clean.sound;

    if (Array.isArray(parsed.routines) && parsed.routines.length) {
      clean.routines = parsed.routines
        .filter((routine) => routine && Array.isArray(routine.steps))
        .map((routine, index) => ({
          id: routine.id || `routine-${index}`,
          name: routine.name || `Rutina ${index + 1}`,
          icon: routine.icon || "◎",
          steps: routine.steps
            .filter((step) => step && step.title)
            .map((step) => ({
              title: String(step.title).slice(0, 32),
              icon: step.icon || "◌",
              seconds: Math.max(30, Number(step.seconds) || 60),
              points: Math.max(1, Number(step.points) || 5)
            }))
        }))
        .filter((routine) => routine.steps.length);
      if (!clean.routines.length) clean.routines = structuredClone(defaultState.routines);
    }

    if (Array.isArray(parsed.rewards) && parsed.rewards.length) {
      clean.rewards = parsed.rewards
        .filter((reward) => reward && reward.title)
        .map((reward) => ({
          title: String(reward.title).slice(0, 40),
          cost: Math.max(1, Number(reward.cost) || 10)
        }));
      if (!clean.rewards.length) clean.rewards = structuredClone(defaultState.rewards);
    }

    return clean;
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function showScreen(id, title, eyebrow = "Modo enfoque") {
  currentScreen = id;
  screens.forEach((screen) => screen.classList.toggle("active", screen.id === id));
  screenTitle.textContent = title;
  screenEyebrow.textContent = eyebrow;
  backButton.style.visibility = id === "homeScreen" ? "hidden" : "visible";
  document.body.classList.toggle("is-home", id === "homeScreen");
  if (id !== "taskScreen") stopTimer();
}

function updateHome() {
  const totalTasks = state.routines.reduce((sum, routine) => sum + routine.steps.length, 0);
  const completedToday = Math.min(state.todayStars, totalTasks);
  const progress = totalTasks === 0 ? 0 : Math.round((completedToday / totalTasks) * 100);
  const nextRoutine = state.routines[0];
  const nextStep = nextRoutine.steps[0];
  const level = Math.max(1, Math.floor(state.points / 50) + 1);
  const levelProgress = Math.min(100, state.points % 50 * 2);

  document.querySelector("#playerLevel").textContent = level;
  document.querySelector("#levelProgress").style.width = `${levelProgress}%`;
  document.querySelector("#todayStars").textContent = state.todayStars;
  document.querySelector("#totalPoints").textContent = `${state.points} / 100 XP`;
  document.querySelector("#missionIcon").textContent = nextStep.icon;
  document.querySelector("#missionTitle").textContent = nextStep.title;
  document.querySelector("#missionPoints").textContent = `+${nextStep.points} ★`;
  document.querySelector("#missionTime").textContent = `${Math.max(1, Math.round(nextStep.seconds / 60))} min`;
  document.querySelector("#homeProgressPercent").textContent = `${progress}%`;
  const homeTaskCount = document.querySelector("#homeTaskCount");
  if (homeTaskCount) homeTaskCount.textContent = `${completedToday}/${totalTasks} tareas`;
  document.querySelector("#homeTaskSummary").textContent = `${completedToday} / ${totalTasks} tareas`;
  document.querySelector("#doneCount").textContent = completedToday;
  document.querySelector("#pendingCount").textContent = Math.max(0, totalTasks - completedToday);
  document.querySelector("#leftCount").textContent = Math.max(0, totalTasks - completedToday);
  document.querySelector("#homeProgressBar").style.width = `${progress}%`;
  document.querySelector("#homeStreak").textContent = Math.min(9, state.todayStars);
  renderHomeRoutines(completedToday);
}

function renderHomeRoutines(completedToday) {
  const list = document.querySelector("#homeRoutineList");
  if (!list) return;
  list.innerHTML = "";

  state.routines.slice(0, 3).forEach((routine, index) => {
    const previous = state.routines
      .slice(0, index)
      .reduce((sum, item) => sum + item.steps.length, 0);
    const done = Math.max(0, Math.min(routine.steps.length, completedToday - previous));
    const item = document.createElement("button");
    item.className = `home-routine-card mission-day-${index + 1}`;
    item.type = "button";
    item.innerHTML = `
      <span class="mission-scenery" aria-hidden="true"></span>
      <strong>${routine.icon} ${routine.name}</strong>
      <small>${done} / ${routine.steps.length} tareas</small>
      <span class="mission-timer" aria-hidden="true">◴</span>
    `;
    item.addEventListener("click", () => selectRoutine(routine.id));
    list.append(item);
  });
}

function getPetLevel() {
  return petConfig.levels
    .filter((level) => state.points >= level.minPoints)
    .at(-1);
}

function getNextPetLevel() {
  return petConfig.levels.find((level) => state.points < level.minPoints);
}

function getPetMood() {
  return petConfig.moods
    .filter((mood) => state.todayStars >= mood.minTasks)
    .at(-1);
}

function getUnlockedAccessories() {
  return petConfig.accessories.filter((item) => state.points >= item.unlockPoints);
}

function renderPetScreen() {
  const petLevel = getPetLevel();
  const nextLevel = getNextPetLevel();
  const petMood = getPetMood();
  const unlocked = getUnlockedAccessories();
  const nextTarget = nextLevel?.minPoints ?? Math.max(260, state.points + 50);
  const currentBase = petLevel.minPoints;
  const levelSpan = Math.max(1, nextTarget - currentBase);
  const xpProgress = Math.min(100, Math.round(((state.points - currentBase) / levelSpan) * 100));
  const activeAccessory = unlocked.at(-1);

  document.querySelector("#petName").textContent = petConfig.name;
  document.querySelector("#petMood").textContent = petMood.text;
  document.querySelector("#petLevel").textContent = `Nivel ${petLevel.level}`;
  document.querySelector("#petStageName").textContent = petLevel.stage;
  document.querySelector("#petXpBar").style.width = `${xpProgress}%`;
  document.querySelector("#petXpText").textContent = nextLevel
    ? `${state.points} / ${nextLevel.minPoints} XP`
    : `${state.points} XP · nivel máximo`;
  document.querySelector("#petCompleted").textContent = state.todayStars;
  document.querySelector("#petPoints").textContent = state.points;
  document.querySelector("#petUnlocked").textContent = unlocked.length;
  document.querySelector("#petNextLevel").textContent = nextLevel
    ? `Faltan ${nextLevel.minPoints - state.points} XP`
    : "Evolución completa";

  const avatar = document.querySelector("#petAvatar");
  avatar.className = `pet-avatar ${petMood.className} pet-level-${petLevel.level}`;
  document.querySelector("#petAccessory").textContent = activeAccessory?.symbol ?? "";

  const evolutionList = document.querySelector("#evolutionList");
  evolutionList.innerHTML = "";
  petConfig.levels.forEach((level) => {
    const achieved = state.points >= level.minPoints;
    const item = document.createElement("div");
    item.className = `evolution-item ${achieved ? "unlocked" : ""}`;
    item.innerHTML = `
      <span>${achieved ? "✓" : level.level}</span>
      <div>
        <strong>Nivel ${level.level} · ${level.stage}</strong>
        <p>${level.message}</p>
      </div>
      <small>${level.minPoints} XP</small>
    `;
    evolutionList.append(item);
  });

  const accessoryGrid = document.querySelector("#accessoryGrid");
  accessoryGrid.innerHTML = "";
  petConfig.accessories.forEach((accessory) => {
    const isUnlocked = state.points >= accessory.unlockPoints;
    const item = document.createElement("div");
    item.className = `accessory-card ${isUnlocked ? "unlocked" : "locked"}`;
    item.innerHTML = `
      <span>${isUnlocked ? accessory.symbol : "○"}</span>
      <strong>${accessory.name}</strong>
      <small>${isUnlocked ? "Desbloqueado" : `${accessory.unlockPoints} XP`}</small>
    `;
    accessoryGrid.append(item);
  });
}

function renderRoutines() {
  const grid = document.querySelector("#routineGrid");
  grid.innerHTML = "";
  state.routines.forEach((routine) => {
    const totalMinutes = Math.max(
      1,
      Math.round(routine.steps.reduce((sum, step) => sum + step.seconds, 0) / 60)
    );
    const button = document.createElement("button");
    button.className = "routine-card";
    button.type = "button";
    button.innerHTML = `
      <span class="routine-icon" aria-hidden="true">${routine.icon}</span>
      <span>
        <strong>${routine.name}</strong>
        <span>${routine.steps.length} pasos · ${totalMinutes} min</span>
      </span>
      <span aria-hidden="true">›</span>
    `;
    button.addEventListener("click", () => selectRoutine(routine.id));
    grid.append(button);
  });
}

function selectRoutine(id) {
  activeRoutine = state.routines.find((routine) => routine.id === id);
  activeStepIndex = 0;
  completedSteps = new Set();
  renderSteps();
  showScreen("stepsScreen", activeRoutine.name, "Elegí un paso");
}

function renderSteps() {
  document.querySelector("#activeRoutineName").textContent = activeRoutine.name;
  const routinePoints = activeRoutine.steps.reduce((sum, step) => sum + step.points, 0);
  document.querySelector("#routinePoints").textContent = `+${routinePoints} pts`;
  const list = document.querySelector("#stepList");
  list.innerHTML = "";
  activeRoutine.steps.forEach((step, index) => {
    const done = completedSteps.has(index);
    const item = document.createElement("div");
    item.className = `step-item ${done ? "done" : ""} ${index === activeStepIndex ? "current" : ""}`;
    item.innerHTML = `
      <div class="step-status" aria-hidden="true">${done ? "✓" : index === activeStepIndex ? "●" : index + 1}</div>
      <div>
        <strong>${step.title}</strong>
        <span>${formatTime(step.seconds)} · +${step.points} pts</span>
      </div>
    `;
    list.append(item);
  });
}

function startTask() {
  const step = activeRoutine.steps[activeStepIndex];
  document.querySelector("#taskCounter").textContent =
    `Paso ${activeStepIndex + 1} de ${activeRoutine.steps.length}`;
  document.querySelector("#taskReward").textContent = `+${step.points} pts`;
  document.querySelector("#taskIcon").textContent = step.icon;
  document.querySelector("#taskTitle").textContent = step.title;
  document.querySelector("#taskHint").textContent = "Una cosa por vez.";
  totalSeconds = step.seconds;
  remainingSeconds = step.seconds;
  paused = false;
  document.querySelector("#pauseButton").innerHTML = `<span aria-hidden="true">Ⅱ</span>Pausa`;
  updateTimerVisual();
  showScreen("taskScreen", activeRoutine.name, "Paso actual");
  startTimer();
}

function startTimer() {
  stopTimer();
  timerId = window.setInterval(() => {
    if (paused) return;
    remainingSeconds = Math.max(0, remainingSeconds - 1);
    updateTimerVisual();
    if (remainingSeconds === 0) {
      stopTimer();
      document.querySelector("#taskHint").textContent = "El tiempo terminó. Podés marcar listo.";
    }
  }, 1000);
}

function stopTimer() {
  if (timerId) {
    window.clearInterval(timerId);
    timerId = null;
  }
}

function updateTimerVisual() {
  const progress = totalSeconds === 0 ? 0 : remainingSeconds / totalSeconds;
  document.querySelector("#timerProgress").style.strokeDashoffset = TIMER_CIRCUMFERENCE * (1 - progress);
  document.querySelector("#timerText").textContent = formatTime(remainingSeconds);
}

function completeCurrentStep() {
  const step = activeRoutine.steps[activeStepIndex];
  completedSteps.add(activeStepIndex);
  state.points += step.points;
  state.todayStars += 1;
  saveState();
  updateHome();
  playRewardSound();
  document.querySelector("#rewardTitle").textContent = "¡Buen trabajo!";
  document.querySelector("#rewardText").textContent =
    `Pompon celebró contigo: +1 estrella y ${step.points} puntos.`;
  showScreen("rewardScreen", "Estrella ganada", "Recompensa");
}

function continueAfterReward() {
  const nextIndex = activeStepIndex + 1;
  if (nextIndex < activeRoutine.steps.length) {
    activeStepIndex = nextIndex;
    renderSteps();
    startTask();
    return;
  }
  renderFinalProgress();
  showScreen("progressScreen", "Rutina lista", "Resumen");
}

function renderFinalProgress() {
  const stars = document.querySelector("#finalStars");
  stars.innerHTML = "";
  activeRoutine.steps.forEach(() => {
    const star = document.createElement("span");
    star.textContent = "★";
    stars.append(star);
  });
  const earned = activeRoutine.steps.reduce((sum, step) => sum + step.points, 0);
  document.querySelector("#finalSummary").textContent =
    `${activeRoutine.name}: ${activeRoutine.steps.length} estrellas y ${earned} puntos.`;
  updateHome();
}

function renderStore() {
  document.querySelector("#storePoints").textContent = state.points;
  const list = document.querySelector("#rewardList");
  list.innerHTML = "";
  state.rewards.forEach((reward) => {
    const item = document.createElement("div");
    const canBuy = state.points >= reward.cost;
    item.className = "reward-card";
    item.innerHTML = `
      <div>
        <strong>${reward.title}</strong>
        <span>${reward.cost} puntos</span>
      </div>
      <button class="primary-action" type="button" ${canBuy ? "" : "disabled"}>Canjear</button>
    `;
    item.querySelector("button").addEventListener("click", () => buyReward(reward));
    list.append(item);
  });
}

function buyReward(reward) {
  if (state.points < reward.cost) return;
  state.points -= reward.cost;
  saveState();
  updateHome();
  renderStore();
  showToast(`Recompensa: ${reward.title}`);
  playRewardSound();
}

function renderAdultPanel() {
  document.querySelector("#soundToggle").checked = state.sound;
  document.querySelector("#childNameInput").value = state.childName;
  const editor = document.querySelector("#routineEditor");
  editor.innerHTML = "";
  state.routines.forEach((routine) => {
    const card = document.createElement("div");
    card.className = "editor-card";
    card.innerHTML = `<h3>${routine.icon} ${routine.name}</h3>`;
    routine.steps.forEach((step) => {
      const row = document.createElement("div");
      row.className = "editor-row";
      row.innerHTML = `
        <input aria-label="Tarea" value="${step.title}" maxlength="32" />
        <input aria-label="Minutos" type="number" min="1" max="20" value="${Math.max(1, Math.round(step.seconds / 60))}" />
      `;
      const [titleInput, minutesInput] = row.querySelectorAll("input");
      titleInput.addEventListener("change", () => {
        step.title = titleInput.value.trim() || step.title;
        saveState();
        updateHome();
      });
      minutesInput.addEventListener("change", () => {
        step.seconds = Math.min(20, Math.max(1, Number(minutesInput.value) || 1)) * 60;
        saveState();
        updateHome();
      });
      card.append(row);
    });
    editor.append(card);
  });
}

function playRewardSound() {
  if (!state.sound) return;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  const context = new AudioContext();
  const now = context.currentTime;
  [523.25, 659.25, 783.99].forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = frequency;
    oscillator.type = "sine";
    gain.gain.setValueAtTime(0.001, now + index * 0.08);
    gain.gain.exponentialRampToValueAtTime(0.08, now + index * 0.08 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + index * 0.08 + 0.15);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(now + index * 0.08);
    oscillator.stop(now + index * 0.08 + 0.16);
  });
}

function showToast(message) {
  const oldToast = document.querySelector(".toast");
  if (oldToast) oldToast.remove();
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  document.body.append(toast);
  window.setTimeout(() => toast.remove(), 1900);
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

function goBack() {
  if (currentScreen === "routineScreen" || currentScreen === "adultScreen" || currentScreen === "petScreen") {
    showScreen("homeScreen", "RutiAmigo");
    return;
  }
  if (currentScreen === "storeScreen" || currentScreen === "progressScreen") {
    showScreen("homeScreen", "RutiAmigo");
    return;
  }
  if (currentScreen === "stepsScreen") {
    showScreen("routineScreen", "Elegir rutina", "Rutinas");
    return;
  }
  if (currentScreen === "taskScreen") {
    renderSteps();
    showScreen("stepsScreen", activeRoutine.name, "Elegí un paso");
    return;
  }
  if (currentScreen === "rewardScreen") continueAfterReward();
}

function openRoutines() {
  renderRoutines();
  showScreen("routineScreen", "Elegir rutina", "Rutinas");
}

document.querySelector("#startRoutineButton").addEventListener("click", openRoutines);
document.querySelector("#quickMissionsButton").addEventListener("click", openRoutines);
document.querySelector("#streakCard")?.addEventListener("click", () => showToast("Racha activa"));
document.querySelector("#beginStepsButton").addEventListener("click", startTask);
document.querySelector("#doneButton").addEventListener("click", completeCurrentStep);
document.querySelector("#continueButton").addEventListener("click", continueAfterReward);
document.querySelector("#goStoreButton").addEventListener("click", () => {
  renderStore();
  showScreen("storeScreen", "Recompensas", "Canjear puntos");
});
document.querySelector("#homeButton").addEventListener("click", () => showScreen("homeScreen", "RutiAmigo"));
document.querySelector("#helpButton").addEventListener("click", () => {
  document.querySelector("#taskHint").textContent = "Pedí ayuda y seguí con un paso pequeño.";
});
document.querySelector("#pauseButton").addEventListener("click", () => {
  paused = !paused;
  document.querySelector("#pauseButton").innerHTML = paused
    ? `<span aria-hidden="true">▶</span>Seguir`
    : `<span aria-hidden="true">Ⅱ</span>Pausa`;
});
document.querySelector("#soundToggle").addEventListener("change", (event) => {
  state.sound = event.target.checked;
  saveState();
});
document.querySelector("#childNameInput").addEventListener("change", (event) => {
  state.childName = event.target.value.trim() || "Santi";
  saveState();
  updateHome();
});
settingsButton.addEventListener("click", () => {
  renderAdultPanel();
  showScreen("adultScreen", "Ajustes", "Adulto");
});
document.querySelector("#parentButton").addEventListener("click", () => {
  renderAdultPanel();
  showScreen("adultScreen", "Ajustes", "Adulto");
});
backButton.addEventListener("click", goBack);
document.querySelector("#navHomeButton").addEventListener("click", () => {
  updateHome();
  showScreen("homeScreen", "RutiAmigo");
});
document.querySelector("#navMissionsButton").addEventListener("click", openRoutines);
document.querySelector("#navPetButton").addEventListener("click", () => {
  renderPetScreen();
  showScreen("petScreen", "Mascota", "Compañero");
});
document.querySelector("#navRewardsButton").addEventListener("click", () => {
  renderStore();
  showScreen("storeScreen", "Recompensas", "Canjear puntos");
});
document.querySelector("#navProfileButton").addEventListener("click", () => {
  renderAdultPanel();
  showScreen("adultScreen", "Ajustes", "Adulto");
});

updateHome();
renderRoutines();
showScreen("homeScreen", "RutiAmigo");

const installBanner = document.querySelector("#installBanner");
const installAcceptButton = document.querySelector("#installAcceptButton");
const installDismissButton = document.querySelector("#installDismissButton");
const installAppButton = document.querySelector("#installAppButton");
let deferredInstallPrompt = null;

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    window.navigator.standalone === true
  );
}

function updateInstallButton() {
  if (!installAppButton) return;
  if (isStandalone()) {
    installAppButton.innerHTML = `<span aria-hidden="true">✓</span>App instalada`;
    installAppButton.disabled = true;
  }
}

function hideInstallBanner() {
  if (installBanner) installBanner.hidden = true;
}

function showInstallHelp() {
  const ua = window.navigator.userAgent.toLowerCase();
  const isIOS = /iphone|ipad|ipod/.test(ua);
  if (isIOS) {
    showToast("En iPhone: Compartir ➝ Añadir a pantalla de inicio");
  } else {
    showToast("Abrí el menú del navegador ➝ Instalar app");
  }
}

async function promptInstall() {
  if (isStandalone()) {
    showToast("Ya tenés la app instalada");
    return;
  }
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    hideInstallBanner();
    if (choice.outcome === "accepted") showToast("¡Instalando RutiAmigo!");
    return;
  }
  showInstallHelp();
}

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  if (!isStandalone() && installBanner) installBanner.hidden = false;
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  hideInstallBanner();
  updateInstallButton();
  showToast("¡RutiAmigo instalada!");
});

installAcceptButton?.addEventListener("click", promptInstall);
installDismissButton?.addEventListener("click", hideInstallBanner);
installAppButton?.addEventListener("click", promptInstall);

updateInstallButton();

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

