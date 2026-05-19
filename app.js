/* =============================================
   HAKNIM MATH STUDIO — app.js
   Whiteboard, Calculator, Graph, Quiz, AI Tutor
   ============================================= */

// ─── TAB NAVIGATION ─────────────────────────
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    const tab = btn.dataset.tab;
    document.getElementById('tab-' + tab).classList.add('active');
    if (tab === 'graph') setTimeout(initGraph, 100);
    if (tab === 'board') setTimeout(resizeBoard, 100);
  });
});


// ═══════════════════════════════════════════
//  1. WHITEBOARD — Smooth + Pressure + AI Solve
// ═══════════════════════════════════════════
const canvas = document.getElementById('whiteboard');
const ctx = canvas.getContext('2d');
let isDrawing = false, tool = 'pen', color = '#f0c040', brushSize = 4;
let startX, startY, snapshot;
let history = [];

// Smooth stroke state
let points = []; // buffer of {x, y, pressure}
let lastVelocity = 0;

function resizeBoard() {
  const wrap = canvas.parentElement;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  canvas.width = wrap.clientWidth;
  canvas.height = wrap.clientHeight;
  ctx.putImageData(imgData, 0, 0);
}
window.addEventListener('resize', resizeBoard);
setTimeout(resizeBoard, 200);

function saveSnapshot() { snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height); }
function pushHistory() {
  history.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
  if (history.length > 40) history.shift();
}

// ── Smooth Bezier stroke renderer ──────────
function drawSmoothStroke(pts, col, baseSize) {
  if (pts.length < 2) return;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 1; i < pts.length; i++) {
    const p0 = pts[i - 1], p1 = pts[i];
    const dx = p1.x - p0.x, dy = p1.y - p0.y;
    const dist = Math.sqrt(dx * dx + dy * dy) || 1;

    // Velocity-based width: fast = thinner, slow = thicker
    const velocity = dist;
    const smoothVel = 0.7 * lastVelocity + 0.3 * velocity;
    lastVelocity = smoothVel;
    const pressureFactor = p1.pressure || 0.5;
    const width = Math.max(1, baseSize * pressureFactor * (1 - Math.min(smoothVel / 30, 0.6)));

    ctx.strokeStyle = col;
    ctx.lineWidth = width;
    ctx.beginPath();

    if (i === 1) {
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
    } else {
      const p_1 = pts[i - 2];
      const cpX = (p0.x + p1.x) / 2;
      const cpY = (p0.y + p1.y) / 2;
      ctx.moveTo((p_1.x + p0.x) / 2, (p_1.y + p0.y) / 2);
      ctx.quadraticCurveTo(p0.x, p0.y, cpX, cpY);
    }
    ctx.stroke();
  }
}

// ── Pointer Events (mouse + touch + stylus) ──
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId);
  isDrawing = true;
  lastVelocity = 0;
  points = [];
  const {x, y} = getPos(e);
  startX = x; startY = y;
  const pressure = e.pressure > 0 ? e.pressure : 0.5;
  points.push({x, y, pressure});
  saveSnapshot();
  pushHistory();
  canvas.style.cursor = tool === 'eraser' ? 'cell' : tool === 'text' ? 'text' : 'crosshair';
});

canvas.addEventListener('pointermove', e => {
  if (!isDrawing) return;
  const {x, y} = getPos(e);
  const pressure = e.pressure > 0 ? e.pressure : 0.5;

  if (tool === 'pen') {
    points.push({x, y, pressure});
    // Redraw from snapshot and re-render smooth stroke
    if (snapshot) ctx.putImageData(snapshot, 0, 0);
    drawSmoothStroke(points, color, brushSize * 2.5);
  } else if (tool === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, brushSize * 3 * pressure, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    points.push({x, y, pressure});
    saveSnapshot();
  } else {
    // Shape preview
    if (snapshot) ctx.putImageData(snapshot, 0, 0);
    ctx.strokeStyle = color;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (tool === 'line') {
      ctx.moveTo(startX, startY); ctx.lineTo(x, y); ctx.stroke();
    } else if (tool === 'rect') {
      ctx.strokeRect(startX, startY, x - startX, y - startY);
    } else if (tool === 'circle') {
      const r = Math.sqrt((x - startX) ** 2 + (y - startY) ** 2);
      ctx.arc(startX, startY, r, 0, Math.PI * 2); ctx.stroke();
    }
  }
});

