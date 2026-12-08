// ================= 全局状态 =================
let members = []; // { id, name, attend, tickets: [ { regular: [], special: num } ] }
let editingMemberId = null;
let isDrawing = false;

// 六级奖项默认配置
const prizeTiers = [
  { level: 1, name: "一等奖（全中正码）", defaultGift: "特等大奖 / 500元" },
  { level: 2, name: "二等奖（中N-1正码+特码）", defaultGift: "一等好礼 / 200元" },
  { level: 3, name: "三等奖（中N-1正码）", defaultGift: "二等好礼 / 100元" },
  { level: 4, name: "四等奖（中N-2正码+特码）", defaultGift: "三等好礼 / 50元" },
  { level: 5, name: "五等奖（中N-2正码）", defaultGift: "幸运礼物 / 20元" },
  { level: 6, name: "六等奖（中N-3正码+特码）", defaultGift: "参与纪念奖" }
];

// 香港六合彩经典红蓝绿波分段（支持动态扩展至49）
const RED_NUMS = new Set([1, 2, 7, 8, 12, 13, 18, 19, 23, 24, 29, 30, 34, 35, 40, 45, 46]);
const BLUE_NUMS = new Set([3, 4, 9, 10, 14, 15, 20, 25, 26, 31, 36, 37, 41, 42, 47, 48]);
function getBallColorClass(num) {
  if (RED_NUMS.has(num)) return "ball-red";
  if (BLUE_NUMS.has(num)) return "ball-blue";
  return "ball-green";
}

// ================= 初始化与规则计算 =================
function getCurrentRule() {
  const mode = document.getElementById("poolMode").value;
  const totalTix = members.reduce((sum, m) => sum + m.attend, 0);

  if (mode === "standard") {
    return { maxNum: 49, pickCount: 6, label: "标准六合彩: 1~49 选 6+1" };
  }
  if (mode === "mini") {
    return { maxNum: 15, pickCount: 4, label: "迷你六合彩: 1~15 选 4+1" };
  }

  // 智能适配模式：根据总注数调整池子大小，保证大概率开出中奖者
  if (totalTix <= 30) {
    return { maxNum: 12, pickCount: 3, label: `智能池(${totalTix}注): 1~12 选 3+1` };
  } else if (totalTix <= 120) {
    return { maxNum: 18, pickCount: 4, label: `智能池(${totalTix}注): 1~18 选 4+1` };
  } else if (totalTix <= 400) {
    return { maxNum: 25, pickCount: 5, label: `智能池(${totalTix}注): 1~25 选 5+1` };
  } else {
    return { maxNum: 36, pickCount: 6, label: `智能池(${totalTix}注): 1~36 选 6+1` };
  }
}

function updateRuleDisplay() {
  const rule = getCurrentRule();
  document.getElementById("poolInfo").textContent = rule.label;
  renderEmptySlots(rule.pickCount);
}

function renderEmptySlots(pickCount) {
  const container = document.getElementById("regularSlots");
  container.innerHTML = "";
  for (let i = 0; i < pickCount; i++) {
    const div = document.createElement("div");
    div.className = "ball-slot";
    div.textContent = "?";
    container.appendChild(div);
  }
  const sp = document.getElementById("specialSlot");
  sp.className = "ball-slot special";
  sp.textContent = "特";
}

function initPrizesUI() {
  const grid = document.getElementById("prizesGrid");
  grid.innerHTML = prizeTiers.map(p => `
    <div class="prize-item">
      <label>${p.name}</label>
      <input type="text" id="prize_input_${p.level}" value="${p.defaultGift}" placeholder="输入礼物名称或金额" />
    </div>
  `).join("");
}

