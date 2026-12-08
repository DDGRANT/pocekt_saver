// ================= 全局状态 =================
// 真实香港六合彩玩法：
// - 每张彩票（每注）只选 6 个号码！
// - 开奖时摇出 6 个正码 + 1 个特别号（共 7 个不重复号码），特别号仅用于二/四/六等奖核对！
let members = []; // { id, name, attend, tickets: [ [n1, n2, n3, n4, n5, n6], ... ] }
let editingMemberId = null;
let isDrawing = false;
let isDrumSpinning = false;
let drumAnimId = null;

const PICK_COUNT = 6;

const prizeTiers = [
  { level: 1, name: "一等奖（中 6 个正码）", defaultGift: "特等大奖 / 500元" },
  { level: 2, name: "二等奖（中 5 正码 + 特别号）", defaultGift: "一等好礼 / 200元" },
  { level: 3, name: "三等奖（中 5 个正码）", defaultGift: "二等好礼 / 100元" },
  { level: 4, name: "四等奖（中 4 正码 + 特别号）", defaultGift: "三等好礼 / 50元" },
  { level: 5, name: "五等奖（中 4 个正码）", defaultGift: "幸运礼物 / 20元" },
  { level: 6, name: "六等奖（中 3 正码 + 特别号）", defaultGift: "参与纪念奖" }
];

const RED_NUMS = new Set([1, 2, 7, 8, 12, 13, 18, 19, 23, 24, 29, 30, 34, 35, 40, 45, 46]);
const BLUE_NUMS = new Set([3, 4, 9, 10, 14, 15, 20, 25, 26, 31, 36, 37, 41, 42, 47, 48]);
function getBallColorClass(num) {
  if (RED_NUMS.has(num)) return "ball-red";
  if (BLUE_NUMS.has(num)) return "ball-blue";
  return "ball-green";
}

// ================= 规则计算 =================
function getCurrentRule() {
  const modeEl = document.getElementById("poolMode");
  const mode = modeEl ? modeEl.value : "auto";
  const totalTix = members.reduce((sum, m) => sum + m.attend, 0);

  if (mode === "standard") {
    return { maxNum: 49, label: "标准六合彩: 1~49 选 6 个号" };
  }
  if (mode === "pool25") {
    return { maxNum: 25, label: "中量池: 1~25 选 6 个号" };
  }
  if (mode === "pool15") {
    return { maxNum: 15, label: "紧凑池: 1~15 选 6 个号" };
  }

  if (totalTix <= 50) {
    return { maxNum: 14, label: `智能范围(${totalTix}注): 1~14 选 6 个号` };
  } else if (totalTix <= 200) {
    return { maxNum: 20, label: `智能范围(${totalTix}注): 1~20 选 6 个号` };
  } else if (totalTix <= 600) {
    return { maxNum: 30, label: `智能范围(${totalTix}注): 1~30 选 6 个号` };
  } else {
    return { maxNum: 49, label: `智能范围(${totalTix}注): 1~49 选 6 个号` };
  }
}

function updateRuleDisplay() {
  const rule = getCurrentRule();
  const infoEl = document.getElementById("poolInfo");
  if (infoEl) infoEl.textContent = rule.label;
  renderEmptySlots();
}

function renderEmptySlots() {
  const container = document.getElementById("regularSlots");
  if (!container) return;
  container.innerHTML = "";
  for (let i = 0; i < PICK_COUNT; i++) {
    const div = document.createElement("div");
    div.className = "ball-slot";
    div.textContent = "?";
    container.appendChild(div);
  }
  const sp = document.getElementById("specialSlot");
  if (sp) {
    sp.className = "ball-slot special";
    sp.textContent = "特";
  }
}

function initPrizesUI() {
  const grid = document.getElementById("prizesGrid");
  if (!grid) return;
  grid.innerHTML = prizeTiers.map(p => `
    <div class="prize-item">
      <label>${p.name}</label>
      <input type="text" id="prize_input_${p.level}" value="${p.defaultGift}" placeholder="输入礼物名称或金额" />
    </div>
  `).join("");
}