canvas.addEventListener('pointerup', e => {
  if (!isDrawing) return;
  isDrawing = false;
  if (tool === 'pen' && points.length > 1) {
    if (snapshot) ctx.putImageData(snapshot, 0, 0);
    drawSmoothStroke(points, color, brushSize * 2.5);
  }
  saveSnapshot();
  points = [];
});

canvas.addEventListener('pointercancel', () => { isDrawing = false; points = []; });

// Text tool
canvas.addEventListener('click', e => {
  if (tool !== 'text') return;
  const {x, y} = getPos(e);
  const txt = prompt('Enter text:');
  if (!txt) return;
  pushHistory();
  ctx.font = `${brushSize * 5 + 10}px 'Syne', sans-serif`;
  ctx.fillStyle = color;
  ctx.fillText(txt, x, y);
  saveSnapshot();
});

function getPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

// Tool buttons
document.querySelectorAll('.tool-btn[id^="tool-"]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tool-btn[id^="tool-"]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    tool = btn.id.replace('tool-', '');
  });
});

document.getElementById('colorPicker').addEventListener('input', e => color = e.target.value);
document.getElementById('brushSize').addEventListener('input', e => brushSize = +e.target.value);
document.getElementById('clearBoard').addEventListener('click', () => { pushHistory(); ctx.clearRect(0, 0, canvas.width, canvas.height); saveSnapshot(); });
document.getElementById('undoBoard').addEventListener('click', () => { if (history.length) { const prev = history.pop(); ctx.putImageData(prev, 0, 0); saveSnapshot(); } });
document.getElementById('downloadBoard').addEventListener('click', () => {
  const a = document.createElement('a');
  a.download = 'haknim-board.png';
  a.href = canvas.toDataURL();
  a.click();
});

// Keyboard shortcuts
document.addEventListener('keydown', e => {
  const activeTab = document.querySelector('.tab-panel.active')?.id;
  if (activeTab !== 'tab-board') return;
  if (e.ctrlKey && e.key === 'z') { document.getElementById('undoBoard').click(); return; }
  const map = { p: 'tool-pen', e: 'tool-eraser', t: 'tool-text', l: 'tool-line', r: 'tool-rect', c: 'tool-circle' };
  if (!e.ctrlKey && map[e.key]) document.getElementById(map[e.key])?.click();
});

// ── AI Handwriting Solver ──────────────────
document.getElementById('solveHandwriting').addEventListener('click', async () => {
  const overlay = document.getElementById('solveOverlay');
  const body = document.getElementById('solveBody');
  overlay.classList.remove('hidden');
  body.innerHTML = `<div class="solve-loading"><div class="spinner"></div><span>Reading your handwriting…</span></div>`;

  // Capture board as base64 image
  const imageData = canvas.toDataURL('image/png').split(',')[1];
  const level = document.getElementById('levelSelect').value;

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1000,
        messages: [{
          role: 'user',
          content: [
            {
              type: 'image',
              source: { type: 'base64', media_type: 'image/png', data: imageData }
            },
            {
              type: 'text',
              text: `You are an expert mathematics tutor. Look at this whiteboard image.
1. Identify any mathematical expression, equation, or problem written on the board.
2. Solve it step by step, suitable for a ${level} level student.
3. Format your response clearly with:
   - What you detected (the expression/equation)
   - Step-by-step solution
   - Final answer

If there is no math visible, say so kindly and encourage the student to write a problem.`
            }
          ]
        }]
      })
    });

    const data = await res.json();
    const reply = data.content.map(b => b.text || '').join('').trim();

    // Format the reply nicely
    const lines = reply.split('\n');
    let html = '';
    lines.forEach(line => {
      const trimmed = line.trim();
      if (!trimmed) { html += '<br>'; return; }
      if (/^(step|step \d|^\d+\.)/i.test(trimmed)) {
        html += `<div class="step">${trimmed}</div>`;
      } else if (/final answer|answer:|result:/i.test(trimmed)) {
        html += `<div class="answer">${trimmed}</div>`;
      } else {
        html += `<p>${trimmed}</p>`;
      }
    });
    html += `<div class="solve-actions">
      <button onclick="document.getElementById('solveOverlay').classList.add('hidden')">Close</button>
      <button class="send-to-tutor" id="sendToTutor">💬 Ask AI Tutor more</button>
    </div>`;
    body.innerHTML = html;

    // Send to AI tutor tab
    document.getElementById('sendToTutor')?.addEventListener('click', () => {
      document.querySelector('.nav-btn[data-tab="ai"]').click();
      document.getElementById('aiInput').value = `I wrote this on the board and got this solution:\n\n${reply}\n\nCan you explain this further?`;
      document.getElementById('solveOverlay').classList.add('hidden');
    });

  } catch {
    body.innerHTML = `<p style="color:var(--danger)">Could not read the board. Make sure something is drawn and try again.</p>
      <div class="solve-actions"><button onclick="document.getElementById('solveOverlay').classList.add('hidden')">Close</button></div>`;
  }
});

