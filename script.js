// ===================================================
// 1단계: Matter.js 연결 확인
// ===================================================
console.log("script.js 연결 성공!");
console.log("Matter.js 버전:", Matter.version);

// Matter.js에서 자주 쓰는 도구들을 짧은 이름으로 꺼내 두기
const { Engine, Render, Runner, Bodies, Composite, Events } = Matter;

// 테스트용 설정 (true로 두면 벽 위치를 눈으로 확인할 수 있음)
const DEBUG = false;


// ===================================================
// 게임 설정 (숫자를 바꾸고 싶으면 여기만 고치면 됨)
// ===================================================
const DROP_DELAY = 500;       // 떨어뜨린 뒤 다음 과일이 나올 때까지 (ms)
const OVER_TIME = 2000;       // 선 위에 이만큼(ms) 머물면 게임 오버
const NEW_FRUIT_TIME = 1000;  // 생긴 지 이만큼(ms)이 안 된 과일은 검사하지 않음
const DROP_KINDS = 4;         // 집게에 나오는 과일 종류 (1~4단계)

// 과일 8단계
// radius : 상자 너비가 400px일 때의 물리 원 반지름
// score  : 이 과일 두 개가 합쳐질 때 얻는 점수
// imgSize: 원본 이미지 크기(px)
// bodyY, bodyR: 이미지에서 꼭지·잎을 뺀 몸통의 중심 높이와 반지름 (이미지 크기 = 1)
const FRUITS = [
  { name: "체리",     radius: 15, score: 2,   imgSize: 361, bodyY: 0.630, bodyR: 0.407 },
  { name: "딸기",     radius: 22, score: 4,   imgSize: 359, bodyY: 0.535, bodyR: 0.440 },
  { name: "포도",     radius: 30, score: 8,   imgSize: 388, bodyY: 0.560, bodyR: 0.430 },
  { name: "귤",       radius: 38, score: 16,  imgSize: 358, bodyY: 0.585, bodyR: 0.433 },
  { name: "사과",     radius: 47, score: 32,  imgSize: 379, bodyY: 0.586, bodyR: 0.423 },
  { name: "복숭아",   radius: 57, score: 64,  imgSize: 372, bodyY: 0.578, bodyR: 0.427 },
  { name: "파인애플", radius: 68, score: 128, imgSize: 429, bodyY: 0.628, bodyR: 0.361 },
  { name: "수박",     radius: 80, score: 256, imgSize: 430, bodyY: 0.572, bodyR: 0.430 },
];

// 레벨마다 목표 점수(누적)와 달성 보상 코인
const LEVELS = [
  { target: 100,  reward: 30 },
  { target: 300,  reward: 40 },
  { target: 600,  reward: 50 },
  { target: 1000, reward: 60 },
  { target: 1500, reward: 80 },
  { target: 2200, reward: 100 },
  { target: 3000, reward: 120 },
  { target: 4000, reward: 150 },
];
const EXTRA_TARGET = 1200; // 레벨 9부터는 목표 점수가 1200씩 늘어남
const EXTRA_REWARD = 150;  // 레벨 9부터의 보상 코인

// 게임의 현재 상태
const state = {
  score: 0,
  level: 1,
  coins: 0,
  currentFruit: randomFruit(), // 집게에 든 과일 (FRUITS 번호, 0부터 시작)
  nextFruit: randomFruit(),    // 다음에 나올 과일
  canDrop: true,               // 떨어뜨릴 수 있는지
  gameOver: false,
};


// ===================================================
// 2단계: 상자 안에 물리 세계 만들기
// ===================================================

// 과일이 들어갈 상자 (HTML의 .box-body)
const box = document.querySelector(".box");
const boxBody = document.querySelector(".box-body");

// 상자의 실제 크기 (화면 크기에 따라 달라짐)
const WIDTH = boxBody.clientWidth;
const HEIGHT = boxBody.clientHeight;

// 과일 크기를 상자 너비에 맞추는 비율
const SCALE = WIDTH / 400;

// 물리 엔진: 중력, 충돌 같은 계산을 담당
const engine = Engine.create();

// 렌더러: 계산된 결과를 캔버스에 그려 줌
const render = Render.create({
  element: boxBody,              // 상자 안에 캔버스를 넣음
  engine: engine,
  options: {
    width: WIDTH,
    height: HEIGHT,
    wireframes: false,           // true면 선으로만 그림
    background: "transparent",   // 상자 배경색이 보이도록 투명하게
    pixelRatio: window.devicePixelRatio || 1, // 고해상도 화면에서도 선명하게
  },
});

