const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const lenEl = document.getElementById('len');
const maxLvlEl = document.getElementById('maxlvl');
const comboEl = document.getElementById('combo');
const relicEl = document.getElementById('relic');
const pathEl = document.getElementById('path');
const scoreEl = document.getElementById('score');
const legendEl = document.getElementById('legend');
const pathLegendEl = document.getElementById('path-legend');
const relicLegendEl = document.getElementById('relic-legend');
const hazardLegendEl = document.getElementById('hazard-legend');

const gridSize = 20;
const tileSize = canvas.width / gridSize;
const baseSpeed = 6.5;
const obstacleCount = 16;

const materials = [
  { name: '石头', color: '#7f8c8d' },
  { name: '青铜', color: '#b87333' },
  { name: '精铁', color: '#9aa0a6' },
  { name: '黄金', color: '#f1c40f' },
  { name: '灵晶', color: '#4cd3ff' },
];

const paths = [
  {
    name: '凡境',
    color: '#6fb8c2',
    requirement: 0,
    skill: {
      name: '护体息壳',
      desc: '首次撞击阵法免疫一次',
      effect: 'shield',
    },
  },
  {
    name: '灵境',
    color: '#7dff6b',
    requirement: 6,
    skill: {
      name: '御风游踪',
      desc: '短暂穿行阵法',
      effect: 'phase',
    },
  },
  {
    name: '玄境',
    color: '#ffd36b',
    requirement: 10,
    skill: {
      name: '破阵真意',
      desc: '合成时清除附近阵法',
      effect: 'clear',
    },
  },
  {
    name: '灵蛇化龙',
    color: '#4cd3ff',
    requirement: 14,
    skill: {
      name: '化龙之势',
      desc: '连击达到 3 时速度提升',
      effect: 'surge',
    },
  },
];

const relics = [
  { name: '灵果', color: '#7dff6b', effect: 'grow', desc: '额外增加一节' },
  { name: '灵丹', color: '#ff7ad9', effect: 'upgrade', desc: '随机一节升级' },
  { name: '灵符', color: '#ffd36b', effect: 'purify', desc: '净化并缩短' },
];

const hazardTypes = [
  { name: '灵火阵', color: '#ff6b6b', effect: 'burn', desc: '触碰即败', weight: 2 },
  { name: '寒霜阵', color: '#7fb2ff', effect: 'slow', desc: '减速 2 秒', weight: 4 },
  { name: '锁魂阵', color: '#b68cff', effect: 'jam', desc: '禁转向 1.6 秒', weight: 3 },
];

const spawnLevels = [0, 0, 0, 1, 1, 2];

let snake = [];
let obstacles = [];
let direction = { x: 1, y: 0 };
let pendingDir = null;
let food = null;
let relic = null;
let score = 0;
let combo = 0;
let lastRelicName = '无';
let paused = false;
let gameOver = false;

let shieldCharges = 0;
let phaseTimer = 0;
let slowTimer = 0;
let jamTimer = 0;
let surgeTimer = 0;
let comboTimer = 0;

function initLegend() {
  legendEl.innerHTML = '';
  materials.forEach((m, i) => {
    const li = document.createElement('li');
    const swatch = document.createElement('span');
    swatch.className = 'swatch';
    swatch.style.background = m.color;
    const label = document.createElement('span');
    label.textContent = `Lv${i + 1} ${m.name}`;
    li.appendChild(swatch);
    li.appendChild(label);
    legendEl.appendChild(li);
  });

  pathLegendEl.innerHTML = '';
  paths.forEach((p, i) => {
    const li = document.createElement('li');
    const swatch = document.createElement('span');
    swatch.className = 'swatch round';
    swatch.style.background = p.color;
    const label = document.createElement('span');
    label.textContent = `${i + 1}. ${p.name} · ${p.skill.name}`;
    li.appendChild(swatch);
    li.appendChild(label);
    pathLegendEl.appendChild(li);
  });

  relicLegendEl.innerHTML = '';
  relics.forEach(r => {
    const li = document.createElement('li');
    const swatch = document.createElement('span');
    swatch.className = 'swatch';
    swatch.style.background = r.color;
    const label = document.createElement('span');
    label.textContent = `${r.name} · ${r.desc}`;
    li.appendChild(swatch);
    li.appendChild(label);
    relicLegendEl.appendChild(li);
  });

  hazardLegendEl.innerHTML = '';
  hazardTypes.forEach(h => {
    const li = document.createElement('li');
    const swatch = document.createElement('span');
    swatch.className = 'swatch';
    swatch.style.background = h.color;
    const label = document.createElement('span');
    label.textContent = `${h.name} · ${h.desc}`;
    li.appendChild(swatch);
    li.appendChild(label);
    hazardLegendEl.appendChild(li);
  });
}