document.getElementById('closeSolve').addEventListener('click', () => {
  document.getElementById('solveOverlay').classList.add('hidden');
});


// ═══════════════════════════════════════════
//  2. SCIENTIFIC CALCULATOR
// ═══════════════════════════════════════════
let calcExpr = '';
const exprEl = document.getElementById('calcExpr');
const resultEl = document.getElementById('calcResult');
const historyEl = document.getElementById('calcHistory');
const calcHistory = [];

// Trig helpers (degree mode by default)
function sin(x) { return Math.sin(x * Math.PI / 180); }
function cos(x) { return Math.cos(x * Math.PI / 180); }
function tan(x) { return Math.tan(x * Math.PI / 180); }
function factorial(n) { n = Math.floor(n); if (n < 0) return NaN; if (n === 0) return 1; let r = 1; for (let i = 1; i <= n; i++) r *= i; return r; }
Math.factorial = factorial;

document.querySelectorAll('.calc-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const val = btn.dataset.val;
    const action = btn.dataset.action;
    if (action === 'clear') { calcExpr = ''; exprEl.textContent = ''; resultEl.textContent = '0'; return; }
    if (action === 'backspace') { calcExpr = calcExpr.slice(0, -1); exprEl.textContent = calcExpr; return; }
    if (action === 'equals') { calcEquate(); return; }
    calcExpr += val;
    exprEl.textContent = calcExpr;
    // Live preview
    try {
      const preview = evalExpr(calcExpr);
      if (isFinite(preview)) resultEl.textContent = +preview.toFixed(10);
    } catch {}
  });
});

function evalExpr(expr) {
  // eslint-disable-next-line no-new-func
  return Function('sin','cos','tan','Math', `"use strict"; return (${expr})`)(sin, cos, tan, Math);
}

function calcEquate() {
  if (!calcExpr) return;
  try {
    const result = evalExpr(calcExpr);
    const display = +parseFloat(result.toFixed(10)).toString();
    resultEl.textContent = display;
    addHistory(calcExpr, display);
    calcExpr = String(display);
    exprEl.textContent = '';
  } catch {
    resultEl.textContent = 'Error';
    calcExpr = '';
    exprEl.textContent = '';
  }
}

function addHistory(expr, result) {
  calcHistory.unshift({ expr, result });
  const li = document.createElement('li');
  li.innerHTML = `${expr.length > 22 ? expr.slice(-22)+'…' : expr} <span>${result}</span>`;
  li.addEventListener('click', () => { calcExpr = String(result); exprEl.textContent = calcExpr; resultEl.textContent = result; });
  historyEl.prepend(li);
}