// 벽 만들기
// 벽은 두껍게(60px) 만들어서 빠른 과일도 뚫고 나가지 못하게 한다.
// 벽의 안쪽 면이 상자 테두리와 딱 맞도록 바깥쪽에 배치한다.
const WALL = 60;
const wallStyle = {
  isStatic: true, // 움직이지 않는 물체
  render: {
    // DEBUG일 때만 벽을 빨갛게 보여 줌
    fillStyle: DEBUG ? "rgba(217, 104, 104, 0.5)" : "transparent",
  },
};

// DEBUG일 때는 벽이 캔버스 안쪽으로 6px 보이게 해서 위치를 확인한다.
const peek = DEBUG ? 6 : 0;

const floor = Bodies.rectangle(
  WIDTH / 2, HEIGHT + WALL / 2 - peek,    // 가운데 x, 바닥 아래
  WIDTH + WALL * 2, WALL,
  wallStyle
);
const leftWall = Bodies.rectangle(
  -WALL / 2 + peek, HEIGHT / 2,           // 상자 왼쪽 바깥
  WALL, HEIGHT * 3,                       // 위로 넉넉하게 높이 잡기
  wallStyle
);
const rightWall = Bodies.rectangle(
  WIDTH + WALL / 2 - peek, HEIGHT / 2,    // 상자 오른쪽 바깥
  WALL, HEIGHT * 3,
  wallStyle
);

Composite.add(engine.world, [floor, leftWall, rightWall]);

// 그리기와 물리 계산 시작
Render.run(render);
const runner = Runner.create();
Runner.run(runner, engine);


// ===================================================
// 과일 도우미 함수
// ===================================================

// 집게에 나올 과일을 무작위로 고르기
function randomFruit() {
  return Math.floor(Math.random() * DROP_KINDS);
}

// 실제 상자 크기에 맞춘 물리 원의 반지름
function getRadius(index) {
  return FRUITS[index].radius * SCALE;
}

// 몸통이 물리 원과 딱 맞게 보이는 이미지 크기
function getImageSize(index) {
  return getRadius(index) / FRUITS[index].bodyR;
}

function getImagePath(index) {
  return `images/fruit${index + 1}.png`;
}

// 상자 안의 과일만 골라내기 (벽과 바닥은 fruitIndex가 없음)
function getFruits() {
  return Composite.allBodies(engine.world).filter((b) => b.fruitIndex !== undefined);
}

// 과일 물리 물체를 만들어 상자에 넣기
function createFruitBody(x, y, index) {
  const scale = getImageSize(index) / FRUITS[index].imgSize;
  const body = Bodies.circle(x, y, getRadius(index), {
    restitution: 0.3,  // 살짝만 튀게
    friction: 0.2,
    render: {
      sprite: { texture: getImagePath(index), xScale: scale, yScale: scale },
    },
  });
  // 이미지의 '몸통 중심'이 물리 원의 중심에 오게 맞추기
  body.render.sprite.yOffset = FRUITS[index].bodyY;

  body.fruitIndex = index;                      // 몇 단계 과일인지
  body.createdAt = engine.timing.timestamp;     // 생긴 시각 (게임 오버 검사에 사용)
  body.overSince = null;                        // 선을 넘기 시작한 시각
  Composite.add(engine.world, body);
  return body;
}


// ===================================================
// 4단계: 집게 좌우 이동
// ===================================================
const dropper = document.querySelector(".dropper");     // 집게 전체 (막대 + 집게 팔 + 과일)
const playArea = document.querySelector(".play-area");  // 이벤트를 받을 영역 (상자 주변)
const holdingEl = document.querySelector(".holding");  // 집게에 매달린 과일 그림

let clawX = WIDTH / 2;     // 집게의 현재 x 위치 (처음엔 상자 가운데)
let isPressing = false;    // 지금 누르고 있는 중인지

// 상자를 조작할 수 있는 상태인지
function isPlayable() {
  return !state.gameOver;
}

// 과일이 상자 밖으로 못 나가게 x를 제한 (과일 반지름만큼 안쪽에서 멈춤)
function clampX(x, index) {
  const r = getRadius(index);
  return Math.max(r, Math.min(WIDTH - r, x));
}

// clawX에 맞춰 집게 옮기기 (원래 가운데에 있으니 가운데에서 떨어진 만큼 이동)
function placeClaw() {
  clawX = clampX(clawX, state.currentFruit);
  dropper.style.transform = `translateX(${clawX - WIDTH / 2}px)`;
}

// 화면 기준 위치 → 상자 기준 위치로 바꾸기
function toBoxPoint(clientX, clientY) {
  const rect = boxBody.getBoundingClientRect();
  return {
    x: clientX - rect.left - boxBody.clientLeft,   // clientLeft = 상자 테두리 두께
    y: clientY - rect.top - boxBody.clientTop,
  };
}

