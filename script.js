// ===================================================
// 1단계: Matter.js 연결 확인
// ===================================================
console.log("script.js 연결 성공!");
console.log("Matter.js 버전:", Matter.version);

// Matter.js에서 자주 쓰는 도구들을 짧은 이름으로 꺼내 두기
const { Engine, Render, Runner, Bodies, Body, Composite, Events, Query } = Matter;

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
// face : 사진이 들어갈 얼굴 자리 [중심 x, 중심 y, 반지름] (원본 이미지의 px)
// hands: 왼손과 오른손의 중심 [x, y] (원본 이미지의 px)
const FRUITS = [
  { name: "체리",     radius: 15, score: 2,   imgSize: 361, bodyY: 0.630, bodyR: 0.407,
    face: [181, 229, 110], hands: [[65.5, 283], [298, 281]] },
  { name: "딸기",     radius: 22, score: 4,   imgSize: 359, bodyY: 0.535, bodyR: 0.440,
    face: [184, 216, 107], hands: [[74, 267.5], [292, 268.5]] },
  { name: "포도",     radius: 30, score: 8,   imgSize: 388, bodyY: 0.560, bodyR: 0.430,
    face: [195, 231, 112], hands: [[77, 286.5], [310.5, 287]] },
  { name: "귤",       radius: 38, score: 16,  imgSize: 358, bodyY: 0.585, bodyR: 0.433,
    face: [179, 218, 109], hands: [[63.5, 272.5], [294, 271.5]] },
  { name: "사과",     radius: 47, score: 32,  imgSize: 379, bodyY: 0.586, bodyR: 0.423,
    face: [187, 232, 116], hands: [[62.5, 288.5], [309.5, 289]] },
  { name: "복숭아",   radius: 57, score: 64,  imgSize: 372, bodyY: 0.578, bodyR: 0.427,
    face: [187, 227, 116], hands: [[72.5, 285.5], [304, 284.5]] },
  { name: "파인애플", radius: 68, score: 128, imgSize: 429, bodyY: 0.628, bodyR: 0.361,
    face: [216, 276, 115], hands: [[96.5, 335], [330.5, 333.5]] },
  { name: "수박",     radius: 80, score: 256, imgSize: 430, bodyY: 0.572, bodyR: 0.430,
    face: [215, 264, 117], hands: [[81.5, 327], [343, 326.5]] },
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

// 상점 아이템
const ITEMS = {
  randomBox: { icon: "🎁", name: "랜덤박스", price: 20,  desc: "집게에 든 과일을 무작위로 다시 뽑아요" },
  nmixx:     { icon: "🌀", name: "엔믹스",   price: 100, desc: "상자를 흔들어 과일을 섞어요" },
  hammer:    { icon: "🔨", name: "망치",     price: 30,  desc: "클릭한 과일 하나를 없애요" },
  thanos:    { icon: "✨", name: "타노스",   price: 200, desc: "낮은 단계부터 과일 절반을 없애요" },
};
const ITEM_KEYS = Object.keys(ITEMS);

// 엔믹스(상자 흔들기) 설정
const SHAKE_ANGLE = 90;    // 최대 기울기 (도)
const SHAKE_PERIOD = 2000; // 좌우로 한 번 왕복하는 시간 (ms)
const SHAKE_TIME = 4000;   // 전체 흔드는 시간 (ms)

// 게임의 현재 상태
const state = {
  score: 0,
  level: 1,
  coins: 0,
  currentFruit: randomFruit(), // 집게에 든 과일 (FRUITS 번호, 0부터 시작)
  nextFruit: randomFruit(),    // 다음에 나올 과일
  canDrop: true,               // 떨어뜨릴 수 있는지
  gameOver: false,
  paused: false,               // 상점이 열려 멈춘 상태인지
  shaking: false,              // 상자가 흔들리는 중인지
  hammerMode: false,           // 망치로 없앨 과일을 고르는 중인지
  safeUntil: 0,                // 이 시각까지는 게임 오버 검사를 쉼
  inventory: { randomBox: 0, nmixx: 0, hammer: 0, thanos: 0 },
};


// ===================================================
// 2단계: 상자 안에 물리 세계 만들기
// ===================================================

// 과일이 들어갈 상자 (HTML의 .box-body)
const box = document.querySelector(".box");
const boxBody = document.querySelector(".box-body");

// 상자의 원래 크기 (화면 크기와 상관없이 항상 같음)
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
  return !state.gameOver && !state.paused && !state.shaking;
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

// 집게, 과일, 상자를 원래 크기로 만든 뒤 한 덩어리로 줄여서 보여 준다.
// 비율 하나를 똑같이 쓰기 때문에 어떤 화면에서도 서로의 크기 비율이 그대로다.
const machine = document.querySelector(".machine");
const phoneScreen = window.matchMedia("(max-width: 760px)"); // style.css의 휴대폰 화면 기준과 같은 값
let viewScale = 1; // 지금 화면에 보이는 비율 (1 = 원래 크기)

function fitMachine() {
  viewScale = phoneScreen.matches
    ? Math.min(1, playArea.clientWidth / machine.offsetWidth, playArea.clientHeight / machine.offsetHeight)
    : Math.min(1, playArea.clientWidth / box.offsetWidth, (window.innerHeight * 0.6) / boxBody.offsetHeight); // 노트북: 상자 높이가 화면의 60%를 넘지 않게
  machine.style.setProperty("--fit", viewScale);
}
// 창 크기가 바뀌거나 주소창이 나타나고 사라지면 다시 맞추기
new ResizeObserver(fitMachine).observe(playArea);
window.addEventListener("resize", fitMachine);

// 화면 기준 위치 → 상자 기준 위치로 바꾸기 (줄어든 만큼 다시 늘려서 계산)
function toBoxPoint(clientX, clientY) {
  const rect = boxBody.getBoundingClientRect();
  return {
    x: (clientX - rect.left) / viewScale - boxBody.clientLeft,   // clientLeft = 상자 테두리 두께
    y: (clientY - rect.top) / viewScale - boxBody.clientTop,
  };
}

// 집게를 옮기는 함수
function moveClaw(clientX) {
  if (!isPlayable() || state.hammerMode) return;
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

// 뗄 때: 과일 떨어뜨리기 (망치 모드면 과일 없애기)
playArea.addEventListener("pointerup", (e) => {
  if (!isPressing) return;
  isPressing = false;
  if (state.hammerMode) {
    hitWithHammer(e.clientX, e.clientY);
  } else {
    dropFruit();
  }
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
    // 커진 과일이 바닥이나 뚜껑에 박히지 않게 상자 안쪽에 만든다
    const r = getRadius(index + 1);
    const safeY = Math.min(HEIGHT - r, state.shaking ? Math.max(r, y) : y);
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
  shopCoins.textContent = state.coins;

  for (const key of ITEM_KEYS) {
    const count = state.inventory[key];
    const ui = itemUI[key];
    ui.count.textContent = `×${count}`;
    ui.owned.textContent = `보유 ${count}`;
    ui.useBtn.disabled = count === 0;
    ui.row.classList.toggle("empty", count === 0);
    ui.buyBtn.disabled = state.coins < ITEMS[key].price;
  }
  itemUI.hammer.row.classList.toggle("active", state.hammerMode);
  itemUI.hammer.useBtn.textContent = state.hammerMode ? "취소" : "사용";
  playArea.classList.toggle("hammer-mode", state.hammerMode);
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
// 시간은 물리 엔진의 시계로 잰다. 상점을 열어 게임이 멈추면 이 시계도 함께 멈춘다.
Events.on(engine, "afterUpdate", () => {
  if (state.gameOver) return;
  const now = engine.timing.timestamp;
  const isSafe = state.shaking || now < state.safeUntil;

  for (const body of getFruits()) {
    const top = body.position.y - getRadius(body.fruitIndex);
    const isNew = now - body.createdAt < NEW_FRUIT_TIME;

    if (isSafe || isNew || top >= DEAD_LINE) {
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
  state.hammerMode = false;
  Runner.stop(runner);
  clearTimeout(nextFruitTimer);
  updateScreen();
  clearSavedItems(); // 게임이 끝나면 아이템도 사라짐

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
  for (const key of ITEM_KEYS) state.inventory[key] = 0;

  gameOverModal.classList.remove("open");
  placeClaw();
  showHoldingFruit();
  showNextFruit();
  updateScreen();
  Runner.run(runner, engine);
}

document.querySelector("#restart-btn").addEventListener("click", resetGame);


// ===================================================
// 10단계: 상점 (여는 동안 게임은 멈춤)
// ===================================================
const shopModal = document.querySelector("#shop-modal");
const shopCoins = document.querySelector("#shop-coins");
const shopList = document.querySelector("#shop-list");
const inventoryList = document.querySelector("#inventory-list");

// 아이템마다 '보유 목록'과 '상점 목록'의 줄을 한 번만 만들어 둔다.
// (점수가 오를 때마다 새로 만들면, 누르는 도중에 버튼이 바뀌어 클릭이 사라질 수 있음)
const itemUI = {};
for (const key of ITEM_KEYS) {
  const item = ITEMS[key];

  const ownedRow = document.createElement("li");
  ownedRow.innerHTML = `
    <span><span class="item-icon">${item.icon}</span>${item.name} <span class="item-count"></span></span>
    <button class="btn btn-small" type="button" aria-label="${item.name} 사용">사용</button>`;
  inventoryList.append(ownedRow);

  const shopRow = document.createElement("li");
  shopRow.innerHTML = `
    <div>
      <p class="shop-name">${item.name} <span class="item-count"></span></p>
      <p class="shop-desc">${item.desc}</p>
    </div>
    <button class="btn btn-small" type="button" aria-label="${item.name} 구매">🪙 ${item.price}</button>`;
  shopList.append(shopRow);

  itemUI[key] = {
    row: ownedRow,
    count: ownedRow.querySelector(".item-count"),
    useBtn: ownedRow.querySelector("button"),
    owned: shopRow.querySelector(".item-count"),
    buyBtn: shopRow.querySelector("button"),
  };
  itemUI[key].useBtn.addEventListener("click", () => useItem(key));
  itemUI[key].buyBtn.addEventListener("click", () => buyItem(key));
}

// 창을 열 때 게임을 멈추고, 닫을 때 다시 움직이기 (상점과 커스텀 창이 함께 씀)
function openModal(modal) {
  state.paused = true;
  Runner.stop(runner);
  modal.classList.add("open");
}

function closeModal(modal) {
  modal.classList.remove("open");
  state.paused = false;
  Runner.run(runner, engine);
}

function openShop() {
  if (isPlayable()) openModal(shopModal);
}

function closeShop() {
  closeModal(shopModal);
}

function buyItem(key) {
  if (state.coins < ITEMS[key].price) return;
  state.coins -= ITEMS[key].price;
  state.inventory[key] += 1;
  updateScreen();
  saveItems();
}

document.querySelector(".btn-shop").addEventListener("click", openShop);
document.querySelector("#shop-close").addEventListener("click", closeShop);


// ===================================================
// 11단계: 아이템 사용
// ===================================================
function useItem(key) {
  if (!isPlayable() || state.inventory[key] === 0) return;

  // 망치는 과일을 실제로 없앴을 때 개수가 줄어든다 (다시 누르면 취소)
  if (key === "hammer") {
    state.hammerMode = !state.hammerMode;
    if (state.hammerMode) showToast("없앨 과일을 클릭하세요!");
    updateScreen();
    return;
  }

  // 효과가 실제로 적용됐을 때만 개수를 줄인다
  const effects = { randomBox: changeHoldingFruit, nmixx: shakeBox, thanos: removeHalf };
  if (effects[key]()) {
    state.inventory[key] -= 1;
    updateScreen();
    saveItems();
  }
}

// 랜덤박스: 집게에 든 과일을 다시 뽑기
// 집게에 나올 수 있는 과일이 모두 같은 확률이라, 지금과 같은 과일이 또 나올 수도 있다
function changeHoldingFruit() {
  if (!state.canDrop) return false; // 집게가 비어 있음
  state.currentFruit = randomFruit();
  placeClaw();
  showHoldingFruit();
  showToast(`랜덤박스 결과: ${FRUITS[state.currentFruit].name}!`);
  return true;
}

// 망치: 클릭한 과일 하나 없애기 (점수 없음)
function hitWithHammer(clientX, clientY) {
  if (!isPlayable()) return;
  const [target] = Query.point(getFruits(), toBoxPoint(clientX, clientY));
  if (!target) return; // 빈 곳을 클릭하면 망치 모드 유지
  Composite.remove(engine.world, target);
  state.inventory.hammer -= 1;
  state.hammerMode = false;
  updateScreen();
  saveItems();
}

// 타노스: 낮은 단계 과일부터 전체의 절반 없애기
function removeHalf() {
  const fruits = getFruits().sort((a, b) => a.fruitIndex - b.fruitIndex);
  if (fruits.length < 2) {
    showToast("과일이 2개 이상 있어야 해요");
    return false;
  }
  Composite.remove(engine.world, fruits.slice(0, Math.floor(fruits.length / 2)));
  return true;
}

// 상자를 기울이기: 보이는 상자는 CSS로 돌리고, 물리는 중력 방향을 돌린다
function setTilt(deg) {
  const rad = (deg * Math.PI) / 180;
  engine.gravity.x = Math.sin(rad);
  engine.gravity.y = Math.cos(rad);

  if (deg === 0) {
    box.style.transform = "";
    return;
  }
  // 기울어진 상자가 화면보다 넓으면(휴대폰) 화면에 맞게 잠깐 줄인다
  const tiltedWidth =
    (box.offsetWidth + 20) * Math.abs(Math.cos(rad)) + box.offsetHeight * Math.abs(Math.sin(rad));
  const fit = Math.min(1, document.documentElement.clientWidth / (tiltedWidth * viewScale));
  box.style.transform = `rotate(${deg}deg) scale(${fit})`;
}

// 상자 위쪽을 막는 뚜껑 (엔믹스를 쓰는 동안에만 넣는다)
const lid = Bodies.rectangle(WIDTH / 2, -WALL / 2, WIDTH + WALL * 2, WALL, wallStyle);

// 과일을 상자 안쪽으로 옮기기
function putInside(body) {
  const r = getRadius(body.fruitIndex);
  Body.setPosition(body, {
    x: clampX(body.position.x, body.fruitIndex),
    y: Math.max(r, Math.min(HEIGHT - r, body.position.y)),
  });
}

function closeLid() {
  // 위로 삐져나온 과일은 먼저 상자 안으로 넣는다 (뚜껑 밖에 갇히지 않게)
  for (const body of getFruits()) {
    if (body.position.y < getRadius(body.fruitIndex)) putInside(body);
  }
  Composite.add(engine.world, lid);
  box.classList.add("closed");
}

function openLid() {
  Composite.remove(engine.world, lid);
  box.classList.remove("closed");
}

// 흔드는 동안 큰 과일에 눌려 벽을 뚫고 나간 과일이 있으면 바로 되돌리기
Events.on(engine, "afterUpdate", () => {
  if (!state.shaking) return;
  for (const body of getFruits()) {
    const { x, y } = body.position;
    if (x < 0 || x > WIDTH || y < 0 || y > HEIGHT) putInside(body);
  }
});

// 엔믹스: 뚜껑을 닫고 상자를 좌우로 크게 기울여 섞기
// (state.shaking이 true인 동안에는 게임 오버 검사도 쉰다)
function shakeBox() {
  state.shaking = true;
  state.hammerMode = false;
  closeLid();
  const start = engine.timing.timestamp;

  function step() {
    const t = engine.timing.timestamp - start;
    if (t >= SHAKE_TIME) {
      setTilt(0);
      openLid();
      state.shaking = false;
      state.safeUntil = engine.timing.timestamp + 1000; // 1초 동안 게임 오버 검사 더 쉬기
      return;
    }
    // sin으로 좌우 왕복하면서 점점 약해지게
    setTilt(SHAKE_ANGLE * Math.sin((2 * Math.PI * t) / SHAKE_PERIOD) * (1 - t / SHAKE_TIME));
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
  return true;
}

// ----- 새로고침해도 아이템이 유지되게 브라우저에 저장하기 -----
const ITEM_STORAGE_KEY = "nyang-watermelon-items";

function saveItems() {
  try {
    localStorage.setItem(ITEM_STORAGE_KEY, JSON.stringify(state.inventory));
  } catch {
    showToast("저장 공간이 없어 새로고침하면 사라져요");
  }
}

function loadItems() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(ITEM_STORAGE_KEY));
  } catch {
    // 저장된 내용을 읽을 수 없으면 아이템 없이 시작
  }
  for (const key of ITEM_KEYS) {
    const count = saved?.[key];
    if (Number.isInteger(count) && count > 0) state.inventory[key] = count;
  }
}

function clearSavedItems() {
  try {
    localStorage.removeItem(ITEM_STORAGE_KEY);
  } catch {
    // 저장 공간을 쓸 수 없는 브라우저면 지울 것도 없음
  }
}


// ===================================================
// 12단계: 과일 커스텀 (사진, 손 색상)
// ===================================================
const HAND_COLORS = ["#ffffff", "#ffd9b8", "#c68642", "#8d8d8d", "#3b3b3b", "#f7a8b8", "#ffe066", "#8ecae6"];
const DEFAULT_HAND = "#ffffff";   // 원본 이미지의 손 색
const HAND_RADIUS = 28;           // 손 동그라미의 반지름 (원본 이미지의 px)
const LINE_WIDTH = 8;             // 테두리 두께
const LINE_COLOR = "#33201a";     // 과일 그림의 테두리 색
const PHOTO_MAX = 600;            // 올린 사진은 이 크기(px)로 줄여서 보관
const STORAGE_KEY = "nyang-watermelon-custom";

// 사용자가 꾸민 내용 (과일마다 한 칸씩)
// handColors: 손 색상, photos: null(고양이 그대로) 또는 { image, src, zoom, x, y }
const custom = {
  handColors: FRUITS.map(() => DEFAULT_HAND),
  photos: FRUITS.map(() => null),
};
let selectedFruit = 0; // 커스텀 창에서 고른 과일

// 과일마다 완성된 그림을 담아 두는 캔버스.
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

// 세 겹을 쌓아 과일 그림 한 장 만들기: 원본 과일 → 사진 → 손
function composeFruit(index) {
  const { face: [faceX, faceY, faceR], hands } = FRUITS[index];
  const canvas = fruitCanvases[index];
  const ctx = canvas.getContext("2d");
  const photo = custom.photos[index];
  const handColor = custom.handColors[index];

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(fruitImages[index], 0, 0);
  if (!photo && handColor === DEFAULT_HAND) return; // 꾸민 것이 없으면 원본 그대로

  ctx.lineWidth = LINE_WIDTH;
  ctx.strokeStyle = LINE_COLOR;

  if (photo) {
    const { width, height } = getPhotoSize(photo, index);
    ctx.save();
    ctx.beginPath();
    ctx.arc(faceX, faceY, faceR, 0, Math.PI * 2);
    ctx.clip(); // 동그라미 안쪽에만 그려지게
    ctx.drawImage(
      photo.image,
      faceX + photo.x * faceR - width / 2,
      faceY + photo.y * faceR - height / 2,
      width, height
    );
    ctx.restore();
    ctx.beginPath();
    ctx.arc(faceX, faceY, faceR, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = handColor;
  for (const [x, y] of hands) {
    ctx.beginPath();
    ctx.arc(x, y, HAND_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

// 얼굴 동그라미를 빈틈없이 채우는 사진 크기 (zoom이 1이면 딱 맞는 크기)
function getPhotoSize(photo, index) {
  const faceR = FRUITS[index].face[2];
  const { width, height } = photo.image;
  const scale = ((faceR * 2) / Math.min(width, height)) * photo.zoom;
  return { width: width * scale, height: height * scale };
}

// 사진을 옮겨도 동그라미에 빈 곳이 생기지 않게 제한 (x, y는 얼굴 반지름 = 1)
function clampPhoto(photo, index) {
  const faceR = FRUITS[index].face[2];
  const { width, height } = getPhotoSize(photo, index);
  const maxX = width / 2 / faceR - 1;
  const maxY = height / 2 / faceR - 1;
  photo.x = Math.max(-maxX, Math.min(maxX, photo.x));
  photo.y = Math.max(-maxY, Math.min(maxY, photo.y));
}

// 화면의 캔버스(el)에 과일 그림을 선명하게 그리기
function paintFruit(el, index) {
  const size = Math.round(el.clientWidth * (window.devicePixelRatio || 1));
  if (size === 0) return; // 닫힌 창 안에 있어서 안 보이는 캔버스
  el.width = el.height = size;
  const ctx = el.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(fruitCanvases[index], 0, 0, size, size);
}

const stageEls = [...document.querySelectorAll(".stage")];

// 과일 하나를 다시 만들고, 그 과일이 보이는 곳을 모두 새로 그리기
function redrawFruit(index) {
  if (!fruitImages[index].naturalWidth) return; // 아직 이미지를 못 불러옴
  composeFruit(index);
  paintFruit(stageEls[index], index);
  paintFruit(fruitButtons[index].firstElementChild, index);
  if (state.currentFruit === index) paintFruit(holdingEl, index);
  if (state.nextFruit === index) paintFruit(nextEl, index);
  if (selectedFruit === index) paintFruit(previewEl, index);
}

function redrawAllFruits() {
  FRUITS.forEach((_, index) => redrawFruit(index));
}

// ----- 커스텀 창 -----
const customModal = document.querySelector("#custom-modal");
const fruitList = document.querySelector("#custom-fruits");
const previewEl = document.querySelector("#custom-preview");
const photoInput = document.querySelector("#photo-input");
const photoHint = document.querySelector("#photo-hint");
const photoRemoveBtn = document.querySelector("#photo-remove");
const photoAllBtn = document.querySelector("#photo-all");
const zoomInput = document.querySelector("#photo-zoom");
const handPalette = document.querySelector("#hand-palette");
const handPicker = document.querySelector("#hand-picker");

const fruitButtons = FRUITS.map((fruit, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-label", fruit.name);
  button.append(document.createElement("canvas"));
  button.addEventListener("click", () => {
    selectedFruit = index;
    updateCustomModal();
  });
  fruitList.append(button);
  return button;
});

const handButtons = HAND_COLORS.map((color) => {
  const button = document.createElement("button");
  button.type = "button";
  button.style.background = color;
  button.setAttribute("aria-label", `손 색상 ${color}`);
  button.addEventListener("click", () => setHandColor(color));
  handPalette.insertBefore(button, handPicker.parentElement);
  return button;
});

// 고른 과일과 색에 맞춰 창의 버튼 상태 바꾸기
function updateCustomModal() {
  const photo = custom.photos[selectedFruit];
  const handColor = custom.handColors[selectedFruit];
  fruitButtons.forEach((b, i) => b.setAttribute("aria-pressed", i === selectedFruit));
  handButtons.forEach((b, i) => b.setAttribute("aria-pressed", HAND_COLORS[i] === handColor));
  handPicker.value = handColor;
  handPicker.parentElement.classList.toggle("selected", !HAND_COLORS.includes(handColor));
  photoRemoveBtn.disabled = !photo;
  zoomInput.disabled = !photo;
  zoomInput.value = photo ? photo.zoom : 1;
  photoHint.textContent = photo
    ? "사진을 끌어서 얼굴 위치를 맞추세요"
    : `${FRUITS[selectedFruit].name}에 넣을 사진을 올려 보세요`;
  previewEl.classList.toggle("movable", Boolean(photo));
  previewEl.setAttribute("aria-label", `${FRUITS[selectedFruit].name} 미리보기`);
  paintFruit(previewEl, selectedFruit);
}

// 고른 과일의 손 색상만 바꾸기
function setHandColor(color) {
  custom.handColors[selectedFruit] = color;
  redrawFruit(selectedFruit);
  updateCustomModal();
  saveCustom();
}

// 사진 올리기: 파일은 인터넷으로 보내지 않고 이 브라우저 안에서만 쓴다
async function uploadPhoto(file) {
  const index = selectedFruit;
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    showToast("열 수 없는 사진이에요");
    return;
  }
  const scale = Math.min(1, PHOTO_MAX / Math.max(bitmap.width, bitmap.height));
  const image = document.createElement("canvas");
  image.width = Math.max(1, Math.round(bitmap.width * scale));
  image.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = image.getContext("2d");
  ctx.fillStyle = "#ffffff"; // 투명한 사진은 흰 배경으로
  ctx.fillRect(0, 0, image.width, image.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, image.width, image.height);
  bitmap.close();

  custom.photos[index] = { image, src: image.toDataURL("image/jpeg", 0.85), zoom: 1, x: 0, y: 0 };
  redrawFruit(index);
  updateCustomModal();
  saveCustom();
}

document.querySelector("#photo-upload").addEventListener("click", () => photoInput.click());
photoInput.addEventListener("change", () => {
  if (photoInput.files[0]) uploadPhoto(photoInput.files[0]);
  photoInput.value = ""; // 같은 사진을 다시 골라도 작동하게
});

photoRemoveBtn.addEventListener("click", () => {
  custom.photos[selectedFruit] = null;
  redrawFruit(selectedFruit);
  updateCustomModal();
  saveCustom();
});

// 고른 과일의 손 색상과 사진(크기, 위치 포함)을 모든 과일에 넣기
// 고른 과일에 사진이 없으면 손 색상만 넣고, 다른 과일의 사진은 그대로 둔다
photoAllBtn.addEventListener("click", () => {
  const photo = custom.photos[selectedFruit];
  const hasOther = custom.photos.some((p) => photo && p && p.src !== photo.src);
  if (hasOther && !confirm("다른 과일에 넣은 사진이 이 사진으로 바뀌어요. 계속할까요?")) return;
  if (photo) custom.photos = FRUITS.map(() => ({ ...photo }));
  custom.handColors.fill(custom.handColors[selectedFruit]);
  redrawAllFruits();
  saveCustom();
  showToast(photo ? "사진과 손 색상을 모두 적용했어요!" : "손 색상을 모두 적용했어요!");
});

// 사진 크기 조절
zoomInput.addEventListener("input", () => {
  const photo = custom.photos[selectedFruit];
  photo.zoom = Number(zoomInput.value);
  clampPhoto(photo, selectedFruit);
  redrawFruit(selectedFruit);
});
zoomInput.addEventListener("change", saveCustom);

// 미리보기에서 사진을 끌어 위치 맞추기
let dragFrom = null;
previewEl.addEventListener("pointerdown", (e) => {
  if (!custom.photos[selectedFruit]) return;
  dragFrom = { x: e.clientX, y: e.clientY };
  previewEl.setPointerCapture(e.pointerId);
});
previewEl.addEventListener("pointermove", (e) => {
  if (!dragFrom) return;
  const photo = custom.photos[selectedFruit];
  const { imgSize, face } = FRUITS[selectedFruit];
  const unit = imgSize / previewEl.clientWidth / face[2]; // 화면 1px = 얼굴 반지름의 몇 배인지
  photo.x += (e.clientX - dragFrom.x) * unit;
  photo.y += (e.clientY - dragFrom.y) * unit;
  dragFrom = { x: e.clientX, y: e.clientY };
  clampPhoto(photo, selectedFruit);
  redrawFruit(selectedFruit);
});
function endDrag() {
  if (!dragFrom) return;
  dragFrom = null;
  saveCustom();
}
previewEl.addEventListener("pointerup", endDrag);
previewEl.addEventListener("pointercancel", endDrag);

// 직접 색 고르기
handPicker.addEventListener("input", () => setHandColor(handPicker.value));

// 모두 처음으로
document.querySelector("#custom-reset").addEventListener("click", () => {
  if (!confirm("모든 사진과 손 색상을 처음으로 되돌릴까요?")) return;
  custom.photos.fill(null);
  custom.handColors.fill(DEFAULT_HAND);
  redrawAllFruits();
  updateCustomModal();
  saveCustom();
});

document.querySelector(".btn-custom").addEventListener("click", () => {
  if (!isPlayable()) return;
  openModal(customModal);
  fruitButtons.forEach((b, i) => paintFruit(b.firstElementChild, i));
  updateCustomModal();
});
document.querySelector("#custom-close").addEventListener("click", () => closeModal(customModal));

// ----- 새로고침해도 유지되게 브라우저에 저장하기 -----
function saveCustom() {
  const photos = custom.photos.map((p) => p && { src: p.src, zoom: p.zoom, x: p.x, y: p.y });
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ handColors: custom.handColors, photos }));
  } catch {
    showToast("저장 공간이 없어 새로고침하면 사라져요");
  }
}

function loadCustom() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch {
    // 저장된 내용을 읽을 수 없으면 기본 고양이로 시작
  }
  if (!saved) return;
  FRUITS.forEach((_, index) => {
    // handColor는 손 색이 하나로 통일되어 있던 예전 저장 방식
    const color = saved.handColors?.[index] ?? saved.handColor;
    if (/^#[0-9a-f]{6}$/i.test(color)) custom.handColors[index] = color;

    const photo = saved.photos?.[index];
    if (!photo) return;
    const image = new Image();
    image.onload = () => {
      custom.photos[index] = { ...photo, image };
      redrawFruit(index);
    };
    image.src = photo.src;
  });
}


// ===================================================
// 게임 시작
// ===================================================
loadCustom();
loadItems();
fitMachine();
placeClaw();
showHoldingFruit();
showNextFruit();
updateScreen();
