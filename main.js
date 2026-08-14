const KEY = "lunch-wheel-menu-v1";
const defaults = ["麻辣烫", "牛肉面", "盖浇饭", "沙县小吃", "汉堡", "日式料理"];
let items = readItems();
let spinning = false;
let rotation = 0;
let selectedIndex = -1;

const wheel = document.querySelector("#wheel");
const ctx = wheel.getContext("2d");
const input = document.querySelector("#foodInput");
const list = document.querySelector("#menuList");
const spin = document.querySelector("#spinButton");
const result = document.querySelector("#result");
const hint = document.querySelector("#wheelHint");

function readItems() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(saved) && saved.every((item) => item && typeof item.name === "string")) return saved;
  } catch (_) {}
  return defaults.map((name, index) => ({ id: Date.now() + index, name }));
}

function saveItems() { localStorage.setItem(KEY, JSON.stringify(items)); }
function escapeHtml(value) { const div = document.createElement("div"); div.textContent = value; return div.innerHTML; }
function normalizeAngle(angle) { return ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); }

// The pointer is at -PI/2. This inverse matches drawWheel's exact sector geometry.
function getSelectedIndex(finalRotation) {
  if (!items.length) return -1;
  const slice = (Math.PI * 2) / items.length;
  const pointerAngle = normalizeAngle(-finalRotation);
  return Math.floor(pointerAngle / slice) % items.length;
}

function drawArcLabel(name, centerAngle, radius, baseSize, isSelected) {
  const size = Math.max(12, Math.min(baseSize, 210 / Math.max(name.length, 5)));
  const textRadius = radius * 0.58;
  const readableAngle = normalizeAngle(centerAngle);
  const reversed = readableAngle > Math.PI / 2 && readableAngle < Math.PI * 1.5;
  const split = Math.ceil(name.length / 2);
  const firstLine = name.length > 7 ? name.slice(0, split) : name;
  const secondLine = name.length > 7 ? name.slice(split) : "";
  ctx.save();
  ctx.translate(wheel.width / 2, wheel.height / 2);
  ctx.rotate(centerAngle);
  if (reversed) ctx.rotate(Math.PI);
  ctx.fillStyle = isSelected ? "#17202a" : "#17202acc";
  ctx.font = `700 ${size}px Microsoft YaHei`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (!secondLine && ctx.measureText(firstLine).width <= radius * 0.72) ctx.fillText(firstLine, textRadius, 0);
  else { ctx.fillText(firstLine, textRadius, -size * 0.58); ctx.fillText(secondLine || firstLine, textRadius, size * 0.58); }
  ctx.restore();
}

function drawWheel() {
  const size = wheel.width;
  ctx.clearRect(0, 0, size, size);
  if (!items.length) return;
  const slice = (Math.PI * 2) / items.length;
  const colors = ["#eac86a", "#de946c", "#74b1a2", "#86a9cf", "#cb90ae", "#acc06f"];
  items.forEach((item, index) => {
    const start = rotation + index * slice - Math.PI / 2;
    ctx.beginPath(); ctx.moveTo(size / 2, size / 2); ctx.arc(size / 2, size / 2, size / 2 - 8, start, start + slice); ctx.closePath();
    ctx.fillStyle = colors[index % colors.length]; ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.stroke();
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(start + slice / 2);
    ctx.textAlign = "right";
    ctx.fillStyle = index === selectedIndex && !spinning ? "#17202a" : "#17202acc";
    ctx.font = `700 ${Math.max(13, Math.min(19, 260 / items.length))}px Microsoft YaHei`;
    ctx.fillText(item.name, size / 2 - 25, 6);
    ctx.restore();
  });
}

function render() {
  document.querySelector("#menuCount").textContent = `${items.length} 项`;
  document.querySelector("#clearButton").disabled = !items.length;
  list.innerHTML = items.length ? items.map((item) => `<div class="menu-item"><span>${escapeHtml(item.name)}</span><button class="delete-button" data-id="${item.id}" aria-label="删除 ${escapeHtml(item.name)}">×</button></div>`).join("") : "<div class=empty-state>菜单还是空的<br>添加一个想吃的选项吧</div>";
  list.querySelectorAll(".delete-button").forEach((button) => button.onclick = () => { if (!spinning) { items = items.filter((item) => String(item.id) !== button.dataset.id); selectedIndex = -1; saveItems(); render(); } });
  drawWheel();
}

document.querySelector("#menuForm").onsubmit = (event) => {
  event.preventDefault(); const name = input.value.trim(); const message = document.querySelector("#formMessage"); message.textContent = "";
  if (!name) { message.textContent = "请输入一个菜单名称"; input.focus(); return; }
  if (items.some((item) => item.name === name)) { message.textContent = "这个选项已经在菜单里了"; return; }
  items.push({ id: Date.now(), name }); saveItems(); input.value = ""; selectedIndex = -1; render(); input.focus();
};

document.querySelector("#clearButton").onclick = () => { if (!spinning && items.length && confirm("确定清空全部菜单吗？")) { items = []; selectedIndex = -1; saveItems(); result.textContent = ""; render(); } };

spin.onclick = () => {
  if (spinning) return;
  if (items.length < 2) { hint.textContent = "至少添加 2 个选项，转盘才有选择。"; return; }
  spinning = true; spin.disabled = true; selectedIndex = -1; result.textContent = ""; hint.textContent = "正在为你随机抽取...";
  const slice = (Math.PI * 2) / items.length;
  const targetIndex = Math.floor(Math.random() * items.length);
  const target = -(targetIndex * slice + slice / 2);
  const start = rotation;
  let delta = (target - start) % (Math.PI * 2); if (delta < 0) delta += Math.PI * 2;
  const total = delta + Math.PI * 2 * 6; const startedAt = performance.now();
  function animate(now) {
    const progress = Math.min((now - startedAt) / 4300, 1); const eased = 1 - Math.pow(1 - progress, 4);
    rotation = start + total * eased; drawWheel();
    if (progress < 1) { requestAnimationFrame(animate); return; }
    rotation = normalizeAngle(rotation);
    // Use the actual final angle as the single source of truth for the result.
    selectedIndex = getSelectedIndex(rotation);
    spinning = false; spin.disabled = false;
    result.textContent = `午餐安排：${items[selectedIndex].name}`; result.classList.remove("pop"); void result.offsetWidth; result.classList.add("pop");
    hint.textContent = "午餐已确定。"; drawWheel();
  }
  requestAnimationFrame(animate);
};

document.querySelector("#todayLabel").textContent = new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric" }).format(new Date());
render();