// 집게를 옮기는 함수
function moveClaw(clientX) {
  if (!isPlayable()) return;
  clawX = toBoxPoint(clientX, 0).x;
  placeClaw();
}

// 누를 때: 그 위치로 집게 이동
playArea.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return; // 마우스 오른쪽 버튼은 무시
  isPressing = true;
  playArea.setPointerCapture(e.pointerId); // 손가락이 영역 밖으로 나가도 계속 따라오게
  moveClaw(e.clientX);
});

// 움직일 때: 마우스는 항상, 손가락은 누르고 있을 때만 따라오기
playArea.addEventListener("pointermove", (e) => {
  if (e.pointerType === "mouse" || isPressing) {
    moveClaw(e.clientX);
  }
});

// 뗄 때: 과일 떨어뜨리기
playArea.addEventListener("pointerup", () => {
  if (!isPressing) return;
  isPressing = false;
  dropFruit();
});

// 전화가 오는 등 터치가 중간에 끊겼을 때
playArea.addEventListener("pointercancel", () => {
  isPressing = false;
});


// ===================================================
// 5단계: 과일 떨어뜨리기
// ===================================================
function dropFruit() {
  if (!isPlayable() || !state.canDrop) return;
  state.canDrop = false;

  // 집게 과일의 몸통 중심을 상자 기준 좌표로 바꾸기
  const index = state.currentFruit;
  const imgRect = holdingEl.getBoundingClientRect();
  const centerY = toBoxPoint(0, imgRect.top + imgRect.height / 2).y;
  const y = centerY + (FRUITS[index].bodyY - 0.5) * getImageSize(index);

  // 같은 위치에 물리 물체를 만들고, 집게 과일 그림은 숨기기
  createFruitBody(clawX, y, index);
  holdingEl.style.visibility = "hidden";

  prepareNextFruit();
}


// ===================================================
// 6단계: 다음 과일 준비
// ===================================================
const nextEl = document.querySelector("#next-fruit");
const nextName = document.querySelector("#next-name");
let nextFruitTimer = null;

// 집게에 든 과일 보여 주기
function showHoldingFruit() {
  const index = state.currentFruit;
  const size = getImageSize(index);
  holdingEl.setAttribute("aria-label", `집게에 든 과일: ${FRUITS[index].name}`);
  holdingEl.style.width = `${size}px`;
  holdingEl.style.height = `${size}px`;
  paintFruit(holdingEl, index);
  holdingEl.style.visibility = "visible";
}

// 다음 과일 미리보기
function showNextFruit() {
  const fruit = FRUITS[state.nextFruit];
  nextEl.setAttribute("aria-label", `다음 과일: ${fruit.name}`);
  paintFruit(nextEl, state.nextFruit);
  nextName.textContent = fruit.name;
}

// 다음 과일을 집게로 옮기고, 0.5초 뒤에 보여 주기
function prepareNextFruit() {
  state.currentFruit = state.nextFruit;
  state.nextFruit = randomFruit();
  showNextFruit();

  nextFruitTimer = setTimeout(() => {
    placeClaw(); // 과일 크기가 바뀌었으니 벽 안쪽으로 다시 제한
    showHoldingFruit();
    state.canDrop = true;
  }, DROP_DELAY);
}


// ===================================================
// 7단계: 같은 과일 합치기
// ===================================================
Events.on(engine, "collisionStart", (event) => {
  for (const { bodyA, bodyB } of event.pairs) {
    if (bodyA.fruitIndex === undefined || bodyB.fruitIndex === undefined) continue; // 벽, 바닥
    if (bodyA.fruitIndex !== bodyB.fruitIndex) continue;  // 다른 과일
    if (bodyA.isMerging || bodyB.isMerging) continue;     // 이미 합쳐지는 중
    mergeFruits(bodyA, bodyB);
  }
});

function mergeFruits(bodyA, bodyB) {
  // 한 과일이 두 번 합쳐지지 않게 표시
  bodyA.isMerging = true;
  bodyB.isMerging = true;

  const index = bodyA.fruitIndex;
  const x = (bodyA.position.x + bodyB.position.x) / 2;
  const y = (bodyA.position.y + bodyB.position.y) / 2;
  Composite.remove(engine.world, [bodyA, bodyB]);

  // 수박끼리 합쳐지면 다음 단계가 없으므로 둘 다 사라짐
  if (index < FRUITS.length - 1) {
    // 커진 과일이 바닥에 박히지 않게 상자 안쪽에 만든다
    const r = getRadius(index + 1);
    const safeY = Math.min(HEIGHT - r, y);
    createFruitBody(clampX(x, index + 1), safeY, index + 1);
  }
  addScore(FRUITS[index].score);
}