function resetGame() {
  snake = [
    { x: 8, y: 10, level: 0 },
    { x: 7, y: 10, level: 0 },
    { x: 6, y: 10, level: 0 },
  ];
  obstacles = [];
  direction = { x: 1, y: 0 };
  pendingDir = null;
  score = 0;
  combo = 0;
  lastRelicName = '无';
  paused = false;
  gameOver = false;
  shieldCharges = 0;
  phaseTimer = 0;
  slowTimer = 0;
  jamTimer = 0;
  surgeTimer = 0;
  comboTimer = 0;
  buildObstacles();
  spawnFood();
  spawnRelic(0.2);
  updateHud();
}

function updateHud() {
  lenEl.textContent = String(snake.length);
  maxLvlEl.textContent = String(1 + Math.max(...snake.map(s => s.level)));
  comboEl.textContent = String(combo);
  relicEl.textContent = lastRelicName;
  scoreEl.textContent = String(score);
  pathEl.textContent = getPath().name;
}

function getPath() {
  const scoreValue = snake.reduce((sum, seg) => sum + seg.level, 0);
  let current = paths[0];
  paths.forEach(p => {
    if (scoreValue >= p.requirement) current = p;
  });
  return current;
}

function isOccupied(x, y) {
  if (snake.some(seg => seg.x === x && seg.y === y)) return true;
  if (obstacles.some(o => o.x === x && o.y === y)) return true;
  if (food && food.x === x && food.y === y) return true;
  if (relic && relic.x === x && relic.y === y) return true;
  return false;
}

function buildObstacles() {
  const maxAttempts = 400;
  let attempts = 0;
  while (obstacles.length < obstacleCount && attempts < maxAttempts) {
    attempts += 1;
    const x = Math.floor(Math.random() * gridSize);
    const y = Math.floor(Math.random() * gridSize);
    if (snake.some(seg => seg.x === x && seg.y === y)) continue;
    if (obstacles.some(o => o.x === x && o.y === y)) continue;
    if (Math.abs(x - snake[0].x) + Math.abs(y - snake[0].y) < 4) continue;
    const type = pickWeighted(hazardTypes);
    obstacles.push({ x, y, type, cooldown: 0 });
  }
}

function spawnFood() {
  const level = spawnLevels[Math.floor(Math.random() * spawnLevels.length)];
  let x, y;
  do {
    x = Math.floor(Math.random() * gridSize);
    y = Math.floor(Math.random() * gridSize);
  } while (isOccupied(x, y));
  food = { x, y, level };
}

function spawnRelic(chance = 0.18) {
  if (relic || Math.random() > chance) return;
  const type = relics[Math.floor(Math.random() * relics.length)];
  let x, y;
  do {
    x = Math.floor(Math.random() * gridSize);
    y = Math.floor(Math.random() * gridSize);
  } while (isOccupied(x, y));
  relic = { x, y, type };
}

function moveSnake() {
  if (pendingDir) {
    direction = pendingDir;
    pendingDir = null;
  }

  const head = snake[0];
  const next = {
    x: (head.x + direction.x + gridSize) % gridSize,
    y: (head.y + direction.y + gridSize) % gridSize,
    level: head.level,
  };

  const obstacle = obstacles.find(o => o.x === next.x && o.y === next.y);
  if (obstacle) {
    if (!handleObstacleHit(obstacle)) {
      gameOver = true;
      return;
    }
  }

  if (snake.some(seg => seg.x === next.x && seg.y === next.y)) {
    gameOver = true;
    return;
  }

  snake.unshift(next);

  let ateFood = false;
  let ateRelic = false;

  if (food && next.x === food.x && next.y === food.y) {
    next.level = food.level;
    score += (food.level + 1) * 10;
    ateFood = true;
    spawnFood();
    const bonusChance = combo >= 2 ? 0.06 : 0;
    spawnRelic(0.18 + bonusChance);
  }

  if (relic && next.x === relic.x && next.y === relic.y) {
    ateRelic = true;
    applyRelic(relic.type);
    lastRelicName = relic.type.name;
    relic = null;
  }

  if (!ateFood) {
    snake.pop();
  }

  const merges = mergeSegments();
  if (merges > 0) {
    combo += 1;
    comboTimer = 2.8;
    score += merges * 18 * combo;
    applySkillOnMerge(merges);
  } else if (!ateRelic && comboTimer <= 0) {
    combo = 0;
  }

  updateHud();
}