// Keyboard support for calculator
document.addEventListener('keydown', e => {
  const activeTab = document.querySelector('.tab-panel.active')?.id;
  if (activeTab !== 'tab-calculator') return;
  if (e.key === 'Enter') calcEquate();
  else if (e.key === 'Backspace') { calcExpr = calcExpr.slice(0,-1); exprEl.textContent = calcExpr; }
  else if ('0123456789+-*/.()'.includes(e.key)) { calcExpr += e.key; exprEl.textContent = calcExpr; }
  else if (e.key === 'Escape') { calcExpr = ''; exprEl.textContent = ''; resultEl.textContent = '0'; }
});

document.getElementById('clearHistory').addEventListener('click', () => { historyEl.innerHTML = ''; });


// ═══════════════════════════════════════════
//  3. GRAPH PLOTTER
// ═══════════════════════════════════════════
const gc = document.getElementById('graphCanvas');
const gCtx = gc.getContext('2d');
let graphState = { xMin: -10, xMax: 10, yMin: -10, yMax: 10 };
let isDragging = false, dragStart = null, dragView = null;

function initGraph() {
  gc.width = gc.parentElement.clientWidth;
  gc.height = gc.parentElement.clientHeight || 500;
  drawGraph();
}

window.addEventListener('resize', () => {
  const activeTab = document.querySelector('.tab-panel.active')?.id;
  if (activeTab === 'tab-graph') initGraph();
});

function getFunctions() {
  return [...document.querySelectorAll('.graph-fn-row')].map(row => ({
    expr: row.querySelector('.fn-input').value.trim(),
    color: row.querySelector('.fn-color').value
  })).filter(f => f.expr);
}

function drawGraph() {
  const W = gc.width, H = gc.height;
  const { xMin, xMax, yMin, yMax } = graphState;
  gCtx.clearRect(0, 0, W, H);

  // Background
  gCtx.fillStyle = '#0e0f14'; gCtx.fillRect(0, 0, W, H);

  const toCanvasX = x => (x - xMin) / (xMax - xMin) * W;
  const toCanvasY = y => H - (y - yMin) / (yMax - yMin) * H;

  // Grid
  const gridStep = niceStep((xMax - xMin) / 10);
  gCtx.strokeStyle = '#2e3040'; gCtx.lineWidth = 1;
  for (let x = Math.ceil(xMin/gridStep)*gridStep; x <= xMax; x += gridStep) {
    gCtx.beginPath(); gCtx.moveTo(toCanvasX(x), 0); gCtx.lineTo(toCanvasX(x), H); gCtx.stroke();
  }
  const gridStepY = niceStep((yMax - yMin) / 10);
  for (let y = Math.ceil(yMin/gridStepY)*gridStepY; y <= yMax; y += gridStepY) {
    gCtx.beginPath(); gCtx.moveTo(0, toCanvasY(y)); gCtx.lineTo(W, toCanvasY(y)); gCtx.stroke();
  }

  // Axes
  gCtx.strokeStyle = '#4a4f65'; gCtx.lineWidth = 1.5;
  if (yMin <= 0 && yMax >= 0) { gCtx.beginPath(); gCtx.moveTo(0, toCanvasY(0)); gCtx.lineTo(W, toCanvasY(0)); gCtx.stroke(); }
  if (xMin <= 0 && xMax >= 0) { gCtx.beginPath(); gCtx.moveTo(toCanvasX(0), 0); gCtx.lineTo(toCanvasX(0), H); gCtx.stroke(); }

  // Axis labels
  gCtx.fillStyle = '#7a7f99'; gCtx.font = '11px DM Mono, monospace';
  gCtx.textAlign = 'center';
  for (let x = Math.ceil(xMin/gridStep)*gridStep; x <= xMax; x += gridStep) {
    if (Math.abs(x) < 1e-9) continue;
    const cx = toCanvasX(x), cy = Math.min(Math.max(toCanvasY(0) + 14, 14), H - 4);
    gCtx.fillText(fmtNum(x), cx, cy);
  }
  gCtx.textAlign = 'right';
  for (let y = Math.ceil(yMin/gridStepY)*gridStepY; y <= yMax; y += gridStepY) {
    if (Math.abs(y) < 1e-9) continue;
    const cx = Math.min(Math.max(toCanvasX(0) - 4, 4), W - 4), cy = toCanvasY(y) + 4;
    gCtx.fillText(fmtNum(y), cx, cy);
  }

  // Origin label
  if (xMin <= 0 && xMax >= 0 && yMin <= 0 && yMax >= 0) {
    gCtx.textAlign = 'right';
    gCtx.fillText('0', toCanvasX(0) - 4, toCanvasY(0) + 14);
  }

  // Plot functions
  const fns = getFunctions();
  fns.forEach(fn => {
    gCtx.strokeStyle = fn.color; gCtx.lineWidth = 2.5; gCtx.lineJoin = 'round';
    gCtx.beginPath();
    let started = false;
    const steps = W * 2;
    for (let i = 0; i <= steps; i++) {
      const x = xMin + (xMax - xMin) * i / steps;
      let y;
      try { y = evalExpr(fn.expr.replace(/x/g, `(${x})`)); } catch { started = false; continue; }
      if (!isFinite(y) || isNaN(y)) { started = false; continue; }
      const cx = toCanvasX(x), cy = toCanvasY(y);
      if (!started) { gCtx.moveTo(cx, cy); started = true; }
      else gCtx.lineTo(cx, cy);
    }
    gCtx.stroke();

    // Legend
    const idx = fns.indexOf(fn);
    gCtx.fillStyle = fn.color;
    gCtx.textAlign = 'left';
    gCtx.font = '12px Syne, sans-serif';
    gCtx.fillText(`f${idx+1}(x) = ${fn.expr}`, 12, 20 + idx * 20);
  });
}