// ================= 号码生成与格式化 =================
// 生成单注彩票：6 个不重复号码
function generateSingleTicket(maxNum) {
  const pool = Array.from({ length: maxNum }, (_, i) => i + 1);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, PICK_COUNT).sort((a, b) => a - b);
}

// 生成开奖号码：6 个正码 + 1 个特别号（共 7 个不重复号码）
function generateWinningDraw(maxNum) {
  const pool = Array.from({ length: maxNum }, (_, i) => i + 1);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return {
    regular: pool.slice(0, PICK_COUNT),
    special: pool[PICK_COUNT]
  };
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function formatTicket(t) {
  const nums = Array.isArray(t) ? t : (t.regular || []);
  return nums.map(pad2).join(" ");
}

function generateTicketsForMember(member) {
  const rule = getCurrentRule();
  member.tickets = [];
  for (let i = 0; i < member.attend; i++) {
    member.tickets.push(generateSingleTicket(rule.maxNum));
  }
}

function generateAllTickets() {
  if (members.length === 0) return alert("请先导入或添加参与人员！");
  updateRuleDisplay();
  members.forEach(m => generateTicketsForMember(m));
  renderTable();
  const statusEl = document.getElementById("stageStatus");
  if (statusEl) statusEl.textContent = "✅ 全员注单已生成（每注6号），随时可以开始开奖！";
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
  if (!tbody) return;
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
        <button type="button" class="btn-secondary edit-tix-btn" data-id="${m.id}" style="padding:4px 8px;font-size:0.78rem;">逐号改号</button>
        <button type="button" class="btn-danger del-btn" data-id="${m.id}" style="padding:4px 8px;font-size:0.78rem;">删</button>
      </td>
    `;
    tbody.appendChild(tr);
  });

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
    btn.addEventListener("click", e => openTicketModal(e.currentTarget.dataset.id));
  });

  document.querySelectorAll(".del-btn").forEach(btn => {
    btn.addEventListener("click", e => {
      members = members.filter(x => String(x.id) !== e.currentTarget.dataset.id);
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

// ================= 手动逐号编辑注单弹窗（每注6个一样普通的数字格） =================
function renderModalTicketRows(tickets) {
  const container = document.getElementById("modalTicketRows");
  const rule = getCurrentRule();
  if (!container) return;
  container.innerHTML = "";

  tickets.forEach((t, rowIdx) => {
    const nums = Array.isArray(t) ? t : (t.regular || []);
    const rowDiv = document.createElement("div");
    rowDiv.className = "ticket-edit-row";

    const label = document.createElement("span");
    label.className = "ticket-row-label";
    label.textContent = `第 ${rowIdx + 1} 注:`;
    rowDiv.appendChild(label);

    // 6 个一模一样的普通数字输入框
    for (let c = 0; c < PICK_COUNT; c++) {
      const inp = document.createElement("input");
      inp.type = "number";
      inp.min = "1";
      inp.max = String(rule.maxNum);
      inp.className = "num-cell";
      inp.value = nums[c] !== undefined ? pad2(nums[c]) : "";
      inp.title = `第 ${c + 1} 个号码 (1~${rule.maxNum})`;
      rowDiv.appendChild(inp);
    }

    const randRowBtn = document.createElement("button");
    randRowBtn.type = "button";
    randRowBtn.className = "row-rand-btn";
    randRowBtn.textContent = "随机此注";
    randRowBtn.addEventListener("click", () => {
      const fresh = generateSingleTicket(rule.maxNum);
      const inputs = rowDiv.querySelectorAll(".num-cell");
      inputs.forEach((el, i) => { el.value = pad2(fresh[i]); });
    });
    rowDiv.appendChild(randRowBtn);

    container.appendChild(rowDiv);
  });
}

function openTicketModal(id) {
  const m = members.find(x => String(x.id) === String(id));
  if (!m) return;
  editingMemberId = m.id;
  const rule = getCurrentRule();

  const titleEl = document.getElementById("modalTitle");
  const hintEl = document.getElementById("modalRuleHint");
  const modalEl = document.getElementById("ticketModal");

  if (titleEl) titleEl.textContent = `编辑【${m.name}】的注单（共 ${m.attend} 注）`;
  if (hintEl) hintEl.textContent = `当前范围：1 ~ ${rule.maxNum}，每注填写 6 个不重复数字（开奖特别号由机器摇出）`;

  if (!m.tickets || m.tickets.length === 0) generateTicketsForMember(m);
  renderModalTicketRows(m.tickets);
  if (modalEl) modalEl.classList.remove("hidden");
}

document.getElementById("modalRandomBtn").addEventListener("click", () => {
  const m = members.find(x => x.id === editingMemberId);
  if (!m) return;
  generateTicketsForMember(m);
  renderModalTicketRows(m.tickets);
});

document.getElementById("modalSaveBtn").addEventListener("click", () => {
  const m = members.find(x => x.id === editingMemberId);
  if (!m) return;
  const rule = getCurrentRule();
  const rowDivs = document.querySelectorAll("#modalTicketRows .ticket-edit-row");
  const parsed = [];

  for (let i = 0; i < rowDivs.length; i++) {
    const cellEls = rowDivs[i].querySelectorAll(".num-cell");
    const nums = Array.from(cellEls).map(el => parseInt(el.value, 10));

    if (nums.some(n => isNaN(n) || n < 1 || n > rule.maxNum)) {
      return alert(`第 ${i + 1} 注存在空缺或超出范围的数字！所有号码必须在 1 ~ ${rule.maxNum} 之间。`);
    }
    if (new Set(nums).size !== PICK_COUNT) {
      return alert(`第 ${i + 1} 注存在重复号码！同一注的 6 个号码必须互不相同。`);
    }

    parsed.push(nums.sort((a, b) => a - b));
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

// ================= 搅珠机 Canvas（默认绝对静止，仅在抽取阶段运动） =================
const canvas = document.getElementById("drumCanvas");
const ctx = canvas.getContext("2d");
let drumBalls = [];
let bladeAngle = 0;
let drumSpeedMultiplier = 0;

function initDrumBalls() {
  drumBalls = [];
  for (let i = 1; i <= 28; i++) {
    const col = (i - 1) % 7;
    const row = Math.floor((i - 1) / 7);
    const x = 76 + col * 18 + (row % 2) * 6;
    const y = 175 + row * 17;
    drumBalls.push({
      num: i,
      x: x,
      y: y,
      vx: (Math.random() - 0.5) * 2.6,
      vy: (Math.random() - 0.5) * 2.6,
      color: RED_NUMS.has(i) ? "#e74c3c" : BLUE_NUMS.has(i) ? "#3498db" : "#2ecc71"
    });
  }
}

function drawDrumStatic() {
  ctx.clearRect(0, 0, 260, 260);
  const cx = 130, cy = 130;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bladeAngle);
  ctx.strokeStyle = "rgba(245, 185, 66, 0.22)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-110, 0); ctx.lineTo(110, 0);
  ctx.moveTo(0, -110); ctx.lineTo(0, 110);
  ctx.stroke();
  ctx.restore();

  drumBalls.forEach(b => {
    ctx.beginPath();
    ctx.arc(b.x, b.y, 12, 0, Math.PI * 2);
    ctx.fillStyle = b.color;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = "#fff";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(b.num, b.x, b.y);
  });
}

function drumLoop() {
  if (!isDrumSpinning) return;

  const cx = 130, cy = 130, maxR = 114;
  bladeAngle += 0.06 * drumSpeedMultiplier;

  drumBalls.forEach(b => {
    b.x += b.vx * drumSpeedMultiplier;
    b.y += b.vy * drumSpeedMultiplier;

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
  });

  drawDrumStatic();
  drumAnimId = requestAnimationFrame(drumLoop);
}

function startDrumSpin(speed = 9) {
  drumSpeedMultiplier = speed;
  if (!isDrumSpinning) {
    isDrumSpinning = true;
    drumAnimId = requestAnimationFrame(drumLoop);
  }
}

function stopDrumSpin() {
  isDrumSpinning = false;
  drumSpeedMultiplier = 0;
  if (drumAnimId) {
    cancelAnimationFrame(drumAnimId);
    drumAnimId = null;
  }
  initDrumBalls();
  drawDrumStatic();
}

// ================= 长时长开奖流程与真实六合彩算奖 =================
const sleep = ms => new Promise(res => setTimeout(res, ms));

document.getElementById("startDrawBtn").addEventListener("click", async () => {
  if (isDrawing) return;
  if (members.length === 0) return alert("请先添加参与成员！");
  if (members.some(m => !m.tickets || m.tickets.length === 0)) {
    generateAllTickets();
  }

  isDrawing = true;
  const btn = document.getElementById("startDrawBtn");
  const statusEl = document.getElementById("stageStatus");
  const winnersBox = document.getElementById("winnersSection");
  btn.disabled = true;
  winnersBox.classList.add("hidden");

  const rule = getCurrentRule();
  renderEmptySlots();

  // 开奖机器摇出：6 个正码 + 1 个特别号
  const winningDraw = generateWinningDraw(rule.maxNum);
  const slotEls = document.querySelectorAll("#regularSlots .ball-slot");

  // 阶段 1：启动搅珠机预热（5秒）
  startDrumSpin(9);
  statusEl.textContent = "🌀 搅珠机启动！正在充分打乱所有号码球...";
  await sleep(5000);

  // 阶段 2：逐个揭晓 6 个正码（每个球间隔 3.6 秒）
  for (let i = 0; i < PICK_COUNT; i++) {
    const num = winningDraw.regular[i];
    statusEl.textContent = `⏳ 正在抽取第 ${i + 1} / 6 个正码球...`;
    await sleep(3600);

    const slot = slotEls[i];
    slot.textContent = pad2(num);
    slot.classList.add("ball-revealed", getBallColorClass(num));
    statusEl.textContent = `🎉 第 ${i + 1} 个正码开出：【${pad2(num)}】！`;
  }

  // 阶段 3：特别号压轴慢动作揭晓（6秒）
  await sleep(1500);
  startDrumSpin(13);
  statusEl.textContent = "🔥 终极悬念！正在抽取决定二/四/六等奖的【特别号】...";
  await sleep(6000);

  const spNum = winningDraw.special;
  const spSlot = document.getElementById("specialSlot");
  spSlot.textContent = pad2(spNum);
  spSlot.classList.add("ball-revealed", getBallColorClass(spNum), "ball-special-glow");
  statusEl.textContent = `👑 本期特别号：【${pad2(spNum)}】！搅珠机已停止，正在核对全员注单...`;

  // 抽完立即停止搅珠机
  stopDrumSpin();
  await sleep(1200);

  // 阶段 4：按真实六合彩规则核对每注的 6 个号码
  evaluateWinners(winningDraw);
  statusEl.textContent = "🏆 开奖圆满结束！请查看下方中奖名单与礼物分配";
  btn.disabled = false;
  isDrawing = false;
});

function evaluateWinners(winDraw) {
  const regSet = new Set(winDraw.regular);
  const specialNum = winDraw.special;
  const results = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };

  members.forEach(m => {
    m.tickets.forEach((nums, idx) => {
      // 真实六合彩规则：用玩家该注的 6 个号码去比对 6 个正码 和 1 个特别号
      const regHits = nums.filter(n => regSet.has(n)).length;
      const spHit = nums.includes(specialNum);

      let tier = 0;
      if (regHits === 6) tier = 1;                 // 6 个全中正码
      else if (regHits === 5 && spHit) tier = 2;   // 5 个正码 + 1 个特别号
      else if (regHits === 5) tier = 3;            // 5 个正码
      else if (regHits === 4 && spHit) tier = 4;   // 4 个正码 + 1 个特别号
      else if (regHits === 4) tier = 5;            // 4 个正码
      else if (regHits === 3 && spHit) tier = 6;   // 3 个正码 + 1 个特别号

      if (tier > 0) {
        results[tier].push({
          name: m.name,
          ticketIndex: idx + 1,
          ticketStr: formatTicket(nums)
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

// 启动初始化：仅绘制一帧静态画面，不启动任何循环动画
initPrizesUI();
updateRuleDisplay();
initDrumBalls();
drawDrumStatic();