function handleObstacleHit(obstacle) {
  if (obstacle.cooldown > 0) return true;
  if (phaseTimer > 0) {
    return true;
  }
  if (obstacle.type.effect === 'burn') {
    return false;
  }
  if (obstacle.type.effect === 'slow') {
    slowTimer = 2;
    obstacle.cooldown = 1.2;
    return true;
  }
  if (obstacle.type.effect === 'jam') {
    jamTimer = 1.6;
    obstacle.cooldown = 1.2;
    return true;
  }

  if (shieldCharges > 0) {
    shieldCharges -= 1;
    obstacle.cooldown = 1.6;
    return true;
  }

  return false;
}

function applyRelic(type) {
  if (type.effect === 'grow') {
    const tail = snake[snake.length - 1];
    snake.push({ x: tail.x, y: tail.y, level: tail.level });
    score += 15;
  }
  if (type.effect === 'upgrade') {
    const idx = Math.floor(Math.random() * snake.length);
    if (snake[idx].level < materials.length - 1) {
      snake[idx].level += 1;
      score += 25;
    }
  }
  if (type.effect === 'purify') {
    const removeCount = Math.min(2, Math.max(0, snake.length - 3));
    if (removeCount > 0) {
      snake.splice(-removeCount, removeCount);
      score += 20;
    }
  }
}

function applySkillOnMerge(merges) {
  const path = getPath();
  if (path.skill.effect === 'shield') {
    shieldCharges = Math.min(1, shieldCharges + merges);
  }
  if (path.skill.effect === 'phase') {
    phaseTimer = Math.min(2.6, phaseTimer + merges * 0.4);
  }
  if (path.skill.effect === 'clear') {
    clearNearbyObstacles();
  }
  if (path.skill.effect === 'surge') {
    if (combo >= 3) {
      surgeTimer = 2.2;
    }
  }
}

function clearNearbyObstacles() {
  const head = snake[0];
  obstacles = obstacles.filter(o => {
    const dist = Math.abs(o.x - head.x) + Math.abs(o.y - head.y);
    return dist > 2;
  });
}

function mergeSegments() {
  let merged = true;
  let mergeCount = 0;
  while (merged) {
    merged = false;
    for (let i = 0; i <= snake.length - 3; i += 1) {
      const a = snake[i];
      const b = snake[i + 1];
      const c = snake[i + 2];
      if (a.level === b.level && b.level === c.level && a.level < materials.length - 1) {
        snake.splice(i + 1, 2);
        a.level += 1;
        score += (a.level + 1) * 30;
        mergeCount += 1;
        merged = true;
        break;
      }
    }
  }
  return mergeCount;
}

function drawCell(x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x * tileSize, y * tileSize, tileSize, tileSize);
}