function niceStep(raw) {
  const exp = Math.floor(Math.log10(raw));
  const frac = raw / Math.pow(10, exp);
  let nice;
  if (frac < 1.5) nice = 1;
  else if (frac < 3) nice = 2;
  else if (frac < 7) nice = 5;
  else nice = 10;
  return nice * Math.pow(10, exp) || 1;
}

function fmtNum(n) { return Math.abs(n) >= 1000 ? n.toExponential(1) : +n.toFixed(4).replace(/\.?0+$/, ''); }

document.getElementById('plotBtn').addEventListener('click', () => {
  graphState.xMin = +document.getElementById('xMin').value || -10;
  graphState.xMax = +document.getElementById('xMax').value || 10;
  graphState.yMin = +document.getElementById('yMin').value || -10;
  graphState.yMax = +document.getElementById('yMax').value || 10;
  drawGraph();
});

document.getElementById('resetGraph').addEventListener('click', () => {
  graphState = { xMin: -10, xMax: 10, yMin: -10, yMax: 10 };
  document.getElementById('xMin').value = -10; document.getElementById('xMax').value = 10;
  document.getElementById('yMin').value = -10; document.getElementById('yMax').value = 10;
  drawGraph();
});

// Add/remove function rows
document.getElementById('addFn').addEventListener('click', () => {
  const colors = ['#5b8af5','#60d9a0','#e05c6a','#c070f0','#f09040'];
  const row = document.createElement('div');
  row.className = 'graph-fn-row';
  const idx = document.querySelectorAll('.graph-fn-row').length;
  row.innerHTML = `
    <span class="fn-label">f${idx+1}(x) =</span>
    <input type="text" class="fn-input" placeholder="e.g. sin(x)" />
    <input type="color" class="fn-color" value="${colors[idx % colors.length]}" />
    <button class="rm-fn">✕</button>`;
  row.querySelector('.rm-fn').addEventListener('click', () => { row.remove(); drawGraph(); });
  document.getElementById('graphInputs').appendChild(row);
});

document.querySelector('.rm-fn').addEventListener('click', function() { this.closest('.graph-fn-row').remove(); drawGraph(); });