// ===================================================
// 8단계: 점수, 레벨, 코인
// ===================================================
const levelEl = document.querySelector("#level");
const targetEl = document.querySelector("#target");
const scoreEl = document.querySelector("#score");
const coinEl = document.querySelector("#coin");

function getTarget(level) {
  if (level <= LEVELS.length) return LEVELS[level - 1].target;
  return LEVELS[LEVELS.length - 1].target + EXTRA_TARGET * (level - LEVELS.length);
}

function getReward(level) {
  return level <= LEVELS.length ? LEVELS[level - 1].reward : EXTRA_REWARD;
}

function addScore(amount) {
  state.score += amount;
  // 한 번에 목표를 두 개 넘을 수도 있어서 if가 아니라 while
  while (state.score >= getTarget(state.level)) {
    const reward = getReward(state.level);
    state.coins += reward;
    state.level += 1;
    showToast(`레벨 ${state.level}! 코인 +${reward}`);
  }
  updateScreen();
}

// state 값을 화면에 반영하기
function updateScreen() {
  levelEl.textContent = state.level;
  targetEl.textContent = getTarget(state.level);
  scoreEl.textContent = state.score;
  coinEl.textContent = state.coins;
}

// 잠깐 나타났다 사라지는 알림
const toast = document.querySelector("#toast");
let toastTimer = null;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 1600);
}


// ===================================================
// 9단계: 게임 오버와 다시 하기
// ===================================================
const gameOverModal = document.querySelector("#game-over");

// 게임 오버 선의 위치는 화면에 그려진 점선에서 그대로 읽어 온다
const DEAD_LINE = document.querySelector(".dead-line").offsetTop;

// 물리 계산이 한 번 끝날 때마다 선을 넘은 과일이 있는지 확인
// 시간은 물리 엔진의 시계로 잰다.
Events.on(engine, "afterUpdate", () => {
  if (state.gameOver) return;
  const now = engine.timing.timestamp;

  for (const body of getFruits()) {
    const top = body.position.y - getRadius(body.fruitIndex);
    const isNew = now - body.createdAt < NEW_FRUIT_TIME;

    if (isNew || top >= DEAD_LINE) {
      body.overSince = null;
    } else if (body.overSince === null) {
      body.overSince = now;
    } else if (now - body.overSince >= OVER_TIME) {
      endGame();
      return;
    }
  }
});

function endGame() {
  state.gameOver = true;
  state.canDrop = false;
  Runner.stop(runner);
  clearTimeout(nextFruitTimer);
  updateScreen();

  document.querySelector("#final-score").textContent = state.score;
  document.querySelector("#final-level").textContent = state.level;
  gameOverModal.classList.add("open");
}

function resetGame() {
  Composite.remove(engine.world, getFruits());

  state.score = 0;
  state.level = 1;
  state.coins = 0;
  state.currentFruit = randomFruit();
  state.nextFruit = randomFruit();
  state.canDrop = true;
  state.gameOver = false;

  gameOverModal.classList.remove("open");
  placeClaw();
  showHoldingFruit();
  showNextFruit();
  updateScreen();
  Runner.run(runner, engine);
}

document.querySelector("#restart-btn").addEventListener("click", resetGame);


// ===================================================
// 과일 그림
// ===================================================

// 과일마다 그림을 담아 두는 캔버스.
// 상자 안의 과일(Matter.js)과 화면의 과일 그림이 모두 이 캔버스를 쓴다.
const fruitCanvases = FRUITS.map((fruit, index) => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = fruit.imgSize;
  render.textures[getImagePath(index)] = canvas; // Matter.js가 파일 대신 이 캔버스를 그리게 함
  return canvas;
});

// 원본 과일 이미지
const fruitImages = FRUITS.map((fruit, index) => {
  const image = new Image();
  image.onload = () => redrawFruit(index);
  image.src = getImagePath(index);
  return image;
});

// 화면의 캔버스(el)에 과일 그림을 선명하게 그리기
function paintFruit(el, index) {
  const size = Math.round(el.clientWidth * (window.devicePixelRatio || 1));
  el.width = el.height = size;
  const ctx = el.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(fruitCanvases[index], 0, 0, size, size);
}

const stageEls = [...document.querySelectorAll(".stage")];

// 이미지를 불러오면 그 과일이 보이는 곳을 모두 그리기
function redrawFruit(index) {
  fruitCanvases[index].getContext("2d").drawImage(fruitImages[index], 0, 0);
  paintFruit(stageEls[index], index);
  if (state.currentFruit === index) paintFruit(holdingEl, index);
  if (state.nextFruit === index) paintFruit(nextEl, index);
}


// ===================================================
// 게임 시작
// ===================================================
placeClaw();
showHoldingFruit();
showNextFruit();
updateScreen();
