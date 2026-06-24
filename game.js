(() => {
  "use strict";

  const COLS = 34;
  const ROWS = 24;
  const BASE_STEP = 122;
  const STORAGE_KEY = "worm-rush-best-v1";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const dom = {
    score: document.getElementById("scoreValue"),
    best: document.getElementById("bestValue"),
    level: document.getElementById("levelValue"),
    combo: document.getElementById("comboValue"),
    mission: document.getElementById("missionText"),
    missionBar: document.getElementById("missionBar"),
    effects: document.getElementById("effectsRow"),
    mode: document.getElementById("modeLabel"),
    overlay: document.getElementById("messageOverlay"),
    overlayTitle: document.getElementById("overlayTitle"),
    overlayText: document.getElementById("overlayText"),
    start: document.getElementById("startButton"),
    perkOverlay: document.getElementById("perkOverlay"),
    perkChoices: document.getElementById("perkChoices"),
    pause: document.getElementById("pauseButton"),
    restart: document.getElementById("restartButton"),
    sound: document.getElementById("soundButton"),
    toast: document.getElementById("toast"),
    playfield: document.querySelector(".playfield"),
  };

  const themes = [
    {
      name: "네온 정원",
      floor: "#08120f",
      grid: "rgba(118, 242, 174, 0.1)",
      head: "#f7f0de",
      body: "#76f2ae",
      bodyAlt: "#42c984",
      accent: "#ffd166",
      danger: "#ff5b8a",
    },
    {
      name: "루비 온실",
      floor: "#140b12",
      grid: "rgba(255, 209, 102, 0.11)",
      head: "#fff3ce",
      body: "#ff8a5c",
      bodyAlt: "#ff5b8a",
      accent: "#76f2ae",
      danger: "#60e6ff",
    },
    {
      name: "전기 습지",
      floor: "#071012",
      grid: "rgba(96, 230, 255, 0.12)",
      head: "#edfbff",
      body: "#60e6ff",
      bodyAlt: "#76f2ae",
      accent: "#ffd166",
      danger: "#ff5b8a",
    },
    {
      name: "황금 균열",
      floor: "#120f08",
      grid: "rgba(255, 138, 92, 0.12)",
      head: "#fff8dd",
      body: "#ffd166",
      bodyAlt: "#76f2ae",
      accent: "#ff5b8a",
      danger: "#60e6ff",
    },
  ];

  const foodTypes = {
    fruit: {
      label: "과즙",
      score: 12,
      grow: 1,
      color: "#76f2ae",
      accent: "#f7f0de",
    },
    gold: {
      label: "황금",
      score: 38,
      grow: 2,
      color: "#ffd166",
      accent: "#fff8dd",
    },
    shield: {
      label: "실드",
      score: 18,
      grow: 0,
      color: "#60e6ff",
      accent: "#edfbff",
    },
    magnet: {
      label: "자석",
      score: 18,
      grow: 1,
      color: "#ff5b8a",
      accent: "#ffd6e1",
    },
    clock: {
      label: "시계",
      score: 20,
      grow: 1,
      color: "#bda7ff",
      accent: "#f0eaff",
    },
    turbo: {
      label: "터보",
      score: 24,
      grow: 1,
      color: "#ff8a5c",
      accent: "#ffe0d2",
    },
    prism: {
      label: "프리즘",
      score: 60,
      grow: 2,
      color: "#f7f0de",
      accent: "#76f2ae",
    },
  };

  const perkDefs = [
    {
      id: "shield",
      icon: "◆",
      title: "실드 슬롯",
      text: "최대 실드가 늘고 즉시 1칸 충전된다.",
      apply: (s) => {
        s.maxShield += 1;
        s.shield = Math.min(s.maxShield, s.shield + 1);
      },
    },
    {
      id: "magnet",
      icon: "U",
      title: "강한 자석",
      text: "자석 반경이 넓어진다.",
      apply: (s) => {
        s.perks.magnetRadius += 1;
      },
    },
    {
      id: "combo",
      icon: "×",
      title: "긴장 유지",
      text: "콤보가 더 오래 유지된다.",
      apply: (s) => {
        s.perks.comboGrace += 1350;
      },
    },
    {
      id: "garden",
      icon: "+",
      title: "풍성한 판",
      text: "동시에 등장하는 먹이가 늘어난다.",
      apply: (s) => {
        s.perks.foodCap += 2;
      },
    },
    {
      id: "lucky",
      icon: "★",
      title: "황금 감각",
      text: "희귀 먹이 확률이 올라간다.",
      apply: (s) => {
        s.perks.goldLuck += 1;
      },
    },
    {
      id: "brake",
      icon: "Ⅱ",
      title: "느긋한 위험",
      text: "움직이는 위험물이 한 박자 느려진다.",
      apply: (s) => {
        s.perks.hazardBrake += 1;
      },
    },
  ];

  const directions = {
    ArrowUp: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 },
    ArrowLeft: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
    w: { x: 0, y: -1 },
    s: { x: 0, y: 1 },
    a: { x: -1, y: 0 },
    d: { x: 1, y: 0 },
    W: { x: 0, y: -1 },
    S: { x: 0, y: 1 },
    A: { x: -1, y: 0 },
    D: { x: 1, y: 0 },
  };

  const mobileDirections = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 },
  };

  let state;
  let lastTime = 0;
  let accumulator = 0;
  let tick = 0;
  let board = { x: 0, y: 0, cell: 1, width: 1, height: 1 };
  let dpr = 1;
  let shake = 0;
  let toastTimer = 0;
  let touchStart = null;
  let audio = { enabled: true, context: null };

  function bestScore() {
    try {
      const saved = Number(localStorage.getItem(STORAGE_KEY));
      return Number.isFinite(saved) ? saved : 0;
    } catch {
      return 0;
    }
  }

  function saveBestScore(value) {
    try {
      localStorage.setItem(STORAGE_KEY, String(value));
    } catch {
      // Local files can run in storage-restricted contexts.
    }
  }

  function createMission(level) {
    const scale = Math.floor(level / 3);
    const variants = [
      { kind: "eat", label: "먹이 수집", target: 7 + scale * 2, progress: 0 },
      { kind: "gold", label: "황금 먹이", target: 2 + scale, progress: 0 },
      { kind: "combo", label: "콤보 피크", target: 5 + scale, progress: 0 },
      { kind: "power", label: "파워업 수집", target: 3 + scale, progress: 0 },
    ];
    return clone(variants[Math.floor(Math.random() * variants.length)]);
  }

  function newState() {
    const startX = 8;
    const startY = Math.floor(ROWS / 2);
    const worm = Array.from({ length: 5 }, (_, index) => ({
      x: startX - index,
      y: startY,
    }));

    return {
      running: false,
      paused: false,
      gameOver: false,
      choosingPerk: false,
      worm,
      direction: { x: 1, y: 0 },
      nextDirection: { x: 1, y: 0 },
      grow: 0,
      score: 0,
      best: bestScore(),
      level: 1,
      combo: 0,
      comboTimer: 0,
      maxShield: 1,
      shield: 1,
      foods: [],
      hazards: [],
      obstacles: [],
      portals: [],
      particles: [],
      popups: [],
      effects: {
        magnet: 0,
        slow: 0,
        turbo: 0,
        fever: 0,
        invulnerable: 1200,
      },
      perks: {
        magnetRadius: 3,
        comboGrace: 0,
        foodCap: 0,
        goldLuck: 0,
        hazardBrake: 0,
      },
      mission: createMission(1),
      missionCount: 0,
      levelBurst: 0,
    };
  }

  function resetGame(showMenu = true) {
    state = newState();
    tick = 0;
    accumulator = 0;
    shake = 0;
    spawnInitialFood();
    updateHud();
    renderOverlay(showMenu);
  }

  function startGame() {
    if (state.gameOver) {
      resetGame(false);
    }
    state.running = true;
    state.paused = false;
    state.gameOver = false;
    state.choosingPerk = false;
    dom.overlay.classList.add("hidden");
    dom.perkOverlay.classList.add("hidden");
    dom.pause.textContent = "Ⅱ";
    unlockAudio();
    playTone(360, 0.08, "triangle", 0.035);
  }

  function renderOverlay(showMenu) {
    if (!showMenu) {
      dom.overlay.classList.add("hidden");
      return;
    }
    dom.overlay.classList.remove("hidden");
    dom.overlayTitle.textContent = "지렁이 러시";
    dom.overlayText.textContent = "먹이를 잇고, 콤보를 키우고, 스테이지를 찢어봐.";
    dom.start.textContent = "시작";
  }

  function endGame(reason) {
    state.running = false;
    state.gameOver = true;
    state.paused = false;
    state.best = Math.max(state.best, state.score);
    saveBestScore(state.best);
    dom.overlay.classList.remove("hidden");
    dom.overlayTitle.textContent = "기록 " + formatNumber(state.score);
    dom.overlayText.textContent = reason;
    dom.start.textContent = "다시 시작";
    dom.pause.textContent = "Ⅱ";
    playTone(86, 0.18, "sawtooth", 0.04);
    updateHud();
  }

  function togglePause() {
    if (state.gameOver) {
      startGame();
      return;
    }
    if (!state.running) {
      startGame();
      return;
    }
    state.paused = !state.paused;
    dom.pause.textContent = state.paused ? "▶" : "Ⅱ";
    dom.overlay.classList.toggle("hidden", !state.paused);
    if (state.paused) {
      dom.overlayTitle.textContent = "일시정지";
      dom.overlayText.textContent = "잠깐 숨 고르는 중.";
      dom.start.textContent = "계속";
    }
  }

  function getTheme() {
    return themes[(state.level - 1) % themes.length];
  }

  function resize() {
    dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    const cell = Math.floor(Math.min(width / COLS, height / ROWS));
    board.cell = Math.max(8, cell);
    board.width = board.cell * COLS;
    board.height = board.cell * ROWS;
    board.x = (width - board.width) / 2;
    board.y = (height - board.height) / 2;
  }

  function loop(time) {
    const dt = Math.min(50, time - lastTime || 16);
    lastTime = time;

    updateRealtime(dt);
    const step = stepDuration();
    if (state.running && !state.paused && !state.choosingPerk) {
      accumulator += dt;
      while (accumulator >= step && state.running) {
        updateGameStep();
        accumulator -= step;
      }
    } else {
      accumulator = 0;
    }

    draw(time);
    requestAnimationFrame(loop);
  }

  function stepDuration() {
    let speed = BASE_STEP - Math.min(48, (state.level - 1) * 4);
    if (state.effects.turbo > 0) speed *= 0.68;
    if (state.effects.fever > 0) speed *= 0.88;
    return Math.max(58, speed);
  }

  function updateRealtime(dt) {
    updateParticles(dt);
    updatePopups(dt);
    if (shake > 0) shake = Math.max(0, shake - dt * 0.02);
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) dom.toast.classList.remove("show");
    }
    if (!state || !state.running || state.paused || state.choosingPerk) return;

    for (const key of Object.keys(state.effects)) {
      state.effects[key] = Math.max(0, state.effects[key] - dt);
    }

    if (state.comboTimer > 0) {
      state.comboTimer = Math.max(0, state.comboTimer - dt);
      if (state.comboTimer === 0) state.combo = 0;
    }

  }

  function updateGameStep() {
    tick += 1;
    state.direction = state.nextDirection;
    applyMagnet();

    const current = state.worm[0];
    let head = {
      x: current.x + state.direction.x,
      y: current.y + state.direction.y,
    };

    head = wrapCell(head);
    head = passPortal(head);

    const foodIndex = state.foods.findIndex((food) => food.x === head.x && food.y === head.y);
    const food = foodIndex >= 0 ? state.foods[foodIndex] : null;
    const futureGrow = state.grow + (food ? foodTypes[food.type].grow : 0);
    const bodyLimit = futureGrow > 0 ? state.worm.length : Math.max(0, state.worm.length - 1);
    const selfIndex = state.worm
      .slice(0, bodyLimit)
      .findIndex((part) => part.x === head.x && part.y === head.y);

    if (selfIndex >= 0) {
      const damage = absorbDamage("스스로 꼬여버렸다.", head.x, head.y);
      if (damage === "dead") return;
      state.worm = state.worm.slice(0, Math.max(1, selfIndex));
    }

    const obstacleIndex = state.obstacles.findIndex((item) => item.x === head.x && item.y === head.y);
    if (obstacleIndex >= 0) {
      const damage = absorbDamage("가시 벽에 막혔다.", head.x, head.y);
      if (damage === "dead") return;
      state.obstacles.splice(obstacleIndex, 1);
      addScore(26, "break");
      showToast("가시 벽 파괴 +26");
    }

    const hazardIndex = state.hazards.findIndex((item) => item.x === head.x && item.y === head.y);
    if (hazardIndex >= 0) {
      const damage = absorbDamage("위험물에 부딪혔다.", head.x, head.y);
      if (damage === "dead") return;
      state.hazards.splice(hazardIndex, 1);
      addScore(45, "break");
      showToast("위험물 제거 +45");
    }

    state.worm.unshift(head);

    if (foodIndex >= 0) {
      state.foods.splice(foodIndex, 1);
      eatFood(food);
    }

    if (state.grow > 0) {
      state.grow -= 1;
    } else {
      state.worm.pop();
    }

    moveHazards();
    checkHazardBodyCollision();
    ensureFood();
    updateHud();
  }

  function wrapCell(cell) {
    const wrapped = { ...cell };
    let crossed = false;
    if (wrapped.x < 0) {
      wrapped.x = COLS - 1;
      crossed = true;
    } else if (wrapped.x >= COLS) {
      wrapped.x = 0;
      crossed = true;
    }
    if (wrapped.y < 0) {
      wrapped.y = ROWS - 1;
      crossed = true;
    } else if (wrapped.y >= ROWS) {
      wrapped.y = 0;
      crossed = true;
    }
    if (crossed) {
      state.combo = 0;
      state.comboTimer = 0;
      spawnParticles(wrapped.x + 0.5, wrapped.y + 0.5, "#60e6ff", 14);
      playTone(220, 0.04, "square", 0.02);
    }
    return wrapped;
  }

  function passPortal(head) {
    if (state.portals.length < 2) return head;
    const index = state.portals.findIndex((portal) => portal.x === head.x && portal.y === head.y);
    if (index < 0) return head;
    const other = state.portals[index === 0 ? 1 : 0];
    spawnParticles(head.x + 0.5, head.y + 0.5, "#bda7ff", 20);
    spawnParticles(other.x + 0.5, other.y + 0.5, "#bda7ff", 20);
    playTone(620, 0.06, "sine", 0.025);
    return { x: other.x, y: other.y };
  }

  function eatFood(food) {
    const type = foodTypes[food.type];
    state.grow += type.grow;
    state.combo = Math.min(30, state.combo + 1);
    state.comboTimer = 4300 + state.perks.comboGrace;

    const multiplier = 1 + Math.min(16, state.combo) * 0.13;
    const feverBoost = state.effects.fever > 0 ? 2 : 1;
    const points = Math.round(type.score * multiplier * feverBoost);
    addScore(points, "food");
    addPopup(food.x + 0.5, food.y + 0.4, "+" + points, type.color);
    spawnParticles(food.x + 0.5, food.y + 0.5, type.color, 18 + state.combo);

    advanceMission("eat", 1);
    if (food.type === "gold") advanceMission("gold", 1);
    if (["shield", "magnet", "clock", "turbo", "prism"].includes(food.type)) {
      advanceMission("power", 1);
    }

    if (food.type === "shield") {
      state.shield = Math.min(state.maxShield, state.shield + 1);
      showToast("실드 충전");
      playTone(520, 0.08, "triangle", 0.035);
    } else if (food.type === "magnet") {
      state.effects.magnet = 9000;
      showToast("자석 발동");
      playTone(340, 0.08, "sine", 0.035);
    } else if (food.type === "clock") {
      state.effects.slow = 8500;
      showToast("느린 시간");
      playTone(260, 0.08, "triangle", 0.03);
    } else if (food.type === "turbo") {
      state.effects.turbo = 6800;
      showToast("터보 질주");
      playTone(760, 0.05, "square", 0.025);
    } else if (food.type === "prism") {
      state.effects.fever = 7600;
      spawnBonusRing(food);
      showToast("프리즘 피버");
      playChord([420, 630, 840]);
    } else {
      playTone(420 + Math.min(12, state.combo) * 18, 0.045, "triangle", 0.025);
    }

    if (state.combo > 0) {
      advanceMission("combo", Math.min(state.combo, state.mission.target));
    }
  }

  function absorbDamage(reason, x, y) {
    if (state.effects.invulnerable > 0) return "immune";
    if (state.shield > 0) {
      state.shield -= 1;
      state.effects.invulnerable = 1300;
      state.combo = 0;
      state.comboTimer = 0;
      shake = 12;
      spawnParticles(x + 0.5, y + 0.5, "#60e6ff", 36);
      playTone(120, 0.09, "sawtooth", 0.04);
      updateHud();
      return "absorbed";
    }
    endGame(reason);
    return "dead";
  }

  function addScore(amount) {
    state.score = Math.max(0, state.score + amount);
    if (state.score > state.best) {
      state.best = state.score;
      saveBestScore(state.best);
    }

    const nextLevel = 1 + Math.floor(state.score / 360);
    while (state.level < nextLevel) {
      levelUp(state.level + 1);
    }
  }

  function levelUp(level) {
    state.level = level;
    state.levelBurst = 900;
    showToast("스테이지 " + level);
    playChord([260, 390, 520]);
    spawnParticles(COLS / 2, ROWS / 2, getTheme().accent, 64);
    addLevelContent();
    if (level % 3 === 0) offerPerks();
  }

  function addLevelContent() {
    const obstacleTarget = Math.min(36, 4 + Math.floor(state.level * 1.35));
    while (state.obstacles.length < obstacleTarget) {
      const cell = randomEmptyCell(6);
      if (!cell) break;
      state.obstacles.push(cell);
    }

    const hazardTarget = Math.min(8, Math.floor(state.level / 2));
    while (state.hazards.length < hazardTarget) {
      const cell = randomEmptyCell(7);
      if (!cell) break;
      const axis = Math.random() > 0.5 ? "x" : "y";
      state.hazards.push({
        x: cell.x,
        y: cell.y,
        dx: axis === "x" ? (Math.random() > 0.5 ? 1 : -1) : 0,
        dy: axis === "y" ? (Math.random() > 0.5 ? 1 : -1) : 0,
        spin: Math.random() * Math.PI * 2,
      });
    }

    if (state.level >= 3 && state.level % 2 === 1) {
      createPortals();
    }
  }

  function moveHazards() {
    if (!state.hazards.length) return;
    const slowFactor = state.effects.slow > 0 ? 2 : 1;
    const brake = Math.min(3, state.perks.hazardBrake);
    if (tick % (1 + slowFactor + brake) !== 0) return;

    for (const hazard of state.hazards) {
      hazard.spin += 0.6;
      let next = { x: hazard.x + hazard.dx, y: hazard.y + hazard.dy };
      const blocked =
        next.x < 0 ||
        next.x >= COLS ||
        next.y < 0 ||
        next.y >= ROWS ||
        state.obstacles.some((item) => item.x === next.x && item.y === next.y);

      if (blocked || Math.random() < 0.08) {
        const options = [
          { x: 1, y: 0 },
          { x: -1, y: 0 },
          { x: 0, y: 1 },
          { x: 0, y: -1 },
        ].filter((dir) => {
          const target = { x: hazard.x + dir.x, y: hazard.y + dir.y };
          return (
            target.x >= 0 &&
            target.x < COLS &&
            target.y >= 0 &&
            target.y < ROWS &&
            !state.obstacles.some((item) => item.x === target.x && item.y === target.y)
          );
        });
        const picked = options[Math.floor(Math.random() * options.length)] || {
          x: -hazard.dx,
          y: -hazard.dy,
        };
        hazard.dx = picked.x;
        hazard.dy = picked.y;
        next = { x: hazard.x + hazard.dx, y: hazard.y + hazard.dy };
      }

      if (next.x >= 0 && next.x < COLS && next.y >= 0 && next.y < ROWS) {
        hazard.x = next.x;
        hazard.y = next.y;
      }
    }
  }

  function checkHazardBodyCollision() {
    const head = state.worm[0];
    const hit = state.hazards.findIndex((hazard) => hazard.x === head.x && hazard.y === head.y);
    if (hit < 0) return;
    const damage = absorbDamage("위험물에 부딪혔다.", head.x, head.y);
    if (damage !== "dead") state.hazards.splice(hit, 1);
  }

  function spawnInitialFood() {
    state.foods.length = 0;
    for (let index = 0; index < 8; index += 1) spawnFood();
  }

  function ensureFood() {
    const cap = Math.min(18, 7 + state.perks.foodCap + Math.floor(state.level / 4));
    while (state.foods.length < cap) {
      spawnFood();
    }
  }

  function spawnFood(preferredType) {
    const cell = randomEmptyCell(5);
    if (!cell) return;
    state.foods.push({
      ...cell,
      type: preferredType || pickFoodType(),
      pulse: Math.random() * Math.PI * 2,
    });
  }

  function pickFoodType() {
    const luck = state.perks.goldLuck;
    const entries = [
      ["fruit", 54],
      ["gold", 8 + luck * 4 + Math.floor(state.level / 4)],
      ["shield", state.shield < state.maxShield ? 9 : 4],
      ["magnet", 7 + luck],
      ["clock", 6 + Math.floor(state.level / 5)],
      ["turbo", 6],
      ["prism", Math.max(1, 2 + luck + Math.floor(state.level / 6))],
    ];
    const total = entries.reduce((sum, entry) => sum + entry[1], 0);
    let roll = Math.random() * total;
    for (const [type, weight] of entries) {
      roll -= weight;
      if (roll <= 0) return type;
    }
    return "fruit";
  }

  function spawnBonusRing(origin) {
    const points = [
      [0, -2],
      [1, -2],
      [2, -1],
      [2, 0],
      [1, 2],
      [0, 2],
      [-2, 1],
      [-2, 0],
    ];
    for (const [dx, dy] of points) {
      const cell = {
        x: (origin.x + dx + COLS) % COLS,
        y: (origin.y + dy + ROWS) % ROWS,
      };
      if (isEmpty(cell, 0)) {
        state.foods.push({
          ...cell,
          type: Math.random() > 0.55 ? "gold" : "fruit",
          pulse: Math.random() * Math.PI * 2,
        });
      }
    }
  }

  function applyMagnet() {
    if (state.effects.magnet <= 0 || tick % 2 !== 0) return;
    const head = state.worm[0];
    const radius = state.perks.magnetRadius;
    for (const food of state.foods) {
      const distance = Math.abs(food.x - head.x) + Math.abs(food.y - head.y);
      if (distance <= radius && distance > 0) {
        const axis = Math.abs(food.x - head.x) > Math.abs(food.y - head.y) ? "x" : "y";
        const next = { x: food.x, y: food.y };
        next[axis] += Math.sign(head[axis] - food[axis]);
        if (isInside(next) && !state.obstacles.some((item) => item.x === next.x && item.y === next.y)) {
          food.x = next.x;
          food.y = next.y;
          spawnParticles(food.x + 0.5, food.y + 0.5, foodTypes[food.type].color, 2);
        }
      }
    }
  }

  function randomEmptyCell(minDistance = 0) {
    const head = state.worm[0] || { x: 0, y: 0 };
    for (let attempt = 0; attempt < 800; attempt += 1) {
      const cell = {
        x: Math.floor(Math.random() * COLS),
        y: Math.floor(Math.random() * ROWS),
      };
      if (Math.abs(cell.x - head.x) + Math.abs(cell.y - head.y) < minDistance) continue;
      if (isEmpty(cell, minDistance)) return cell;
    }
    return null;
  }

  function isEmpty(cell) {
    return (
      isInside(cell) &&
      !state.worm.some((item) => item.x === cell.x && item.y === cell.y) &&
      !state.foods.some((item) => item.x === cell.x && item.y === cell.y) &&
      !state.obstacles.some((item) => item.x === cell.x && item.y === cell.y) &&
      !state.hazards.some((item) => item.x === cell.x && item.y === cell.y) &&
      !state.portals.some((item) => item.x === cell.x && item.y === cell.y)
    );
  }

  function isInside(cell) {
    return cell.x >= 0 && cell.x < COLS && cell.y >= 0 && cell.y < ROWS;
  }

  function createPortals() {
    const first = randomEmptyCell(8);
    let second = randomEmptyCell(10);
    if (!first || !second) return;
    let guard = 0;
    while (second.x === first.x && second.y === first.y && guard < 25) {
      second = randomEmptyCell(10);
      guard += 1;
    }
    if (second.x === first.x && second.y === first.y) return;
    state.portals = [first, second];
    showToast("포털 개방");
  }

  function advanceMission(kind, amount) {
    const mission = state.mission;
    if (mission.kind !== kind) return;

    if (kind === "combo") {
      mission.progress = Math.max(mission.progress, Math.min(mission.target, amount));
    } else {
      mission.progress = Math.min(mission.target, mission.progress + amount);
    }

    if (mission.progress >= mission.target) {
      completeMission();
    }
  }

  function completeMission() {
    const bonus = 120 + state.level * 18;
    state.missionCount += 1;
    addScore(bonus, "mission");
    addPopup(COLS / 2, 3, "+" + bonus, "#ffd166");
    spawnParticles(COLS / 2, 3, "#ffd166", 46);
    state.shield = Math.min(state.maxShield, state.shield + 1);
    showToast("미션 완료 +" + bonus);
    state.mission = createMission(state.level + state.missionCount);
    if (state.missionCount % 2 === 0) offerPerks();
  }

  function offerPerks() {
    if (state.choosingPerk || state.gameOver) return;
    state.choosingPerk = true;
    const picks = shuffle(perkDefs).slice(0, 3);
    dom.perkChoices.innerHTML = "";
    for (const perk of picks) {
      const button = document.createElement("button");
      button.className = "perk-choice";
      button.type = "button";
      button.innerHTML =
        "<span>" +
        perk.icon +
        "</span><b>" +
        perk.title +
        "</b><small>" +
        perk.text +
        "</small>";
      button.addEventListener("click", () => {
        perk.apply(state);
        state.choosingPerk = false;
        dom.perkOverlay.classList.add("hidden");
        showToast(perk.title);
        playChord([330, 495, 660]);
        updateHud();
      });
      dom.perkChoices.appendChild(button);
    }
    dom.perkOverlay.classList.remove("hidden");
  }

  function queueDirection(direction) {
    const current = state.nextDirection;
    if (direction.x + current.x === 0 && direction.y + current.y === 0) return;
    state.nextDirection = direction;
  }

  function updateHud() {
    dom.score.textContent = formatNumber(state.score);
    dom.best.textContent = formatNumber(Math.max(state.best, state.score));
    dom.level.textContent = String(state.level);
    dom.combo.textContent = "x" + state.combo;
    dom.mode.textContent = getTheme().name;
    const mission = state.mission;
    dom.mission.textContent =
      mission.label + " " + Math.min(mission.progress, mission.target) + "/" + mission.target;
    dom.missionBar.style.width = Math.round((mission.progress / mission.target) * 100) + "%";

    const effects = [];
    if (state.shield > 0) effects.push(["◆", state.shield + "/" + state.maxShield]);
    if (state.effects.magnet > 0) effects.push(["U", seconds(state.effects.magnet)]);
    if (state.effects.slow > 0) effects.push(["Ⅱ", seconds(state.effects.slow)]);
    if (state.effects.turbo > 0) effects.push(["»", seconds(state.effects.turbo)]);
    if (state.effects.fever > 0) effects.push(["★", seconds(state.effects.fever)]);
    dom.effects.innerHTML = effects
      .map((item) => '<span class="effect-chip"><b>' + item[0] + "</b>" + item[1] + "</span>")
      .join("");
  }

  function draw(time) {
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    ctx.save();
    ctx.clearRect(0, 0, width, height);
    if (shake > 0) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    drawBackground(time);
    drawPortals(time);
    drawObstacles(time);
    drawFood(time);
    drawHazards(time);
    drawWorm(time);
    drawParticles();
    drawPopups();
    drawVignette(width, height);
    ctx.restore();
  }

  function drawBackground(time) {
    const theme = getTheme();
    ctx.fillStyle = theme.floor;
    ctx.fillRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    ctx.fillStyle = "rgba(247, 240, 222, 0.03)";
    ctx.fillRect(board.x, board.y, board.width, board.height);

    ctx.strokeStyle = theme.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= COLS; x += 1) {
      const px = board.x + x * board.cell;
      ctx.moveTo(px, board.y);
      ctx.lineTo(px, board.y + board.height);
    }
    for (let y = 0; y <= ROWS; y += 1) {
      const py = board.y + y * board.cell;
      ctx.moveTo(board.x, py);
      ctx.lineTo(board.x + board.width, py);
    }
    ctx.stroke();

    const sweep = ((time * 0.02) % (board.width + board.height)) - board.height;
    ctx.strokeStyle = "rgba(118, 242, 174, 0.16)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(board.x + sweep, board.y + board.height);
    ctx.lineTo(board.x + sweep + board.height, board.y);
    ctx.stroke();

    ctx.strokeStyle = "rgba(247, 240, 222, 0.28)";
    ctx.lineWidth = 2;
    roundRect(board.x, board.y, board.width, board.height, 8);
    ctx.stroke();
  }

  function drawWorm(time) {
    const theme = getTheme();
    for (let index = state.worm.length - 1; index >= 0; index -= 1) {
      const part = state.worm[index];
      const center = cellCenter(part.x, part.y);
      const isHead = index === 0;
      const pulse = isHead ? 1 + Math.sin(time * 0.012) * 0.04 : 1;
      const radius = board.cell * (isHead ? 0.48 : 0.42) * pulse;
      const gradient = ctx.createRadialGradient(
        center.x - radius * 0.35,
        center.y - radius * 0.35,
        radius * 0.1,
        center.x,
        center.y,
        radius
      );
      gradient.addColorStop(0, isHead ? theme.head : "#eaffee");
      gradient.addColorStop(0.45, index % 2 ? theme.body : theme.bodyAlt);
      gradient.addColorStop(1, "rgba(8, 18, 15, 0.65)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
      ctx.fill();

      if (!isHead && index % 3 === 0) {
        ctx.fillStyle = "rgba(8, 18, 15, 0.32)";
        ctx.beginPath();
        ctx.arc(center.x + radius * 0.2, center.y - radius * 0.14, radius * 0.13, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const head = state.worm[0];
    const center = cellCenter(head.x, head.y);
    const eyeOffsetX = state.direction.y !== 0 ? 0.18 : 0.22 * state.direction.x;
    const eyeOffsetY = state.direction.x !== 0 ? 0.18 : 0.22 * state.direction.y;
    drawEye(center.x + board.cell * (eyeOffsetX - state.direction.y * 0.18), center.y + board.cell * (eyeOffsetY + state.direction.x * 0.18));
    drawEye(center.x + board.cell * (eyeOffsetX + state.direction.y * 0.18), center.y + board.cell * (eyeOffsetY - state.direction.x * 0.18));

    if (state.effects.invulnerable > 0) {
      ctx.strokeStyle = "rgba(96, 230, 255, 0.72)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(center.x, center.y, board.cell * 0.68, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawEye(x, y) {
    ctx.fillStyle = "#07100d";
    ctx.beginPath();
    ctx.arc(x, y, Math.max(2, board.cell * 0.07), 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFood(time) {
    for (const food of state.foods) {
      const type = foodTypes[food.type];
      const center = cellCenter(food.x, food.y);
      const pulse = 1 + Math.sin(time * 0.006 + food.pulse) * 0.1;
      const radius = board.cell * 0.31 * pulse;
      ctx.save();
      ctx.translate(center.x, center.y);
      ctx.shadowColor = type.color;
      ctx.shadowBlur = board.cell * 0.5;
      ctx.fillStyle = type.color;
      ctx.strokeStyle = type.accent;
      ctx.lineWidth = Math.max(2, board.cell * 0.07);

      if (food.type === "gold") {
        starPath(0, 0, radius * 1.35, radius * 0.58, 5);
        ctx.fill();
        ctx.stroke();
      } else if (food.type === "shield") {
        hexPath(0, 0, radius * 1.18);
        ctx.fill();
        ctx.stroke();
      } else if (food.type === "magnet") {
        ctx.lineWidth = Math.max(4, board.cell * 0.14);
        ctx.beginPath();
        ctx.arc(0, 0, radius, Math.PI * 0.15, Math.PI * 0.85, true);
        ctx.stroke();
        ctx.fillRect(-radius * 1.08, -radius * 0.2, radius * 0.36, radius * 0.48);
        ctx.fillRect(radius * 0.72, -radius * 0.2, radius * 0.36, radius * 0.48);
      } else if (food.type === "clock") {
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = "#07100d";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -radius * 0.52);
        ctx.moveTo(0, 0);
        ctx.lineTo(radius * 0.42, radius * 0.16);
        ctx.stroke();
      } else if (food.type === "turbo") {
        ctx.beginPath();
        ctx.moveTo(-radius * 0.85, radius * 0.72);
        ctx.lineTo(-radius * 0.12, -radius * 1.18);
        ctx.lineTo(radius * 0.92, -radius * 0.08);
        ctx.lineTo(radius * 0.16, radius * 1.08);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (food.type === "prism") {
        ctx.rotate(time * 0.002);
        ctx.beginPath();
        ctx.moveTo(0, -radius * 1.35);
        ctx.lineTo(radius * 1.05, 0);
        ctx.lineTo(0, radius * 1.35);
        ctx.lineTo(-radius * 1.05, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = type.accent;
        ctx.beginPath();
        ctx.arc(-radius * 0.28, -radius * 0.28, radius * 0.24, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawObstacles(time) {
    const theme = getTheme();
    for (const obstacle of state.obstacles) {
      const center = cellCenter(obstacle.x, obstacle.y);
      const size = board.cell * 0.78;
      ctx.save();
      ctx.translate(center.x, center.y);
      ctx.rotate(Math.sin((obstacle.x + obstacle.y) * 1.9 + time * 0.001) * 0.08);
      ctx.fillStyle = "rgba(247, 240, 222, 0.1)";
      ctx.strokeStyle = theme.danger;
      ctx.lineWidth = 2;
      spikyPath(0, 0, size * 0.5, size * 0.34, 7);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawHazards(time) {
    const theme = getTheme();
    for (const hazard of state.hazards) {
      const center = cellCenter(hazard.x, hazard.y);
      const radius = board.cell * (0.37 + Math.sin(time * 0.01 + hazard.spin) * 0.04);
      ctx.save();
      ctx.translate(center.x, center.y);
      ctx.rotate(hazard.spin + time * 0.004);
      ctx.shadowColor = theme.danger;
      ctx.shadowBlur = board.cell * 0.5;
      ctx.fillStyle = theme.danger;
      ctx.strokeStyle = "#f7f0de";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -radius * 1.18);
      ctx.lineTo(radius * 1.08, 0);
      ctx.lineTo(0, radius * 1.18);
      ctx.lineTo(-radius * 1.08, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#07100d";
      ctx.fillRect(-radius * 0.12, -radius * 0.62, radius * 0.24, radius * 0.82);
      ctx.fillRect(-radius * 0.12, radius * 0.36, radius * 0.24, radius * 0.24);
      ctx.restore();
    }
  }

  function drawPortals(time) {
    if (state.portals.length < 2) return;
    state.portals.forEach((portal, index) => {
      const center = cellCenter(portal.x, portal.y);
      const radius = board.cell * 0.46;
      ctx.save();
      ctx.translate(center.x, center.y);
      ctx.rotate(time * 0.004 * (index ? -1 : 1));
      ctx.strokeStyle = index ? "#bda7ff" : "#60e6ff";
      ctx.lineWidth = Math.max(2, board.cell * 0.08);
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = board.cell * 0.45;
      ctx.beginPath();
      ctx.ellipse(0, 0, radius, radius * 0.56, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 0.54, radius * 0.28, Math.PI / 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawParticles() {
    for (const particle of state.particles) {
      const px = board.x + particle.x * board.cell;
      const py = board.y + particle.y * board.cell;
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      ctx.fillStyle = particle.color;
      ctx.fillRect(px, py, particle.size * board.cell, particle.size * board.cell);
      ctx.globalAlpha = 1;
    }
  }

  function drawPopups() {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 " + Math.max(12, board.cell * 0.42) + "px Inter, system-ui, sans-serif";
    for (const popup of state.popups) {
      const alpha = Math.max(0, popup.life / popup.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = popup.color;
      ctx.fillText(popup.text, board.x + popup.x * board.cell, board.y + popup.y * board.cell);
    }
    ctx.globalAlpha = 1;
  }

  function drawVignette(width, height) {
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, "rgba(0, 0, 0, 0.16)");
    gradient.addColorStop(0.5, "rgba(0, 0, 0, 0)");
    gradient.addColorStop(1, "rgba(0, 0, 0, 0.24)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }

  function spawnParticles(x, y, color, count) {
    for (let index = 0; index < count; index += 1) {
      const life = randomBetween(360, 860);
      state.particles.push({
        x,
        y,
        vx: randomBetween(-3.2, 3.2),
        vy: randomBetween(-3.2, 3.2),
        color,
        size: randomBetween(0.06, 0.16),
        life,
        maxLife: life,
      });
    }
  }

  function updateParticles(dt) {
    if (!state) return;
    for (const particle of state.particles) {
      particle.x += (particle.vx * dt) / 1000;
      particle.y += (particle.vy * dt) / 1000;
      particle.vy += (1.8 * dt) / 1000;
      particle.life -= dt;
    }
    state.particles = state.particles.filter((particle) => particle.life > 0);
  }

  function addPopup(x, y, text, color) {
    state.popups.push({ x, y, text, color, life: 780, maxLife: 780 });
  }

  function updatePopups(dt) {
    if (!state) return;
    for (const popup of state.popups) {
      popup.y -= (1.3 * dt) / 1000;
      popup.life -= dt;
    }
    state.popups = state.popups.filter((popup) => popup.life > 0);
  }

  function cellCenter(x, y) {
    return {
      x: board.x + (x + 0.5) * board.cell,
      y: board.y + (y + 0.5) * board.cell,
    };
  }

  function roundRect(x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function starPath(x, y, outer, inner, points) {
    ctx.beginPath();
    for (let index = 0; index < points * 2; index += 1) {
      const radius = index % 2 === 0 ? outer : inner;
      const angle = -Math.PI / 2 + (index * Math.PI) / points;
      const px = x + Math.cos(angle) * radius;
      const py = y + Math.sin(angle) * radius;
      if (index === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function spikyPath(x, y, outer, inner, points) {
    starPath(x, y, outer, inner, points);
  }

  function hexPath(x, y, radius) {
    ctx.beginPath();
    for (let index = 0; index < 6; index += 1) {
      const angle = -Math.PI / 2 + (index * Math.PI * 2) / 6;
      const px = x + Math.cos(angle) * radius;
      const py = y + Math.sin(angle) * radius;
      if (index === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function showToast(message) {
    dom.toast.textContent = message;
    dom.toast.classList.add("show");
    toastTimer = 1500;
  }

  function formatNumber(value) {
    return Math.floor(value).toLocaleString("ko-KR");
  }

  function seconds(value) {
    return Math.ceil(value / 1000) + "s";
  }

  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function shuffle(items) {
    const copy = [...items];
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      [copy[index], copy[swap]] = [copy[swap], copy[index]];
    }
    return copy;
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function unlockAudio() {
    if (!audio.enabled || audio.context) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    audio.context = new AudioContext();
  }

  function playTone(frequency, duration = 0.07, type = "sine", gain = 0.025) {
    if (!audio.enabled) return;
    unlockAudio();
    if (!audio.context) return;
    const now = audio.context.currentTime;
    const oscillator = audio.context.createOscillator();
    const volume = audio.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    volume.gain.setValueAtTime(gain, now);
    volume.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(volume).connect(audio.context.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  function playChord(notes) {
    notes.forEach((note, index) => {
      window.setTimeout(() => playTone(note, 0.08, "triangle", 0.025), index * 42);
    });
  }

  window.addEventListener("resize", resize);

  window.addEventListener("keydown", (event) => {
    if (directions[event.key]) {
      event.preventDefault();
      queueDirection(directions[event.key]);
      if (!state.running && !state.choosingPerk) startGame();
      return;
    }
    if (event.code === "Space") {
      event.preventDefault();
      togglePause();
    } else if (event.key === "Enter" && (!state.running || state.paused)) {
      event.preventDefault();
      startGame();
    } else if (event.key === "r" || event.key === "R") {
      event.preventDefault();
      resetGame(false);
      startGame();
    }
  });

  document.querySelectorAll("[data-dir]").forEach((button) => {
    button.addEventListener("pointerdown", () => {
      queueDirection(mobileDirections[button.dataset.dir]);
      if (!state.running && !state.choosingPerk) startGame();
    });
  });

  dom.playfield.addEventListener("pointerdown", (event) => {
    touchStart = { x: event.clientX, y: event.clientY };
  });

  dom.playfield.addEventListener("pointerup", (event) => {
    if (!touchStart) return;
    const dx = event.clientX - touchStart.x;
    const dy = event.clientY - touchStart.y;
    touchStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
    queueDirection(Math.abs(dx) > Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) });
    if (!state.running && !state.choosingPerk) startGame();
  });

  dom.start.addEventListener("click", startGame);
  dom.pause.addEventListener("click", togglePause);
  dom.restart.addEventListener("click", () => {
    resetGame(false);
    startGame();
  });
  dom.sound.addEventListener("click", () => {
    audio.enabled = !audio.enabled;
    dom.sound.textContent = audio.enabled ? "♪" : "×";
    if (audio.enabled) playTone(440, 0.05, "triangle", 0.025);
  });

  resetGame(true);
  resize();
  requestAnimationFrame(loop);
})();