// Pan graph
gc.addEventListener('mousedown', e => { isDragging = true; dragStart = { x: e.offsetX, y: e.offsetY }; dragView = { ...graphState }; });
gc.addEventListener('mousemove', e => {
  if (!isDragging) return;
  const { xMin, xMax, yMin, yMax } = dragView;
  const W = gc.width, H = gc.height;
  const dx = (e.offsetX - dragStart.x) / W * (xMax - xMin);
  const dy = (e.offsetY - dragStart.y) / H * (yMax - yMin);
  graphState = { xMin: xMin - dx, xMax: xMax - dx, yMin: yMin + dy, yMax: yMax + dy };
  drawGraph();
});
gc.addEventListener('mouseup', () => isDragging = false);
gc.addEventListener('mouseleave', () => isDragging = false);

// Zoom
gc.addEventListener('wheel', e => {
  e.preventDefault();
  const factor = e.deltaY > 0 ? 1.1 : 0.9;
  const { xMin, xMax, yMin, yMax } = graphState;
  const cx = (xMin + xMax) / 2, cy = (yMin + yMax) / 2;
  const hw = (xMax - xMin) / 2 * factor, hh = (yMax - yMin) / 2 * factor;
  graphState = { xMin: cx - hw, xMax: cx + hw, yMin: cy - hh, yMax: cy + hh };
  drawGraph();
}, { passive: false });


// ═══════════════════════════════════════════
//  4. QUIZ (AI-powered)
// ═══════════════════════════════════════════
let currentQuiz = [];
let currentAnswers = [];

document.getElementById('generateQuiz').addEventListener('click', generateQuiz);

async function generateQuiz() {
  const topic = document.getElementById('quizTopic').value;
  const level = document.getElementById('levelSelect').value;
  const quizArea = document.getElementById('quizArea');

  quizArea.innerHTML = `<div class="quiz-loading"><div class="spinner"></div>Generating ${topic} questions for ${level} level…</div>`;
  document.getElementById('quizResult').classList.add('hidden');

  const prompt = `Generate exactly 5 multiple-choice mathematics questions on the topic "${topic}" for ${level} level students.

Return ONLY a valid JSON array, no markdown, no explanation. Format:
[
  {
    "question": "question text",
    "options": ["A) ...", "B) ...", "C) ...", "D) ..."],
    "answer": 0
  }
]
"answer" is the 0-based index of the correct option.`;

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1000,
        messages: [{ role: 'user', content: prompt }]
      })
    });
    const data = await res.json();
    const raw = data.content.map(b => b.text || '').join('').replace(/```json|```/g, '').trim();
    currentQuiz = JSON.parse(raw);
    currentAnswers = new Array(currentQuiz.length).fill(null);
    renderQuiz();
  } catch (err) {
    quizArea.innerHTML = `<div class="quiz-placeholder"><span>⚠️</span><p>Failed to generate quiz. Please try again.</p></div>`;
  }
}

function renderQuiz() {
  const quizArea = document.getElementById('quizArea');
  quizArea.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'quiz-questions';

  currentQuiz.forEach((q, qi) => {
    const qEl = document.createElement('div');
    qEl.className = 'quiz-q';
    qEl.innerHTML = `<div class="quiz-q-text">${qi + 1}. ${q.question}</div><div class="quiz-options"></div>`;
    const optsEl = qEl.querySelector('.quiz-options');
    q.options.forEach((opt, oi) => {
      const btn = document.createElement('button');
      btn.className = 'quiz-opt';
      btn.textContent = opt;
      btn.addEventListener('click', () => {
        qEl.querySelectorAll('.quiz-opt').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        currentAnswers[qi] = oi;
      });
      optsEl.appendChild(btn);
    });
    container.appendChild(qEl);
  });

  // Submit row
  const row = document.createElement('div');
  row.className = 'quiz-submit-row';
  const submitBtn = document.createElement('button');
  submitBtn.id = 'submitQuiz'; submitBtn.textContent = 'Submit Answers';
  submitBtn.addEventListener('click', submitQuiz);
  const newBtn = document.createElement('button');
  newBtn.id = 'newQuiz'; newBtn.textContent = 'New Quiz';
  newBtn.addEventListener('click', generateQuiz);
  row.appendChild(submitBtn); row.appendChild(newBtn);
  container.appendChild(row);
  quizArea.appendChild(container);
}

