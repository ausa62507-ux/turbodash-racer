// ============ SETUP ============
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// ============ GAME STATE ============
let gameRunning = false;
let score = 0;
let lap = 1;
const totalLaps = 3;
let distanceThisLap = 0;
const lapDistance = 4000; // distance needed to complete one lap (longer race now)
let speed = 0;
const maxSpeed = 9; // hard mode: fast max speed
const acceleration = 0.15;
let roadOffset = 0;

// Player car
const player = {
  width: 40,
  height: 70,
  x: 0,
  y: 0,
  laneX: 0
};

// Opponent cars (obstacles)
let opponents = [];
const opponentWidth = 40;
const opponentHeight = 70;
let spawnTimer = 0;
let spawnInterval = 55; // frames between spawns (hard mode: frequent)

// Road boundaries (percentage of canvas width)
const roadLeftPct = 0.15;
const roadRightPct = 0.85;

let keys = { left: false, right: false };

// ============ DOM ELEMENTS ============
const lapDisplay = document.getElementById('lapDisplay');
const scoreDisplay = document.getElementById('scoreDisplay');
const speedDisplay = document.getElementById('speedDisplay');
const startScreen = document.getElementById('startScreen');
const gameOverScreen = document.getElementById('gameOverScreen');
const winScreen = document.getElementById('winScreen');
const finalScoreText = document.getElementById('finalScoreText');
const winScoreText = document.getElementById('winScoreText');
const startBtn = document.getElementById('startBtn');
const restartBtn = document.getElementById('restartBtn');
const winRestartBtn = document.getElementById('winRestartBtn');
const leftBtn = document.getElementById('leftBtn');
const rightBtn = document.getElementById('rightBtn');

// ============ INIT / RESET ============
function resetGame() {
  score = 0;
  lap = 1;
  distanceThisLap = 0;
  speed = 0;
  spawnTimer = 0;
  opponents = [];
  player.x = canvas.width / 2 - player.width / 2;
  player.y = canvas.height - player.height - 40;
  updateHUD();
}

function updateHUD() {
  lapDisplay.textContent = `Lap: ${lap} / ${totalLaps}`;
  scoreDisplay.textContent = `Score: ${Math.floor(score)}`;
  speedDisplay.textContent = `Speed: ${Math.floor(speed * 20)}`;
}

// ============ INPUT ============
document.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
});
document.addEventListener('keyup', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
});

function bindHoldButton(btn, onDown, onUp) {
  btn.addEventListener('touchstart', (e) => { e.preventDefault(); onDown(); });
  btn.addEventListener('touchend', (e) => { e.preventDefault(); onUp(); });
  btn.addEventListener('mousedown', onDown);
  btn.addEventListener('mouseup', onUp);
  btn.addEventListener('mouseleave', onUp);
}
bindHoldButton(leftBtn, () => keys.left = true, () => keys.left = false);
bindHoldButton(rightBtn, () => keys.right = true, () => keys.right = false);

// ============ OPPONENT SPAWNING ============
function spawnOpponent() {
  const roadLeft = canvas.width * roadLeftPct;
  const roadRight = canvas.width * roadRightPct;
  const laneCount = 3;
  const laneWidth = (roadRight - roadLeft) / laneCount;
  const lane = Math.floor(Math.random() * laneCount);
  const x = roadLeft + lane * laneWidth + (laneWidth - opponentWidth) / 2;

  opponents.push({
    x: x,
    y: -opponentHeight,
    width: opponentWidth,
    height: opponentHeight,
    color: ['#3498db', '#f39c12', '#9b59b6', '#1abc9c'][Math.floor(Math.random() * 4)]
  });
}

// ============ COLLISION ============
function checkCollision(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

// ============ DRAWING ============
function drawRoad() {
  ctx.fillStyle = '#4a4a4a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const roadLeft = canvas.width * roadLeftPct;
  const roadRight = canvas.width * roadRightPct;

  // grass sides
  ctx.fillStyle = '#2d6a2d';
  ctx.fillRect(0, 0, roadLeft, canvas.height);
  ctx.fillRect(roadRight, 0, canvas.width - roadRight, canvas.height);

  // road edges
  ctx.fillStyle = '#fff';
  ctx.fillRect(roadLeft - 4, 0, 4, canvas.height);
  ctx.fillRect(roadRight, 0, 4, canvas.height);

  // lane dashes
  ctx.fillStyle = '#f1c40f';
  const laneCount = 3;
  const laneWidth = (roadRight - roadLeft) / laneCount;
  for (let lane = 1; lane < laneCount; lane++) {
    const lx = roadLeft + lane * laneWidth;
    for (let y = -40; y < canvas.height; y += 60) {
      const dashY = (y + roadOffset) % (canvas.height + 60) - 60;
      ctx.fillRect(lx - 2, dashY, 4, 30);
    }
  }
}

function drawCar(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
  // windshield
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(x + w * 0.15, y + h * 0.1, w * 0.7, h * 0.25);
  // headlights
  ctx.fillStyle = '#fff';
  ctx.fillRect(x + 4, y, 6, 6);
  ctx.fillRect(x + w - 10, y, 6, 6);
}

function draw() {
  drawRoad();
  drawCar(player.x, player.y, player.width, player.height, '#e74c3c');
  for (const opp of opponents) {
    drawCar(opp.x, opp.y, opp.width, opp.height, opp.color);
  }
}

// ============ UPDATE ============
function update() {
  // accelerate to max speed automatically (hard mode: always fast)
  if (speed < maxSpeed) speed += acceleration;

  // steering
  const moveSpeed = 6;
  const roadLeft = canvas.width * roadLeftPct;
  const roadRight = canvas.width * roadRightPct;

  if (keys.left) player.x -= moveSpeed;
  if (keys.right) player.x += moveSpeed;

  // clamp to road
  if (player.x < roadLeft + 4) player.x = roadLeft + 4;
  if (player.x + player.width > roadRight - 4) player.x = roadRight - 4 - player.width;

  // move road + opponents
  roadOffset += speed;
  for (const opp of opponents) {
    opp.y += speed;
  }
  opponents = opponents.filter(o => o.y < canvas.height + 100);

  // spawn new opponents
  spawnTimer++;
  if (spawnTimer >= spawnInterval) {
    spawnTimer = 0;
    spawnOpponent();
  }

  // collision check
  for (const opp of opponents) {
    if (checkCollision(player, opp)) {
      endGame(false);
      return;
    }
  }

  // score & lap progress
  score += speed * 0.1;
  distanceThisLap += speed;
  if (distanceThisLap >= lapDistance) {
    distanceThisLap = 0;
    lap++;
    spawnInterval = Math.max(30, spawnInterval - 5); // gets harder each lap
    if (lap > totalLaps) {
      endGame(true);
      return;
    }
  }

  updateHUD();
}

// ============ GAME LOOP ============
function loop() {
  if (!gameRunning) return;
  update();
  draw();
  requestAnimationFrame(loop);
}

// ============ START / END ============
function startGame() {
  resetGame();
  startScreen.classList.add('hidden');
  gameOverScreen.classList.add('hidden');
  winScreen.classList.add('hidden');
  gameRunning = true;
  loop();
}

function endGame(won) {
  gameRunning = false;
  if (won) {
    winScoreText.textContent = `Score: ${Math.floor(score)}`;
    winScreen.classList.remove('hidden');
  } else {
    finalScoreText.textContent = `Score: ${Math.floor(score)}`;
    gameOverScreen.classList.remove('hidden');
  }
}

// ============ BUTTON EVENTS ============
startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);
winRestartBtn.addEventListener('click', startGame);