function draw() {
  ctx.fillStyle = '#0c222b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = 'rgba(19, 57, 70, 0.7)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= gridSize; i++) {
    ctx.beginPath();
    ctx.moveTo(i * tileSize, 0);
    ctx.lineTo(i * tileSize, canvas.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * tileSize);
    ctx.lineTo(canvas.width, i * tileSize);
    ctx.stroke();
  }

  obstacles.forEach(o => {
    const tone = o.cooldown > 0 ? 0.4 : 1;
    drawCell(o.x, o.y, o.type.color);
    ctx.fillStyle = `rgba(0,0,0,${0.3 * tone})`;
    ctx.fillRect(o.x * tileSize + 2, o.y * tileSize + 2, tileSize - 4, tileSize - 4);
  });

  if (food) {
    drawCell(food.x, food.y, materials[food.level].color);
  }

  if (relic) {
    drawCell(relic.x, relic.y, relic.type.color);
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.strokeRect(relic.x * tileSize + 2, relic.y * tileSize + 2, tileSize - 4, tileSize - 4);
  }

  const path = getPath();
  const auraRadius = Math.min(40, 10 + combo * 3);
  ctx.strokeStyle = path.color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(snake[0].x * tileSize + tileSize / 2, snake[0].y * tileSize + tileSize / 2, auraRadius, 0, Math.PI * 2);
  ctx.stroke();

  snake.forEach((seg, idx) => {
    const shade = idx === 0 ? '#ffffff' : '#000000';
    drawCell(seg.x, seg.y, materials[seg.level].color);
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.strokeRect(seg.x * tileSize + 1, seg.y * tileSize + 1, tileSize - 2, tileSize - 2);
    if (idx === 0) {
      ctx.fillStyle = shade;
      ctx.fillRect(seg.x * tileSize + tileSize * 0.25, seg.y * tileSize + tileSize * 0.25, tileSize * 0.15, tileSize * 0.15);
      ctx.fillRect(seg.x * tileSize + tileSize * 0.6, seg.y * tileSize + tileSize * 0.25, tileSize * 0.15, tileSize * 0.15);
      if (phaseTimer > 0) {
        ctx.strokeStyle = 'rgba(125,255,107,0.7)';
        ctx.strokeRect(seg.x * tileSize + 3, seg.y * tileSize + 3, tileSize - 6, tileSize - 6);
      }
    }
  });

  if (paused || gameOver) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#e6f5f7';
    ctx.font = '20px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(gameOver ? 'GAME OVER' : 'PAUSED', canvas.width / 2, canvas.height / 2);
  }
}

let lastTime = 0;
let tick = 0;

function loop(time) {
  const dt = (time - lastTime) / 1000;
  if (!paused && !gameOver) {
    tick += dt;
    const speed = getSpeed();
    if (tick > 1 / speed) {
      tick = 0;
      moveSnake();
    }
    updateTimers(dt);
  }
  draw();
  lastTime = time;
  requestAnimationFrame(loop);
}

function getSpeed() {
  let speed = baseSpeed;
  if (slowTimer > 0) speed -= 1.6;
  if (surgeTimer > 0) speed += 2;
  return Math.max(3.5, speed);
}

function updateTimers(dt) {
  phaseTimer = Math.max(0, phaseTimer - dt);
  slowTimer = Math.max(0, slowTimer - dt);
  jamTimer = Math.max(0, jamTimer - dt);
  surgeTimer = Math.max(0, surgeTimer - dt);
  comboTimer = Math.max(0, comboTimer - dt);
  obstacles.forEach(o => {
    o.cooldown = Math.max(0, o.cooldown - dt);
  });
}

function setDirection(next) {
  if (jamTimer > 0) return;
  if (direction.x + next.x === 0 && direction.y + next.y === 0) return;
  pendingDir = next;
}

function pickWeighted(list) {
  const total = list.reduce((sum, item) => sum + (item.weight ?? 1), 0);
  let roll = Math.random() * total;
  for (const item of list) {
    roll -= item.weight ?? 1;
    if (roll <= 0) return item;
  }
  return list[list.length - 1];
}

window.addEventListener('keydown', e => {
  if (e.key === ' ') {
    paused = !paused;
    return;
  }
  if (e.key.toLowerCase() === 'r') {
    resetGame();
    return;
  }

  const dirMap = {
    ArrowUp: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 },
    ArrowLeft: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
  };
  const next = dirMap[e.key];
  if (!next) return;
  setDirection(next);
});

let touchStart = null;
let touchMoved = false;

canvas.addEventListener('pointerdown', e => {
  touchStart = { x: e.clientX, y: e.clientY };
  touchMoved = false;
});

canvas.addEventListener('pointermove', e => {
  if (!touchStart) return;
  const dx = e.clientX - touchStart.x;
  const dy = e.clientY - touchStart.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 24) return;

  touchMoved = true;
  if (Math.abs(dx) > Math.abs(dy)) {
    setDirection({ x: dx > 0 ? 1 : -1, y: 0 });
  } else {
    setDirection({ x: 0, y: dy > 0 ? 1 : -1 });
  }
  touchStart = { x: e.clientX, y: e.clientY };
});

canvas.addEventListener('pointerup', () => {
  if (!touchMoved) {
    paused = !paused;
  }
  touchStart = null;
  touchMoved = false;
});

initLegend();
resetGame();
requestAnimationFrame(loop);