function submitQuiz() {
  const qEls = document.querySelectorAll('.quiz-q');
  let score = 0;
  currentQuiz.forEach((q, qi) => {
    const opts = qEls[qi].querySelectorAll('.quiz-opt');
    opts.forEach(b => { b.disabled = true; b.classList.remove('selected'); });
    if (currentAnswers[qi] === q.answer) {
      opts[q.answer].classList.add('correct'); score++;
    } else {
      opts[q.answer].classList.add('correct');
      if (currentAnswers[qi] !== null) opts[currentAnswers[qi]].classList.add('wrong');
    }
  });
  document.querySelector('.quiz-submit-row #submitQuiz').disabled = true;

  const resultEl = document.getElementById('quizResult');
  resultEl.innerHTML = `
    <div class="quiz-score">
      <div class="score-num">${score}/${currentQuiz.length}</div>
      <p>${score === currentQuiz.length ? '🎉 Perfect score!' : score >= currentQuiz.length * 0.6 ? '👍 Good job! Review the wrong answers above.' : '📚 Keep practicing! Study the highlighted answers.'}</p>
    </div>`;
  resultEl.classList.remove('hidden');
  resultEl.scrollIntoView({ behavior: 'smooth' });
}


// ═══════════════════════════════════════════
//  5. AI TUTOR
// ═══════════════════════════════════════════
const aiChat = document.getElementById('aiChat');
const aiInput = document.getElementById('aiInput');
const aiSend = document.getElementById('aiSend');
let aiHistory = [];

async function sendAIMessage(text) {
  if (!text.trim()) return;
  appendMsg('user', text);
  aiInput.value = '';
  aiSend.disabled = true;

  const thinkEl = appendMsg('assistant', '…', true);
  const level = document.getElementById('levelSelect').value;

  aiHistory.push({ role: 'user', content: text });

  const systemPrompt = `You are a friendly, expert mathematics tutor called "HAKNIM Tutor". You teach students at all levels — primary, JSS, SSS, and university. The current student level is: ${level}.

Rules:
- Explain concepts clearly with step-by-step workings.
- Use simple language appropriate for the student's level.
- Where possible, show full working with numbered steps.
- Use Nigerian curriculum context where relevant.
- Be encouraging and patient.
- For university level, use proper mathematical notation.
- Keep responses concise but complete.`;

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1000,
        system: systemPrompt,
        messages: aiHistory
      })
    });
    const data = await res.json();
    const reply = data.content.map(b => b.text || '').join('').trim();
    thinkEl.classList.remove('thinking');
    thinkEl.textContent = reply;
    aiHistory.push({ role: 'assistant', content: reply });
  } catch {
    thinkEl.textContent = 'Sorry, I couldn\'t connect. Please check your connection and try again.';
  }
  aiSend.disabled = false;
  aiChat.scrollTop = aiChat.scrollHeight;
}

function appendMsg(role, text, thinking = false) {
  const msg = document.createElement('div');
  msg.className = `ai-msg ${role}`;
  const avatar = document.createElement('div');
  avatar.className = 'ai-avatar';
  avatar.textContent = role === 'assistant' ? '∑' : 'You';
  const bubble = document.createElement('div');
  bubble.className = 'ai-bubble' + (thinking ? ' thinking' : '');
  bubble.textContent = text;
  if (thinking) { const sp = document.createElement('div'); sp.className = 'spinner'; bubble.prepend(sp); }
  msg.appendChild(avatar);
  msg.appendChild(bubble);
  aiChat.appendChild(msg);
  aiChat.scrollTop = aiChat.scrollHeight;
  return bubble;
}

aiSend.addEventListener('click', () => sendAIMessage(aiInput.value));
aiInput.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendAIMessage(aiInput.value); } });

document.querySelectorAll('.suggest-btn').forEach(btn => {
  btn.addEventListener('click', () => sendAIMessage(btn.textContent));
});