// ================= 号码生成与格式化 =================
function generateSingleTicket(maxNum, pickCount) {
  const pool = Array.from({ length: maxNum }, (_, i) => i + 1);
  // 洗牌抽取 pickCount + 1 个不重复号码
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const regular = pool.slice(0, pickCount).sort((a, b) => a - b);
  const special = pool[pickCount];
  return { regular, special };
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function formatTicket(t) {
  return `${t.regular.map(pad2).join(" ")} + ${pad2(t.special)}`;
}

function generateTicketsForMember(member) {
  const rule = getCurrentRule();
  member.tickets = [];
  for (let i = 0; i < member.attend; i++) {
    member.tickets.push(generateSingleTicket(rule.maxNum, rule.pickCount));
  }
}

function generateAllTickets() {
  if (members.length === 0) return alert("请先导入或添加参与人员！");
  updateRuleDisplay();
  members.forEach(m => generateTicketsForMember(m));
  renderTable();
  document.getElementById("stageStatus").textContent = "✅ 全员注单已生成，随时可以开始开奖！";
}

// ================= 人员管理与渲染 =================
function upsertMember(name, attend, customTickets = null) {
  name = String(name).trim();
  attend = Math.max(1, parseInt(attend, 10) || 1);
  if (!name) return;

  const existing = members.find(m => m.name === name);
  if (existing) {
    existing.attend = attend;
    if (customTickets) existing.tickets = customTickets;
    else generateTicketsForMember(existing);
  } else {
    const newM = { id: Date.now() + Math.random(), name, attend, tickets: [] };
    if (customTickets) newM.tickets = customTickets;
    members.push(newM);
  }
}

function renderTable() {
  const tbody = document.querySelector("#memberTable tbody");
  tbody.innerHTML = "";

  members.forEach(m => {
    const tr = document.createElement("tr");
    const previewText = m.tickets.length > 0
      ? m.tickets.slice(0, 2).map(formatTicket).join(" | ") + (m.tickets.length > 2 ? ` ...等${m.tickets.length}注` : "")
      : "<span style='color:#f59e0b'>未配号</span>";

    tr.innerHTML = `
      <td><strong>${m.name}</strong></td>
      <td><input type="number" class="attend-input" min="1" max="500" value="${m.attend}" data-id="${m.id}" /></td>
      <td class="ticket-preview">${previewText}</td>
      <td>
        <button class="btn-secondary edit-tix-btn" data-id="${m.id}" style="padding:4px 8px;font-size:0.78rem;">改号</button>
        <button class="btn-danger del-btn" data-id="${m.id}" style="padding:4px 8px;font-size:0.78rem;">删</button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  // 绑定事件
  document.querySelectorAll(".attend-input").forEach(inp => {
    inp.addEventListener("change", e => {
      const m = members.find(x => String(x.id) === e.target.dataset.id);
      if (m) {
        m.attend = Math.max(1, parseInt(e.target.value, 10) || 1);
        generateTicketsForMember(m);
        updateRuleDisplay();
        renderTable();
      }
    });
  });

  document.querySelectorAll(".edit-tix-btn").forEach(btn => {
    btn.addEventListener("click", e => openTicketModal(e.target.dataset.id));
  });

  document.querySelectorAll(".del-btn").forEach(btn => {
    btn.addEventListener("click", e => {
      members = members.filter(x => String(x.id) !== e.target.dataset.id);
      updateRuleDisplay();
      renderTable();
    });
  });

  const totalTix = members.reduce((s, m) => s + m.attend, 0);
  document.getElementById("totalPeople").textContent = members.length;
  document.getElementById("totalTickets").textContent = totalTix;
}

// ================= Excel 与 TXT 导入导出 =================
document.getElementById("excelInput").addEventListener("change", function (e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (evt) {
    const data = new Uint8Array(evt.target.result);
    const workbook = XLSX.read(data, { type: "array" });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(firstSheet, { header: 1 });

    let count = 0;
    rows.forEach((row, idx) => {
      if (!row || row.length < 2) return;
      const name = String(row[0]).trim();
      const attend = parseInt(row[1], 10);
      // 跳过表头
      if (idx === 0 && isNaN(attend)) return;
      if (name && !isNaN(attend) && attend > 0) {
        upsertMember(name, attend);
        count++;
      }
    });
    updateRuleDisplay();
    generateAllTickets();
    alert(`成功从 Excel 导入 ${count} 名成员并自动生成注单！`);
    e.target.value = "";
  };
  reader.readAsArrayBuffer(file);
});

document.getElementById("txtInput").addEventListener("change", function (e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (evt) {
    const lines = evt.target.result.split(/\r?\n/);
    let count = 0;
    lines.forEach(line => {
      line = line.trim();
      if (!line) return;
      // 支持空格、Tab、逗号、冒号分隔
      const parts = line.split(/[\s,，:：]+/);
      if (parts.length >= 2) {
        const attend = parseInt(parts[parts.length - 1], 10);
        const name = parts.slice(0, parts.length - 1).join(" ");
        if (name && !isNaN(attend) && attend > 0) {
          upsertMember(name, attend);
          count++;
        }
      }
    });
    updateRuleDisplay();
    generateAllTickets();
    alert(`成功从 TXT 导入 ${count} 名成员并自动生成注单！`);
    e.target.value = "";
  };
  reader.readAsText(file, "UTF-8");
});

document.getElementById("downloadTplBtn").addEventListener("click", () => {
  const wsData = [
    ["成员名称", "出勤次数(注数)"],
    ["示例_张三", 12],
    ["示例_李四", 8],
    ["示例_王五", 5]
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  XLSX.utils.book_append_sheet(wb, ws, "出勤名单");
  XLSX.writeFile(wb, "团队出勤六合彩导入模板.xlsx");
});

// ================= 手动编辑注单弹窗 =================
function openTicketModal(id) {
  const m = members.find(x => String(x.id) === String(id));
  if (!m) return;
  editingMemberId = m.id;
  const rule = getCurrentRule();
  document.getElementById("modalTitle").textContent = `编辑【${m.name}】的注单（共 ${m.attend} 注）`;
  document.getElementById("modalRuleHint").textContent =
    `当前规则：1~${rule.maxNum} 选 ${rule.pickCount} 个正码 + 1 个特别号（格式：01 05 11 + 09）`;

  if (m.tickets.length === 0) generateTicketsForMember(m);
  document.getElementById("modalTextarea").value = m.tickets.map(formatTicket).join("\n");
  document.getElementById("ticketModal").classList.remove("hidden");
}

document.getElementById("modalRandomBtn").addEventListener("click", () => {
  const m = members.find(x => x.id === editingMemberId);
  if (!m) return;
  generateTicketsForMember(m);
  document.getElementById("modalTextarea").value = m.tickets.map(formatTicket).join("\n");
});

document.getElementById("modalSaveBtn").addEventListener("click", () => {
  const m = members.find(x => x.id === editingMemberId);
  if (!m) return;
  const rule = getCurrentRule();
  const lines = document.getElementById("modalTextarea").value.split(/\r?\n/).filter(l => l.trim());
  const parsed = [];

  for (let i = 0; i < lines.length; i++) {
    const parts = lines[i].split("+");
    if (parts.length !== 2) return alert(`第 ${i + 1} 行格式错误，必须包含 "+" 分隔特别号！`);
    const reg = parts[0].trim().split(/\s+/).map(Number);
    const sp = Number(parts[1].trim());
    const all = [...reg, sp];
    if (reg.length !== rule.pickCount || new Set(all).size !== rule.pickCount + 1 || all.some(n => isNaN(n) || n < 1 || n > rule.maxNum)) {
      return alert(`第 ${i + 1} 行号码不合法：需在 1~${rule.maxNum} 之间且包含 ${rule.pickCount} 个不重复正码 + 1 个特别号。`);
    }
    parsed.push({ regular: reg.sort((a, b) => a - b), special: sp });
  }

  m.tickets = parsed;
  m.attend = parsed.length || 1;
  updateRuleDisplay();
  renderTable();
  document.getElementById("ticketModal").classList.add("hidden");
});

document.getElementById("modalCloseBtn").addEventListener("click", () => {
  document.getElementById("ticketModal").classList.add("hidden");
});

// ================= 搅珠机 Canvas 物理碰撞动画 =================
const canvas = document.getElementById("drumCanvas");
const ctx = canvas.getContext("2d");
let drumBalls = [];
let drumSpeedMultiplier = 1; // 1 为待机慢速，12 为开奖高速狂飙

function initDrumBalls() {
  drumBalls = [];
  for (let i = 1; i <= 28; i++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.random() * 85;
    drumBalls.push({
      num: i,
      x: 130 + Math.cos(angle) * dist,
      y: 130 + Math.sin(angle) * dist,
      vx: (Math.random() - 0.5) * 2.5,
      vy: (Math.random() - 0.5) * 2.5,
      color: RED_NUMS.has(i) ? "#e74c3c" : BLUE_NUMS.has(i) ? "#3498db" : "#2ecc71"
    });
  }
}

function animateDrum() {
  ctx.clearRect(0, 0, 260, 260);
  const cx = 130, cy = 130, maxR = 114;

  // 绘制中心搅拌叶片视觉
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Date.now() * 0.001 * drumSpeedMultiplier);
  ctx.strokeStyle = "rgba(245, 185, 66, 0.18)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-110, 0); ctx.lineTo(110, 0);
  ctx.moveTo(0, -110); ctx.lineTo(0, 110);
  ctx.stroke();
  ctx.restore();

  drumBalls.forEach(b => {
    b.x += b.vx * drumSpeedMultiplier;
    b.y += b.vy * drumSpeedMultiplier;

    // 圆形边界反弹
    const dx = b.x - cx;
    const dy = b.y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      const nx = dx / dist;
      const ny = dy / dist;
      b.x = cx + nx * maxR;
      b.y = cy + ny * maxR;
      const dot = b.vx * nx + b.vy * ny;
      b.vx -= 2 * dot * nx + (Math.random() - 0.5) * 0.6;
      b.vy -= 2 * dot * ny + (Math.random() - 0.5) * 0.6;
    }

    // 绘制彩球
    ctx.beginPath();
    ctx.arc(b.x, b.y, 12, 0, Math.PI * 2);
    ctx.fillStyle = b.color;
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(b.num, b.x, b.y);
  });

  requestAnimationFrame(animateDrum);
}

// ================= 长时长开奖流程与算奖 =================
const sleep = ms => new Promise(res => setTimeout(res, ms));

document.getElementById("startDrawBtn").addEventListener("click", async () => {
  if (isDrawing) return;
  if (members.length === 0) return alert("请先添加参与成员！");
  if (members.some(m => m.tickets.length === 0)) {
    generateAllTickets();
  }

  isDrawing = true;
  const btn = document.getElementById("startDrawBtn");
  const statusEl = document.getElementById("stageStatus");
  const winnersBox = document.getElementById("winnersSection");
  btn.disabled = true;
  winnersBox.classList.add("hidden");

  const rule = getCurrentRule();
  renderEmptySlots(rule.pickCount);

  // 抽出一组最终开奖结果
  const winningTicket = generateSingleTicket(rule.maxNum, rule.pickCount);
  const slotEls = document.querySelectorAll("#regularSlots .ball-slot");

  // 阶段 1：预热高速搅珠（5秒）
  drumSpeedMultiplier = 9;
  statusEl.textContent = "🌀 搅珠机全速启动！正在充分打乱所有号码球...";
  await sleep(5000);

  // 阶段 2：逐个揭晓正码（每个球间隔 3.8 秒，营造悬念）
  for (let i = 0; i < rule.pickCount; i++) {
    const num = winningTicket.regular[i];
    statusEl.textContent = `⏳ 正在抽取第 ${i + 1} 个正码球...`;
    await sleep(3800);

    const slot = slotEls[i];
    slot.textContent = pad2(num);
    slot.classList.add("ball-revealed", getBallColorClass(num));
    statusEl.textContent = `🎉 第 ${i + 1} 个正码开出：【${pad2(num)}】！`;
  }

  // 阶段 3：特别号压轴慢动作揭晓（6秒）
  await sleep(1500);
  drumSpeedMultiplier = 13;
  statusEl.textContent = "🔥 终极悬念！正在抽取决定二/四/六等奖的【特别号】...";
  await sleep(6000);

  const spNum = winningTicket.special;
  const spSlot = document.getElementById("specialSlot");
  spSlot.textContent = pad2(spNum);
  spSlot.classList.add("ball-revealed", getBallColorClass(spNum), "ball-special-glow");
  statusEl.textContent = `👑 本期特别号：【${pad2(spNum)}】！正在核对全员注单...`;

  drumSpeedMultiplier = 1;
  await sleep(1500);

  // 阶段 4：结算所有中奖名单
  evaluateWinners(winningTicket, rule.pickCount);
  statusEl.textContent = "🏆 开奖圆满结束！请查看下方中奖名单与礼物分配";
  btn.disabled = false;
  isDrawing = false;
});

function evaluateWinners(winTix, pickCount) {
  const winSet = new Set(winTix.regular);
  const results = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };

  members.forEach(m => {
    m.tickets.forEach((t, idx) => {
      const regHits = t.regular.filter(n => winSet.has(n)).length;
      const spHit = t.special === winTix.special;

      let tier = 0;
      if (regHits === pickCount) tier = 1;
      else if (regHits === pickCount - 1 && spHit) tier = 2;
      else if (regHits === pickCount - 1) tier = 3;
      else if (regHits === pickCount - 2 && spHit && pickCount - 2 >= 1) tier = 4;
      else if (regHits === pickCount - 2 && pickCount - 2 >= 1) tier = 5;
      else if (regHits === pickCount - 3 && spHit && pickCount - 3 >= 1) tier = 6;
      // 兜底：若为 3+1 模式，中 1 正码 + 特别号算六等奖
      else if (pickCount === 3 && regHits === 1 && spHit) tier = 6;

      if (tier > 0) {
        results[tier].push({
          name: m.name,
          ticketIndex: idx + 1,
          ticketStr: formatTicket(t)
        });
      }
    });
  });

  const listEl = document.getElementById("winnersList");
  listEl.innerHTML = prizeTiers.map(p => {
    const giftName = document.getElementById(`prize_input_${p.level}`).value || p.defaultGift;
    const winners = results[p.level];
    const winnersHtml = winners.length > 0
      ? winners.map(w => `<span class="winner-tag">🎖️ ${w.name} (第${w.ticketIndex}注: ${w.ticketStr})</span>`).join("")
      : `<span style="color:#64748b;font-size:0.85rem;">本期轮空（无人中得此奖）</span>`;

    return `
      <div class="winner-tier">
        <div class="tier-header">
          <span>${p.name}</span>
          <span>🎁 奖品：${giftName}（共 ${winners.length} 注中奖）</span>
        </div>
        <div class="tier-winners">${winnersHtml}</div>
      </div>
    `;
  }).join("");

  document.getElementById("winnersSection").classList.remove("hidden");
}

// ================= 按钮事件绑定与启动 =================
document.getElementById("addMemberBtn").addEventListener("click", () => {
  const nameEl = document.getElementById("newName");
  const attEl = document.getElementById("newAttend");
  if (!nameEl.value.trim()) return alert("请输入成员名字");
  upsertMember(nameEl.value, attEl.value);
  nameEl.value = "";
  updateRuleDisplay();
  generateAllTickets();
});

document.getElementById("genAllTicketsBtn").addEventListener("click", generateAllTickets);
document.getElementById("poolMode").addEventListener("change", () => {
  updateRuleDisplay();
  if (members.length > 0) generateAllTickets();
});

document.getElementById("clearAllBtn").addEventListener("click", () => {
  if (confirm("确定清空所有成员名单吗？")) {
    members = [];
    updateRuleDisplay();
    renderTable();
  }
});

// 启动初始化
initPrizesUI();
updateRuleDisplay();
initDrumBalls();
animateDrum();
