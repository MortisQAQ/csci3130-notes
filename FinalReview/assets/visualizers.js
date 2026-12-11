// CSCI3130 Final Review — Offline Interactive Visualizers (11 Widgets)
window.mountVisualizers = function mountVisualizers() {
  document.querySelectorAll('.viz-mount').forEach(el => {
    const type = el.dataset.viz;
    if (VIZ_REGISTRY[type]) {
      VIZ_REGISTRY[type](el);
    }
  });
};

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Shared clean SVG Automaton Renderer (NFA / λ-NFA / DFA)
function renderAutomatonSVG(spec) {
  const {
    states, start, accept = [], transitions = [], pos = {},
    hiStates = [], hiNew = [], hiEdges = [], title = ''
  } = spec;
  const W = 460, H = 228, R = 19;
  const accSet = new Set(accept);
  const hiSet = new Set(hiStates);
  const newSet = new Set(hiNew);

  // Compute node coordinates (start node on the left if auto-layout)
  const coords = {};
  const ordered = [start, ...states.filter(s => s !== start)];
  const n = ordered.length || 1;
  ordered.forEach((s, idx) => {
    if (pos[s]) {
      coords[s] = pos[s];
    } else if (n === 1) {
      coords[s] = [W / 2, H / 2];
    } else if (n === 2) {
      coords[s] = [idx === 0 ? 120 : 340, H / 2];
    } else {
      const ang = Math.PI + (2 * Math.PI * idx) / n;
      coords[s] = [
        Math.round(238 + 155 * Math.cos(ang)),
        Math.round(116 + 68 * Math.sin(ang))
      ];
    }
  });

  // Group labels by (from, to)
  const edgeMap = new Map();
  const hasRev = (u, v) => edgeMap.has(`${v}→${u}`);
  transitions.forEach(t => {
    const k = `${t.from}→${t.to}`;
    if (!edgeMap.has(k)) edgeMap.set(k, { from: t.from, to: t.to, labels: [], kind: t.kind || '' });
    const entry = edgeMap.get(k);
    if (!entry.labels.includes(t.label)) entry.labels.push(t.label);
  });

  const hiEdgeMap = new Map();
  hiEdges.forEach(e => hiEdgeMap.set(`${e.from}→${e.to}`, e.kind || 'move'));

  const uid = 'fa_' + Math.random().toString(36).slice(2, 8);
  let defs = `<defs>
    <marker id="${uid}_arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#475550"/>
    </marker>
    <marker id="${uid}_arr_move" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#1d4ed8"/>
    </marker>
    <marker id="${uid}_arr_lam" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#0f766e"/>
    </marker>
  </defs>`;

  let edgesSvg = '';
  for (const [k, e] of edgeMap.entries()) {
    const p1 = coords[e.from], p2 = coords[e.to];
    if (!p1 || !p2) continue;
    const lbl = e.labels.join(',');
    const hiKind = hiEdgeMap.get(k) || (e.labels.includes('λ') && hiEdgeMap.get(k + ':λ'));
    const stroke = hiKind === 'move' ? '#1d4ed8' : (hiKind === 'lam' ? '#0f766e' : '#52605b');
    const sw = hiKind ? 2.5 : 1.5;
    const dash = (!hiKind && e.labels.every(x => x === 'λ')) ? ' stroke-dasharray="4 3"' : '';
    const mk = hiKind === 'move' ? `url(#${uid}_arr_move)` : (hiKind === 'lam' ? `url(#${uid}_arr_lam)` : `url(#${uid}_arr)`);

    if (e.from === e.to) {
      const [cx, cy] = p1;
      const flip = cy > 135 ? 1 : -1;
      const sy = cy + flip * (R - 3);
      const cyCtrl = cy + flip * (R + 46);
      const lx = cx, ly = cy + flip * (R + 40);
      edgesSvg += `<path d="M ${cx - 9} ${sy} C ${cx - 28} ${cyCtrl}, ${cx + 28} ${cyCtrl}, ${cx + 9} ${sy}" fill="none" stroke="${stroke}" stroke-width="${sw}"${dash} marker-end="${mk}"/>`;
      const pw = Math.max(18, lbl.length * 7.5 + 8);
      edgesSvg += `<rect x="${lx - pw / 2}" y="${ly - 8}" width="${pw}" height="15" rx="3" fill="#fcfaf4" fill-opacity="0.92"/>`;
      edgesSvg += `<text x="${lx}" y="${ly + 3}" text-anchor="middle" font-size="11" font-family="Consolas,monospace" font-weight="700" fill="${stroke}">${esc(lbl)}</text>`;
    } else {
      const dx = p2[0] - p1[0], dy = p2[1] - p1[1];
      const dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist, uy = dy / dist;
      const nx = -uy, ny = ux;
      const curve = hasRev(e.from, e.to) ? 24 : 0;
      const mx = (p1[0] + p2[0]) / 2 + nx * curve;
      const my = (p1[1] + p2[1]) / 2 + ny * curve;
      // Tangent angles at endpoints toward control point
      const a1x = mx - p1[0], a1y = my - p1[1], d1 = Math.hypot(a1x, a1y) || 1;
      const a2x = p2[0] - mx, a2y = p2[1] - my, d2 = Math.hypot(a2x, a2y) || 1;
      const sx = p1[0] + (a1x / d1) * R, sy = p1[1] + (a1y / d1) * R;
      const ex = p2[0] - (a2x / d2) * (R + 2), ey = p2[1] - (a2y / d2) * (R + 2);
      edgesSvg += `<path d="M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="${sw}"${dash} marker-end="${mk}"/>`;
      const tPos = curve ? 0.5 : 0.48;
      const qx = (1 - tPos) * (1 - tPos) * sx + 2 * (1 - tPos) * tPos * mx + tPos * tPos * ex;
      const qy = (1 - tPos) * (1 - tPos) * sy + 2 * (1 - tPos) * tPos * my + tPos * tPos * ey;
      const lx = qx + nx * (curve ? 9 : -10);
      const ly = qy + ny * (curve ? 9 : -10);
      const pw = Math.max(18, lbl.length * 7.5 + 8);
      edgesSvg += `<rect x="${lx - pw / 2}" y="${ly - 8}" width="${pw}" height="15" rx="3" fill="#fcfaf4" fill-opacity="0.92"/>`;
      edgesSvg += `<text x="${lx}" y="${ly + 3}" text-anchor="middle" font-size="11" font-family="Consolas,monospace" font-weight="700" fill="${stroke}">${esc(lbl)}</text>`;
    }
  }

  let nodesSvg = '';
  if (coords[start]) {
    const [sx, sy] = coords[start];
    nodesSvg += `<line x1="${sx - 38}" y1="${sy}" x2="${sx - R - 2}" y2="${sy}" stroke="#1a7267" stroke-width="2" marker-end="url(#${uid}_arr_lam)"/>`;
  }
  for (const s of ordered) {
    const [cx, cy] = coords[s];
    const isAcc = accSet.has(s), isHi = hiSet.has(s), isNew = newSet.has(s);
    const fill = isNew ? '#fde6bf' : (isHi ? '#d7f1ea' : (isAcc ? '#eef8f2' : '#ffffff'));
    const stroke = isNew ? '#b5762c' : (isHi ? '#1a7267' : (isAcc ? '#2f7d4d' : '#4a5550'));
    const sw = (isHi || isNew) ? 2.6 : 1.8;
    nodesSvg += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
    if (isAcc) {
      nodesSvg += `<circle cx="${cx}" cy="${cy}" r="${R - 4.2}" fill="none" stroke="${stroke}" stroke-width="1.4"/>`;
    }
    const fs = s.length > 5 ? 9.5 : (s.length > 3 ? 11 : 12.5);
    nodesSvg += `<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="${fs}" font-family="Consolas,monospace" font-weight="700" fill="#1c2723">${esc(s)}</text>`;
  }

  return `<svg viewBox="0 -12 ${W} ${H + 36}" width="100%" style="max-width:${W}px;height:auto">
    ${defs}
    ${title ? `<text x="10" y="16" font-size="11" font-weight="700" fill="#647069">${esc(title)}</text>` : ''}
    ${edgesSvg}
    ${nodesSvg}
  </svg>`;
}

const VIZ_REGISTRY = {
  // =========================================================================
  // 0. HUB: High-Frequency T/F + 1-Line Reason Lightning Trainer (24 cards)
  // =========================================================================
  'tf-trainer'(host) {
    const BANK = [
      // 2026-27 T1 Midterm Problem 1 (All 10 authentic questions!)
      { cat: 'fa', src: '2627T1 Midterm P1.1', q: 'Every DFA can be viewed as an NFA with the same set of states.', ans: true, why: 'True。DFA 是 NFA 的特例：每条转移都恰指向单个状态（集合大小为 1），且不使用 λ-转移。' },
      { cat: 'fa', src: '2627T1 Midterm P1.2', q: 'For every language L, the empty string λ belongs to L*.', ans: true, why: 'True。由 Kleene 星闭包定义 L* = L⁰ ∪ L¹ ∪ L² ∪ …，且对任何语言都有 L⁰ = {λ}（即使 L = ∅，也有 ∅* = {λ}！注意 ∅⁺ = ∅）。' },
      { cat: 'fa', src: '2627T1 Midterm P1.3', q: 'An NFA accepts a string if at least one path consumes the entire string and ends in an accepting state.', ans: true, why: 'True。NFA 是存在性接受（∃ 至少一条路径耗尽整串并停在 F 中）；所有路径均失败才拒绝。' },
      { cat: 'fa', src: '2627T1 Midterm P1.4', q: 'An NFA with n states always produces exactly 2ⁿ reachable states when converted to a DFA by subset construction.', ans: false, why: 'False。2ⁿ 只是理论上界（幂集大小），实际可达状态数通常远小于 2ⁿ。' },
      { cat: 'cfg', src: '2627T1 Midterm P1.5', q: 'Every context-free language is regular.', ans: false, why: 'False。关系反了！是 Regular ⊊ CFL；反例 {aⁿbⁿ : n ≥ 0} 是 CFL 但非正则。' },
      { cat: 'fa', src: '2627T1 Midterm P1.6', q: 'The class of regular languages is closed under union and difference.', ans: true, why: 'True。正则语言对并、交、补、差（L₁ − L₂ = L₁ ∩ L̄₂）、连接、星号、反转均封闭。' },
      { cat: 'fa', src: '2627T1 Midterm P1.7', q: 'The grammar with productions S → aSb | ab is a regular grammar.', ans: false, why: 'False。S → aSb 既非右线性（A → wB）也非左线性（A → Bw），它是线性 CFG，生成非正则语言 {aⁿbⁿ : n ≥ 1}。' },
      { cat: 'fa', src: '2627T1 Midterm P1.8', q: 'If L₁ ∪ L₂ is regular, then both L₁ and L₂ must be regular.', ans: false, why: 'False。闭包是“若 L₁, L₂ 正则 ⇒ 并正则”，反推不成立！反例：取 L₁ = {aⁿbⁿ}（非正则）、L₂ = Σ*，则 L₁ ∪ L₂ = Σ* 是正则的。' },
      { cat: 'cfg', src: '2627T1 Midterm P1.9', q: 'A variable A may be nullable even if there is no production A → λ for that particular variable.', ans: true, why: 'True。可空性会传递：如 A → B 且 B → λ，则 A ⇒ B ⇒ λ，A 也是可空变量（nullable）。' },
      { cat: 'fa', src: '2627T1 Midterm P1.10', q: 'The regular expression (0 + 10)* denotes the set of all binary strings that contain no substring 11.', ans: false, why: 'False。漏了以 1 结尾的合法串（如 "1"、"01" 不含 11 但不能被 (0+10)* 生成）；正确应为 (0 + 10)*(λ + 1)。' },
      // Post-Midterm High-Frequency Traps (Lec 6 - Lec 10)
      { cat: 'cfg', src: 'Lec 6 / Tut 8 高频', q: 'When removing useless symbols from a CFG, removing unreachable symbols first and non-generating symbols second always yields the same simplified grammar.', ans: false, why: 'False！顺序绝不可颠倒：必须「先消非生成（G），后消不可达（R）」。若反过来，删掉非生成规则后可能新产生不可达变量！' },
      { cat: 'cfg', src: 'Lec 6 / HW4 Q2', q: 'In Chomsky Normal Form (CNF), deriving a string of length n ≥ 1 always takes exactly 2n − 1 derivation steps.', ans: true, why: 'True。生成长 n 的串恰好使用 n−1 次 A → BC（产生 n 个变量）和 n 次 A → a（替换为 n 个终结符），总计 2n − 1 步。' },
      { cat: 'cfg', src: 'Lec 7 / HW4 Q3', q: 'A PDA with transitions δ(q₀, a, z) = {(q₀, Az)} and δ(q₀, λ, A) = {(q₁, λ)} is non-deterministic because it has a λ-transition.', ans: false, why: 'False！DPDA 允许存在 λ-转移，只要同一 (状态, 栈顶) 下不与字符转移冲突即可。这里栈顶分别是 z 和 A，互不冲突，故仍是 DPDA！' },
      { cat: 'cfg', src: 'Lec 7 核心定理', q: 'Deterministic PDAs (DPDAs) and Nondeterministic PDAs (NPDAs) recognize the exact same class of languages.', ans: false, why: 'False！与 FA 和 TM 不同，NPDA 严格强于 DPDA（DCFL ⊊ CFL）。经典反例：偶数长回文 {wwᴿ : w ∈ {a,b}*} 只能由 NPDA 识别，无 DPDA。' },
      { cat: 'cfg', src: 'Lec 7 接受定义', q: 'For a PDA using acceptance by final state, the stack must be empty when the machine reaches a final state.', ans: false, why: 'False！终态接受只要求“输入串全部读完且停在 q_f ∈ F”，对栈中残留内容不做要求。' },
      { cat: 'cfl', src: 'Lec 8 泵引理陷阱', q: 'If a CFG contains a non-linear production such as S → SS, then the language L(G) cannot be a linear language.', ans: false, why: 'False！语言是线性语言只要“存在至少一个”等价线性文法即可，不能凭给定文法是非线性就否定，必须用线性泵引理 PL II（|uvyz| ≤ m）反证！' },
      { cat: 'cfl', src: 'Lec 8 闭包核心', q: 'Context-free languages are closed under intersection and complementation.', ans: false, why: 'False！CFL 对交和补均不封闭（反例：{aⁿbⁿcᵐ} ∩ {aᵐbⁿcⁿ} = {aⁿbⁿcⁿ} ∉ CFL）。但 CFL 对「与正则语言求交 L ∩ R」封闭（Regular Closure）！' },
      { cat: 'cfl', src: 'Lec 8 乘积自动机', q: 'In the product automaton M = M₁(NPDA) × M₂(DFA) for L₁ ∩ R, when M₁ takes a λ-transition, M₂ must also advance by reading a symbol.', ans: false, why: 'False！M₁ 走 λ-转移时没有消耗任何输入字符，因此 DFA 组件 M₂ 必须保持原状态不变：((q, p), λ, b) → ((q′, p), c)。' },
      { cat: 'cfl', src: 'Lec 8 判定算法', q: 'To test whether L(G) is infinite, it suffices to draw the variable dependency graph directly on the original CFG G and check for directed cycles.', ans: false, why: 'False！必须先消除无用符号、λ-产生式与单位产生式！否则不可达环、无终结出口死环或 A → B → A 单位环都会导致误判。' },
      { cat: 'tm', src: 'Lec 9 图灵机铁律', q: 'In our standard Turing machine model, a final (accepting) state may have outgoing transitions if needed.', ans: false, why: 'False！Lec 9 P25 明确规定：终态 F 绝不允许有任何出边（进入终态即立刻停机接受）；且单带标准 TM 方向只有 L/R，无 Stay(S)。' },
      { cat: 'tm', src: 'Lec 9 拒绝机制', q: 'A Turing machine rejects an input string w if and only if it halts in a non-accepting state.', ans: false, why: 'False！TM 拒绝有两种方式：① 停机在非终态；② 进入死循环（Infinite Loop）永不停机！' },
      { cat: 'tm', src: 'Lec 10 变体等价', q: 'Nondeterministic Turing machines (NTMs) recognize strictly more languages than deterministic single-tape Turing machines (DTMs).', ans: false, why: 'False！NTM ≡ DTM（识别同一类语言：递归可枚举语言），DTM 可通过广度优先搜索（BFS）模拟所有非确定性分支，只是速度慢指数倍。' },
      { cat: 'tm', src: 'Lec 10 可数性', q: 'The set of all finite strings Σ* over a finite alphabet Σ can be enumerated in pure lexicographical order (a, aa, aaa, ...).', ans: false, why: 'False！纯字典序会永远卡在 a, aa, aaa... 永远到不了 b；必须用规范序（Proper Order）：先按长度递增，同长度再按字典序！' },
      { cat: 'tm', src: 'Lec 10 对角线法', q: 'Because the set of all Turing machines is countable while the set of all languages 2^(Σ*) is uncountable, there exist languages that no Turing machine can accept.', ans: true, why: 'True！每台 TM 可编码为有限长 0/1 串故可数，而 Σ* 的幂集（所有语言集合）由康托尔对角线法证得不可数 ⇒ 存在大量无算法可识别的语言。' },
    ];

    let cat = 'all', idx = 0, stats = { right: 0, wrong: 0 };
    const filtered = () => cat === 'all' ? BANK : BANK.filter(x => x.cat === cat);

    host.innerHTML = `
      <div class="viz-box">
        <div class="viz-head">
          <div>
            <div class="viz-title">⚡ 高频 T/F + 一句话理由「闪电刷题机」（共 ${BANK.length} 题 · 含 2627T1 期中全 10 题）</div>
            <div class="viz-sub">每题先自己心想 True/False + 反例或定理依据，再点按钮验证</div>
          </div>
          <span class="badge ok" id="tf-score">战绩：0 对 / 0 错</span>
        </div>
        <div class="viz-controls">
          <strong>专题筛选：</strong>
          <button class="viz-btn active" data-cat="all">全部 (${BANK.length})</button>
          <button class="viz-btn" data-cat="fa">FA 与正则</button>
          <button class="viz-btn" data-cat="cfg">CFG 与 PDA</button>
          <button class="viz-btn" data-cat="cfl">CFL 性质</button>
          <button class="viz-btn" data-cat="tm">图灵机与可数性</button>
          <button class="viz-btn" id="tf-rand" style="margin-left:auto">🎲 随机抽一题</button>
        </div>
        <div class="flash-card">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px">
            <span class="q-src" id="tf-src"></span>
            <span style="color:var(--muted)" id="tf-pos"></span>
          </div>
          <div class="flash-q" id="tf-q"></div>
          <div class="viz-controls">
            <button class="viz-btn primary" id="tf-true">✔ 判断为 True</button>
            <button class="viz-btn" id="tf-false" style="border-color:var(--danger);color:var(--danger)">✘ 判断为 False</button>
            <button class="viz-btn" id="tf-prev">← 上一题</button>
            <button class="viz-btn" id="tf-next">下一题 →</button>
          </div>
          <div class="flash-ans" id="tf-ans"></div>
        </div>
      </div>`;

    function render() {
      const list = filtered();
      if (idx >= list.length) idx = 0;
      const item = list[idx];
      host.querySelector('#tf-src').textContent = item.src;
      host.querySelector('#tf-pos').textContent = `第 ${idx + 1} / ${list.length} 题`;
      host.querySelector('#tf-q').textContent = item.q;
      const ansEl = host.querySelector('#tf-ans');
      ansEl.className = 'flash-ans';
      ansEl.innerHTML = '';
      host.querySelector('#tf-score').textContent = `战绩：${stats.right} 对 / ${stats.wrong} 错`;
    }

    function answer(guess) {
      const item = filtered()[idx];
      const ok = guess === item.ans;
      if (ok) stats.right++; else stats.wrong++;
      const ansEl = host.querySelector('#tf-ans');
      ansEl.className = 'flash-ans show ' + (ok ? '' : 'wrong');
      ansEl.innerHTML = `<strong>${ok ? '✅ 答对了！' : '❌ 踩坑了！正确答案：' + (item.ans ? 'True' : 'False')}</strong><br>${esc(item.why)}`;
      host.querySelector('#tf-score').textContent = `战绩：${stats.right} 对 / ${stats.wrong} 错`;
    }

    host.querySelectorAll('[data-cat]').forEach(btn => {
      btn.onclick = () => {
        cat = btn.dataset.cat; idx = 0;
        host.querySelectorAll('[data-cat]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        render();
      };
    });
    host.querySelector('#tf-true').onclick = () => answer(true);
    host.querySelector('#tf-false').onclick = () => answer(false);
    host.querySelector('#tf-prev').onclick = () => { const l = filtered().length; idx = (idx - 1 + l) % l; render(); };
    host.querySelector('#tf-next').onclick = () => { const l = filtered().length; idx = (idx + 1) % l; render(); };
    host.querySelector('#tf-rand').onclick = () => { const l = filtered().length; idx = Math.floor(Math.random() * l); render(); };
    render();
  },

  // =========================================================================
  // 1A. M01: Real-Time NFA → DFA Subset Construction Engine (Bilibili Table + Graph)
  // =========================================================================
  'subset-stepper'(host) {
    const PRESETS = {
      bili: {
        name: '① 入门：B站例题 0(0|1)*',
        alpha: ['0', '1'],
        start: 'X',
        accept: ['Y'],
        pos: { X: [75, 115], A: [185, 115], B: [295, 115], Y: [405, 115] },
        sample: '010',
        trans: [
          { from: 'X', to: 'A', label: '0' },
          { from: 'A', to: 'B', label: 'λ' },
          { from: 'B', to: 'B', label: '0' },
          { from: 'B', to: 'B', label: '1' },
          { from: 'B', to: 'Y', label: 'λ' }
        ],
        tip: '推荐第一遍先看这题（对应 BV1ziEuzsE54 原题）：X 买票过 0 到 A 后，顺着 A—λ→B—λ→Y 一口气免费滑成 {A,B,Y}；而 X 没有 1 出边，在 CSCI3130 里要补死状态 ∅（视频里简写成短横线 -）。'
      },
      quiz2q3: {
        name: '② 进阶：Quiz 2 Q3（初态带 λ）',
        alpha: ['a', 'b'],
        start: 's',
        accept: ['v'],
        pos: { s: [90, 115], u: [235, 115], v: [380, 115] },
        sample: 'aab',
        trans: [
          { from: 's', to: 'u', label: 'λ' },
          { from: 's', to: 'u', label: 'a' },
          { from: 'u', to: 'u', label: 'a' },
          { from: 'u', to: 'v', label: 'b' },
          { from: 'v', to: 'v', label: 'a' }
        ],
        tip: '初态高频坑：起点 s 出门就有一条 λ 边连到 u，所以第 1 行初态大括号一上来就是 {s, u}（绝不能只写 {s}）；另外 {v} 读 b 无路可走，会生成死状态 ∅！'
      },
      hw2q3: {
        name: '③ 考题：HW2 Q3（λ 回环纠错）',
        alpha: ['a', 'b'],
        start: 'q0',
        accept: ['q3'],
        pos: { q0: [75, 70], q1: [195, 70], q2: [315, 70], q3: [405, 165] },
        sample: 'aba',
        trans: [
          { from: 'q0', to: 'q1', label: 'a' },
          { from: 'q1', to: 'q2', label: 'b' },
          { from: 'q2', to: 'q3', label: 'a' },
          { from: 'q2', to: 'q0', label: 'λ' },
          { from: 'q3', to: 'q3', label: 'a' },
          { from: 'q3', to: 'q3', label: 'b' }
        ],
        tip: '40 分大题看点：注意往回指的 λ 边 q₂—λ→q₀！当 D={q₁,q₃} 读 b 时，买票落到 {q₂,q₃}，再顺着 q₂—λ→q₀ 免费滑出 q₀，膨胀成 F={q₀,q₂,q₃}（原题学生就是漏滑这条 λ 错写成了 C）！'
      },
      mid11: {
        name: '④ 真题：2011 Mid A1（双终态）',
        alpha: ['a', 'b'],
        start: 'q0',
        accept: ['q0', 'q1'],
        pos: { q0: [140, 115], q1: [330, 115] },
        sample: 'aab',
        trans: [
          { from: 'q0', to: 'q0', label: 'a' },
          { from: 'q0', to: 'q1', label: 'λ' },
          { from: 'q1', to: 'q1', label: 'b' }
        ],
        tip: '注意 q₀ 和 q₁ 都是原终态！初态滑 λ 得 {q₀,q₁}，读 a 回 {q₀,q₁}、读 b 到 {q₁}，{q₁} 读 a 掉进 ∅。产物可以直接拿去下方 2.2 验证它已经是最简 DFA！'
      }
    };

    function compileSubset(nfa) {
      const states = [...new Set([nfa.start, ...nfa.trans.flatMap(t => [t.from, t.to]), ...nfa.accept])];
      const fmt = arr => arr.length ? '{' + arr.join(',') + '}' : '∅';
      const sortSet = s => [...s].sort((a, b) => states.indexOf(a) - states.indexOf(b));

      function closureWithEdges(seed) {
        const res = new Set(seed), queue = [...seed], edges = [];
        while (queue.length) {
          const u = queue.shift();
          for (const t of nfa.trans) {
            if (t.from === u && t.label === 'λ') {
              edges.push({ from: u, to: t.to, kind: 'lam' });
              if (!res.has(t.to)) { res.add(t.to); queue.push(t.to); }
            }
          }
        }
        return { set: sortSet(res), edges };
      }

      function moveWithEdges(seed, sym) {
        const res = new Set(), edges = [];
        for (const u of seed) {
          for (const t of nfa.trans) {
            if (t.from === u && t.label === sym) {
              res.add(t.to);
              edges.push({ from: u, to: t.to, kind: 'move' });
            }
          }
        }
        return { set: sortSet(res), edges };
      }

      const initC = closureWithEdges([nfa.start]);
      const namePool = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
      const subsetMap = new Map(); // key -> { name, members, row: {}, isAcc }
      const queue = [];
      let letterIdx = 0;

      function ensureSubset(members) {
        const k = fmt(members);
        if (!subsetMap.has(k)) {
          const isFirst = subsetMap.size === 0;
          const name = members.length === 0 ? '∅' : (namePool[letterIdx++] || 'S' + letterIdx);
          const isAcc = members.some(m => nfa.accept.includes(m));
          const obj = { key: k, name, members, row: {}, isAcc, isStart: isFirst };
          subsetMap.set(k, obj);
          queue.push(obj);
          return { obj, created: true };
        }
        return { obj: subsetMap.get(k), created: false };
      }

      ensureSubset(initC.set);

      const steps = [];
      const snapshotRows = () => [...subsetMap.values()].map(s => ({
        key: s.key, name: s.name, isAcc: s.isAcc, isStart: s.isStart, row: { ...s.row }
      }));

      const initSlipped = initC.set.filter(x => x !== nfa.start);
      const initObj = subsetMap.get(fmt(initC.set));
      steps.push({
        guideIdx: 0,
        phase: '第 1 步 · 找初态大括号',
        curKey: fmt(initC.set),
        curSym: null,
        hiStates: initC.set,
        hiNew: [nfa.start],
        hiEdges: initC.edges,
        rows: snapshotRows(),
        dfaNodes: [initObj],
        dfaEdges: [],
        breakdown: initC.edges.length
          ? `<span class="chip hi">原起点 ${esc(nfa.start)} 顺 λ 免费滑到 ${esc(initSlipped.join(','))} → 第 1 行初态 = ${esc(fmt(initC.set))}</span>`
          : `<span class="chip">原起点 ${esc(nfa.start)} 出门无 λ 边 → 第 1 行初态 = ${esc(fmt(initC.set))}</span>`,
        note: initC.edges.length
          ? `<b>【怎么找第 1 行初态？】</b>先不读任何字母，从原初态 <code>${esc(nfa.start)}</code> 出发看有没有免费 <code>λ</code> 滑梯：沿绿线能免费滑到 <code>${esc(initSlipped.join(', '))}</code>，必须全打包进第 1 行！所以 DFA 初态大括号是 <b><code>${esc(fmt(initC.set))}</code></b>（暂记编号 <code>${esc(initObj.name)}</code>${initObj.isAcc ? '，已含原终态→标 * 画双圈' : ''}）。`
          : `<b>【怎么找第 1 行初态？】</b>先不读任何字母，看原初态 <code>${esc(nfa.start)}</code> 出门有没有 <code>λ</code> 边：这里出门必须交条件才能走（没有 <code>λ</code> 边可滑），所以第 1 行初态大括号就是 <b><code>${esc(fmt(initC.set))}</code></b>（暂记编号 <code>${esc(initObj.name)}</code>${initObj.isAcc ? '，已含原终态→标 * 画双圈' : ''}）。`
      });

      const dfaEdgesAll = [];
      for (let qi = 0; qi < queue.length; qi++) {
        const S = queue[qi];
        for (const sym of nfa.alpha) {
          const mv = moveWithEdges(S.members, sym);
          const cl = closureWithEdges(mv.set);
          const { obj: target, created } = ensureSubset(cl.set);
          S.row[sym] = { key: target.key, name: target.name };
          dfaEdgesAll.push({ from: S.name, to: target.name, label: sym, fromKey: S.key, toKey: target.key });
          const allEdges = [...mv.edges, ...cl.edges];
          const clStr = fmt(cl.set);
          const mvStr = fmt(mv.set);
          const slippedAll = cl.set.filter(x => !mv.set.includes(x));

          // Build per-state visual chips: blue = move, green = λ slip, gray = dead
          const perStateChips = S.members.length === 0
            ? `<span class="chip">∅ 无任何成员 → 永远停在死状态 ∅</span>`
            : S.members.map(m => {
                const outs = nfa.trans.filter(t => t.from === m && t.label === sym).map(t => t.to);
                if (!outs.length) return `<span class="chip" style="opacity:.65;text-decoration:line-through">${esc(m)} (无 ${esc(sym)} 边·作废)</span>`;
                const reach = closureWithEdges(outs).set;
                const slipped = reach.filter(x => !outs.includes(x));
                const slipTxt = slipped.length ? ` <span style="color:#0f766e">→λ→ ${esc(slipped.join(','))}</span>` : '';
                return `<span class="chip" style="background:#eef4fb;border-color:#9bbbe3;color:#1e3a5f">${esc(m)} —${esc(sym)}→ ${esc(outs.join(','))}${slipTxt}</span>`;
              }).join('');

          const actionChip = created
            ? `<span class="chip new">🆕 左列没见过 → 抄到最左列排队，记为 ${esc(target.name)}${target.isAcc ? '（含原终态→标 * 双圈）' : ''}</span>`
            : `<span class="chip hi">✔ ${esc(clStr)} 左列已有（就是 ${esc(target.name)}），直接复用</span>`;

          // Build plain-Chinese step-by-step narration specific to this exact cell
          let stepNote = '';
          if (S.members.length === 0) {
            stepNote = `<b>【正在填：死状态 <code>∅</code> 读 <code>${esc(sym)}</code>】</b>空集 <code>∅</code> 里一个 NFA 状态都没有，遇到任何字母都出不去 ⇒ 永远锁死回 <b><code>∅</code></b>（CSCI3130 要求 DFA 每个状态补齐全部出边，因此要画自环）。`;
          } else {
            const activeDesc = [];
            const deadList = [];
            S.members.forEach(m => {
              const outs = nfa.trans.filter(t => t.from === m && t.label === sym).map(t => t.to);
              if (outs.length) activeDesc.push(`<code>${esc(m)}</code> —${esc(sym)}→ <code>${esc(outs.join(','))}</code>`);
              else deadList.push(`<code>${esc(m)}</code>`);
            });
            const beat1 = mv.set.length === 0
              ? `大括号 <code>${esc(S.key)}</code> 里没有任何点有 <code>${esc(sym)}</code> 出边，全员作废 ⇒ 落点为空集 <b><code>∅</code></b>。`
              : `${activeDesc.join('；')}${deadList.length ? `（${deadList.join('、')} 无 <code>${esc(sym)}</code> 边直接作废）` : ''} ⇒ 买票落点为 <code>${esc(mvStr)}</code>。`;
            const beat2 = mv.set.length === 0
              ? `落点为空，无需滑 <code>λ</code> ⇒ 本格填 <b><code>∅</code></b>。`
              : (slippedAll.length
                ? `从落点 <code>${esc(mvStr)}</code> 顺绿色虚线免费滑出 <code>${esc(slippedAll.join(', '))}</code> ⇒ 合并得最终大括号 <b><code>${esc(clStr)}</code></b>！`
                : `落点 <code>${esc(mvStr)}</code> 后面没有新的 <code>λ</code> 边可滑 ⇒ 最终大括号就是 <b><code>${esc(clStr)}</code></b>。`);
            const beat3 = created
              ? `左列还没见过 <code>${esc(clStr)}</code> → <b>抄到最左列排队</b>，起名 <code>${esc(target.name)}</code>${target.isAcc ? '（因为里面含原终态，所以标 <code>*</code> 画双圈）' : ''}！`
              : `<code>${esc(clStr)}</code> 左列早就出现过（即 <code>${esc(target.name)}</code>），直接填进表格，不再重复抄到左列。`;
            stepNote = `<b>【正在填：状态 <code>${esc(S.name)} = ${esc(S.key)}</code> 读入 <code>${esc(sym)}</code>】</b><br>
              ① <b>买票走实边（蓝线）</b>：${beat1}<br>
              ② <b>免费滑 <code>λ</code> 滑梯（绿线）</b>：${beat2}<br>
              ③ <b>要不要抄到左列？</b>：${beat3}`;
          }

          steps.push({
            guideIdx: 1,
            phase: `第 2 步 · 填 ${S.name} 读「${sym}」`,
            curKey: S.key,
            curSym: sym,
            hiStates: cl.set,
            hiNew: S.members,
            hiEdges: allEdges,
            rows: snapshotRows(),
            dfaNodes: [...subsetMap.values()],
            dfaEdges: [...dfaEdgesAll],
            breakdown: perStateChips + actionChip,
            note: stepNote
          });
        }
      }

      const allFinal = [...subsetMap.values()];
      const accNames = allFinal.filter(x => x.isAcc).map(x => `${x.name}=${x.key}`);
      const mapSummary = allFinal.map(x => `${x.key}→${x.name}`).join('，');
      steps.push({
        guideIdx: 2,
        phase: '第 3 步 · 连连看更名 & 画双圈',
        curKey: null,
        curSym: null,
        hiStates: [],
        hiNew: [],
        hiEdges: [],
        rows: snapshotRows(),
        dfaNodes: allFinal,
        dfaEdges: [...dfaEdgesAll],
        renamed: true,
        breakdown: `<span class="chip hi">左列共收敛出 ${subsetMap.size} 个状态</span><span class="chip new">全表按连连看替换成短编号</span><span class="chip hi">含原终态 {${esc(nfa.accept.join(','))}} 的全画 * 双圈</span>`,
        note: `<b>【画表结束 → 更名画图！】</b>左列所有大括号都算完了，再也没冒出新集合，算法终止！<br>
          • <b>连连看更名</b>：${esc(mapSummary)}，把表里相同的大括号全换成短编号。<br>
          • <b>标双圈终态</b>：凡是包含任意原终态 <code>{${esc(nfa.accept.join(','))}}</code> 的状态（即 <b>${accNames.length ? esc(accNames.join('、')) : '无'}</b>）全部画双圈，照表连线即得右上方的完整等价 DFA！`
      });

      return { states, nfa, steps, subsetMap, dfaEdgesAll, closureOf: (arr) => closureWithEdges(arr).set, moveOf: (arr, s) => moveWithEdges(arr, s).set };
    }

    let pKey = 'bili', customNfa = null, step = 0;

    host.innerHTML = `
      <div class="viz-box">
        <div class="viz-head">
          <div>
            <div class="viz-title">交互教程 1A：NFA → DFA 子集构造（图 + 表同步演练）</div>
            <div class="viz-sub">不用死背公式，点「下一步」看图上蓝线（过条件）+ 绿虚线（免费 λ 路）怎么一步步填满下面这张表</div>
          </div>
          <span class="badge" id="sub-prog"></span>
        </div>
        <div class="guide-bar" id="sub-guide">
          <div class="guide-step" data-gs="0"><b>① 找初态大括号</b>从起点出发，沿免费 <code>λ</code> 通道顺路拉进来（遇条件就停）</div>
          <div class="guide-step" data-gs="1"><b>② 填右格 + 抄到左边</b>先过条件（蓝线）再拉 <code>λ</code>（绿线），新大括号抄进左列</div>
          <div class="guide-step" data-gs="2"><b>③ 连连看更名 &amp; 双圈</b>把相同大括号全换成新编号；含原终点全画双圈（空位补 ∅）</div>
        </div>
        <div class="viz-controls">
          ${Object.keys(PRESETS).map(k => `<button class="viz-btn ${k===pKey?'active':''}" data-p="${k}">${esc(PRESETS[k].name)}</button>`).join('')}
          <button class="viz-btn" id="sub-toggle-custom">✏️ 自定义 NFA</button>
        </div>
        <div class="fa-custom-box" id="sub-custom-box" style="display:none">
          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:6px">
            <label>字母表(逗号)：<input class="viz-input" id="cn-alpha" value="a,b" style="width:80px"></label>
            <label>初态：<input class="viz-input" id="cn-start" value="q0" style="width:60px"></label>
            <label>终态(逗号)：<input class="viz-input" id="cn-acc" value="q2" style="width:90px"></label>
            <button class="viz-btn primary" id="cn-run">▶ 编译并运行子集构造</button>
          </div>
          <textarea id="cn-edges" rows="3" placeholder="每行一条边，用 λ 或 eps 表示空转移">q0, a -> q0
q0, λ -> q1
q1, b -> q2</textarea>
        </div>
        <div class="viz-controls">
          <button class="viz-btn" id="sub-reset">⏮ 回到第 0 步</button>
          <button class="viz-btn" id="sub-prev">← 上一步</button>
          <button class="viz-btn primary" id="sub-next">下一步 →</button>
          <button class="viz-btn" id="sub-end">⏭ 直接看结果</button>
          <span style="margin-left:auto;display:flex;gap:5px;align-items:center">
            <input class="viz-input" id="sub-test-str" value="${esc(PRESETS[pKey].sample || '')}" placeholder="输入测试串" style="width:100px">
            <button class="viz-btn" id="sub-test-btn">▶ 双机对比跑串</button>
          </span>
        </div>
        <div class="viz-stage" id="sub-stage"></div>
        <div class="viz-explain" id="sub-note"></div>
        <div class="viz-explain" id="sub-trace" style="display:none;margin-top:8px"></div>
      </div>`;

    let compiled = compileSubset(PRESETS[pKey]);

    function render() {
      const S = compiled.steps[step];
      const nfa = compiled.nfa;
      host.querySelector('#sub-prog').textContent = `${S.phase} (${step + 1}/${compiled.steps.length})`;
      host.querySelectorAll('#sub-guide .guide-step').forEach(el => {
        el.classList.toggle('on', +el.dataset.gs === S.guideIdx);
      });
      host.querySelector('#sub-prev').disabled = step === 0;
      host.querySelector('#sub-next').disabled = step === compiled.steps.length - 1;

      const nfaSvg = renderAutomatonSVG({
        states: compiled.states,
        start: nfa.start,
        accept: nfa.accept,
        transitions: nfa.trans,
        pos: nfa.pos || {},
        hiStates: S.hiStates,
        hiNew: S.hiNew,
        hiEdges: S.hiEdges,
        title: '原 λ-NFA（橙圈=当前展开集 S；蓝线=move；绿线=λ-closure）'
      });

      const dfaNodes = S.dfaNodes.map(x => x.name);
      const dfaAcc = S.dfaNodes.filter(x => x.isAcc).map(x => x.name);
      const dfaTrans = S.dfaEdges.map(e => ({ from: e.from, to: e.to, label: e.label }));
      const curDfaName = S.curKey && compiled.subsetMap.get(S.curKey) ? [compiled.subsetMap.get(S.curKey).name] : [];
      const dfaSvg = renderAutomatonSVG({
        states: dfaNodes,
        start: S.dfaNodes[0].name,
        accept: dfaAcc,
        transitions: dfaTrans,
        hiNew: curDfaName,
        title: '正在长出的等价 DFA（双圈=含原终态）'
      });

      const alphaHeaders = nfa.alpha.map(a => `<th>读 <code>${esc(a)}</code> 去哪</th>`).join('');
      const rowsHtml = S.rows.map(r => {
        const isCur = r.key === S.curKey;
        const cells = nfa.alpha.map(a => {
          const t = r.row[a];
          const isCellHi = isCur && S.curSym === a;
          if (!t) return `<td class="${isCellHi ? 'cell-new' : ''}">…</td>`;
          const val = S.renamed ? `<b>${esc(t.name)}</b>` : `${esc(t.key)} <span style="color:#647069">(${esc(t.name)})</span>`;
          return `<td class="${isCellHi ? 'cell-hi' : ''}">${val}</td>`;
        }).join('');
        const prefix = (r.isStart ? '→ ' : '') + (r.isAcc ? '* ' : '');
        return `<tr class="${isCur ? 'row-cur' : ''}">
          <td><code>${prefix}${esc(r.name)}</code></td>
          <td><code>${esc(r.key)}</code></td>
          ${cells}
          <td>${r.isAcc ? '<span class="chip hi">是（画双圈）</span>' : '否'}</td>
        </tr>`;
      }).join('');

      host.querySelector('#sub-stage').innerHTML = `
        <div class="trace-chips" style="margin:0 0 8px;font-size:11.5px">
          <span class="chip new">🟠 橙圈 = 当前正在看的状态</span>
          <span class="chip" style="background:#eef4fb;border-color:#9bbbe3;color:#1d4ed8">🔵 蓝线 = 第1拍：买票走实边 (move)</span>
          <span class="chip hi">🟢 绿线 = 第2拍：免费滑 λ (closure)</span>
          <span class="chip" style="background:#eef8f2;border-color:#72b88b;color:#2f7d4d">◎ 双圈 = 含原终态</span>
        </div>
        <div class="viz-grid-2" style="margin-bottom:10px">
          <div class="fa-panel">
            <div class="fa-panel-title"><span>① 原 λ-NFA（跟着蓝线买票、绿线滑 λ）</span></div>
            <div class="fa-svg-wrap">${nfaSvg}</div>
          </div>
          <div class="fa-panel">
            <div class="fa-panel-title"><span>② 正在长出的等价 DFA（双圈 = 含原终态）</span></div>
            <div class="fa-svg-wrap">${dfaSvg}</div>
          </div>
        </div>
        <div class="fa-panel">
          <div class="fa-panel-title"><span>③ 同步填表区（出现新大括号就抄到左列排队 → 最后更名）</span></div>
          <div class="trace-chips" style="margin-bottom:8px">${S.breakdown || ''}</div>
          <table class="fa-tbl">
            <thead><tr><th>暂定编号</th><th>NFA 状态大括号</th>${alphaHeaders}<th>含原终态?</th></tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
          <div style="font-size:12px;color:var(--muted);margin-top:8px">
            <b>本题看点：</b>${esc(nfa.tip || '所有格均按「先过条件、再顺 λ 滑到底」算出；无路可走的空位补为死状态 ∅。')}
          </div>
        </div>`;

      host.querySelector('#sub-note').innerHTML = S.note;
    }

    function runStringTest() {
      const w = host.querySelector('#sub-test-str').value.trim();
      const nfa = compiled.nfa;
      const fmt = a => a.length ? '{' + a.join(',') + '}' : '∅';
      let nfaCur = compiled.closureOf([nfa.start]);
      let dfaCur = compiled.subsetMap.get(fmt(nfaCur));
      const nfaPath = [fmt(nfaCur)];
      const dfaPath = [dfaCur.name];
      let valid = true;
      for (const ch of w) {
        if (!nfa.alpha.includes(ch)) { valid = false; break; }
        nfaCur = compiled.closureOf(compiled.moveOf(nfaCur, ch));
        nfaPath.push(fmt(nfaCur));
        const nxtKey = dfaCur.row[ch].key;
        dfaCur = compiled.subsetMap.get(nxtKey);
        dfaPath.push(dfaCur.name);
      }
      const el = host.querySelector('#sub-trace');
      el.style.display = 'block';
      if (!valid) {
        el.className = 'viz-explain warn';
        el.innerHTML = `输入串含字母表 <code>{${esc(nfa.alpha.join(','))}}</code> 之外的字符，请检查！`;
        return;
      }
      const nfaAcc = nfaCur.some(s => nfa.accept.includes(s));
      const dfaAcc = dfaCur.isAcc;
      el.className = 'viz-explain ' + (nfaAcc ? 'ok' : 'warn');
      el.innerHTML = `<b>串 "${esc(w || 'λ')}" 双机轨迹对照：</b><br>
        • <b>NFA 活跃子集轨迹</b>：<code>${esc(nfaPath.join(' → '))}</code> ⇒ ${nfaAcc ? '<span class="chip hi">ACCEPT (含终态)</span>' : '<span class="chip bad">REJECT</span>'}<br>
        • <b>等价 DFA 状态轨迹</b>：<code>${esc(dfaPath.join(' → '))}</code> ⇒ ${dfaAcc ? '<span class="chip hi">ACCEPT (*终态)</span>' : '<span class="chip bad">REJECT</span>'}`;
    }

    host.querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
      pKey = b.dataset.p; customNfa = null; step = 0;
      host.querySelectorAll('[data-p]').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      compiled = compileSubset(PRESETS[pKey]);
      host.querySelector('#sub-test-str').value = PRESETS[pKey].sample || '';
      host.querySelector('#sub-trace').style.display = 'none';
      render();
    });
    host.querySelector('#sub-toggle-custom').onclick = () => {
      const box = host.querySelector('#sub-custom-box');
      box.style.display = box.style.display === 'none' ? 'block' : 'none';
    };
    host.querySelector('#cn-run').onclick = () => {
      const alpha = host.querySelector('#cn-alpha').value.split(',').map(s => s.trim()).filter(Boolean);
      const start = host.querySelector('#cn-start').value.trim() || 'q0';
      const accept = host.querySelector('#cn-acc').value.split(',').map(s => s.trim()).filter(Boolean);
      const trans = [];
      host.querySelector('#cn-edges').value.split(/\r?\n/).forEach(line => {
        const m = line.trim().match(/^([^,\s]+)\s*,\s*([^-\s>]+)\s*->\s*(.+)$/);
        if (m) {
          const sym = (m[2] === 'eps' || m[2] === 'ε' || m[2] === 'lambda') ? 'λ' : m[2];
          m[3].split(',').map(s => s.trim()).filter(Boolean).forEach(to => {
            trans.push({ from: m[1], to, label: sym });
          });
        }
      });
      customNfa = { name: '自定义 NFA', alpha: alpha.length ? alpha : ['a', 'b'], start, accept, trans, sample: '' };
      host.querySelectorAll('[data-p]').forEach(x => x.classList.remove('active'));
      compiled = compileSubset(customNfa);
      step = 0;
      host.querySelector('#sub-trace').style.display = 'none';
      render();
    };
    host.querySelector('#sub-reset').onclick = () => { step = 0; render(); };
    host.querySelector('#sub-prev').onclick = () => { if (step > 0) { step--; render(); } };
    host.querySelector('#sub-next').onclick = () => { if (step < compiled.steps.length - 1) { step++; render(); } };
    host.querySelector('#sub-end').onclick = () => { step = compiled.steps.length - 1; render(); };
    host.querySelector('#sub-test-btn').onclick = runStringTest;
    render();
  },

  // =========================================================================
  // 1B. M01: Real-Time DFA Minimization Engine (Partition + Small-Label Cover + Witness)
  // =========================================================================
  'dfa-minimizer'(host) {
    const PRESETS = {
      bili_01: {
        name: '① 入门：承接 2.1 的 0(0|1)*（3态→2态）',
        alpha: ['0', '1'],
        start: '0',
        accept: ['1', '2'],
        pos: { '0': [75, 115], '1': [220, 75], '2': [365, 75], 'T': [220, 175] },
        trans: {
          '0': { '0': '1' },
          '1': { '0': '2', '1': '2' },
          '2': { '0': '2', '1': '2' }
        },
        tip: '直接承接上方 2.1 的 0(0|1)* 产物（0={X}, 1={A,B,Y}, 2={B,Y}，缺边已自动补死状态 T=∅）：终态组 {1, 2} 读 0 和 1 都落回自己组，完全等价 → 直接「小标 1 覆盖大标 2」！'
      },
      m1q6: {
        name: '② 讲义真题：M01 Q6（5态→4态）',
        alpha: ['a', 'b'],
        start: 'q0',
        accept: ['q4'],
        pos: { q0: [70, 75], q2: [70, 165], q1: [195, 115], q3: [305, 115], q4: [405, 115] },
        trans: {
          q0: { a: 'q1', b: 'q2' },
          q1: { a: 'q1', b: 'q3' },
          q2: { a: 'q1', b: 'q2' },
          q3: { a: 'q1', b: 'q4' },
          q4: { a: 'q1', b: 'q2' }
        },
        tip: 'CSCI3130 讲义经典题：第 1 轮只有 q₃ 读 b 进终态组 {q₄} 被拆出；第 2 轮只有 q₁ 读 b 进 {q₃} 被拆出；最终 q₀ 和 q₂ 无论读 a 还是 b 去向完全相同，合并！'
      },
      bili6: {
        name: '③ B站经典 6态→3态（BV1VcX1YsEq8）',
        alpha: ['a', 'b'],
        start: '0',
        accept: ['0', '1'],
        pos: { '0': [80, 70], '1': [80, 165], '2': [225, 70], '4': [225, 165], '3': [375, 70], '5': [375, 165] },
        trans: {
          '0': { a: '1', b: '2' },
          '1': { a: '1', b: '4' },
          '2': { a: '1', b: '3' },
          '3': { a: '3', b: '2' },
          '4': { a: '0', b: '5' },
          '5': { a: '5', b: '4' }
        },
        tip: '复刻 B 站高赞视频原题：终态组 {0,1} 读 a/b 均落同组不拆；非终态组 {2,3,4,5} 读 a 时 2,4 跳入终态组而 3,5 留在非终态组 ⇒ 一刀裂成 {2,4} 与 {3,5}！'
      },
      quiz2dfa: {
        name: '④ Quiz 2 Q3 产物（4态→3态）',
        alpha: ['a', 'b'],
        start: 'A',
        accept: ['C'],
        pos: { A: [75, 115], B: [195, 70], C: [330, 70], T: [265, 175] },
        trans: {
          A: { a: 'B', b: 'C' },
          B: { a: 'B', b: 'C' },
          C: { a: 'C', b: 'T' },
          T: { a: 'T', b: 'T' }
        },
        tip: '把 2.1 中 Quiz 2 Q3 算出来的 A={s,u}, B={u}, C={v}, T=∅ 接过来最小化：A 和 B 读 a 都去 B、读 b 都去 C，表行完全相同，直接小标 A 覆盖 B！'
      },
      mid11_dfa: {
        name: '⑤ 2011 Mid A1（证明已最简）',
        alpha: ['a', 'b'],
        start: 's0',
        accept: ['s0', 's1'],
        pos: { s0: [85, 115], s1: [240, 115], dead: [390, 115] },
        trans: {
          s0: { a: 's0', b: 's1' },
          s1: { a: 'dead', b: 's1' },
          dead: { a: 'dead', b: 'dead' }
        },
        tip: '考场常考“证明已最小”：非终态组仅 {dead}；终态组 {s₀,s₁} 读 a 时 s₀→s₀（终态组）而 s₁→dead（非终态组）立刻拆开！最后还会自动给出两两区分串 λ 与 a！'
      }
    };

    function compileMinimize(dfa) {
      const allDeclared = Object.keys(dfa.trans);
      // Step 0: BFS reachability + complete missing transitions with trap T
      const reachable = [];
      const seen = new Set([dfa.start]);
      const bfs = [dfa.start];
      while (bfs.length) {
        const u = bfs.shift();
        reachable.push(u);
        for (const sym of dfa.alpha) {
          const v = dfa.trans[u]?.[sym];
          if (v && !seen.has(v)) { seen.add(v); bfs.push(v); }
        }
      }
      const unreach = allDeclared.filter(s => !seen.has(s));
      let addedTrap = false;
      const trans = {};
      reachable.forEach(u => {
        trans[u] = {};
        dfa.alpha.forEach(sym => {
          const v = dfa.trans[u]?.[sym];
          if (v) trans[u][sym] = v;
          else { trans[u][sym] = 'T'; addedTrap = true; }
        });
      });
      if (addedTrap) {
        if (!reachable.includes('T')) reachable.push('T');
        trans['T'] = {};
        dfa.alpha.forEach(sym => { trans['T'][sym] = 'T'; });
      }
      const acceptSet = new Set(dfa.accept.filter(s => reachable.includes(s)));
      const origTransList = [];
      reachable.forEach(u => dfa.alpha.forEach(sym => origTransList.push({ from: u, to: trans[u][sym], label: sym })));

      const steps = [];
      const accGrp = reachable.filter(s => acceptSet.has(s));
      const nonGrp = reachable.filter(s => !acceptSet.has(s));
      let parts = [];
      if (nonGrp.length) parts.push(nonGrp);
      if (accGrp.length) parts.push(accGrp);

      // Pairwise distinguishing witnesses for any two states separated
      const witness = new Map(); // "u|v" -> shortest string
      const pairKey = (u, v) => u < v ? `${u}|${v}` : `${v}|${u}`;
      for (const a of accGrp) for (const b of nonGrp) witness.set(pairKey(a, b), 'λ');

      const cloneParts = ps => ps.map(g => [...g]);
      const findGroupIdx = (ps, st) => ps.findIndex(g => g.includes(st));

      steps.push({
        guideIdx: 0,
        title: '第 1 步 · 切两半（终态 vs 非终态）',
        parts: cloneParts(parts),
        focusGrp: -1,
        checkSym: null,
        checkRows: [],
        note: (unreach.length ? `先删废点 <code>${esc(unreach.join(', '))}</code>；` : '全部状态都走得到；') +
              (addedTrap ? `有缺边已自动补死状态 <code>T</code>；` : '') +
              `先一刀切两半：<b>终态集 ★</b>（双圈）和 <b>非终态集</b>。接下来记住口诀：<b>只和自己组里的人比！</b>`
      });

      let round = 1, changed = true;
      while (changed && round <= 10) {
        changed = false;
        const nextParts = [];
        for (let gi = 0; gi < parts.length; gi++) {
          const g = parts[gi];
          if (g.length <= 1) { nextParts.push(g); continue; }
          let splitDone = false;
          for (const sym of dfa.alpha) {
            const buckets = new Map();
            const rows = [];
            for (const st of g) {
              const tgt = trans[st][sym];
              const tgtGrpIdx = findGroupIdx(parts, tgt);
              const tgtGrpLabel = '{' + parts[tgtGrpIdx].join(',') + '}';
              rows.push({ st, sym, tgt, tgtGrpIdx, tgtGrpLabel });
              if (!buckets.has(tgtGrpIdx)) buckets.set(tgtGrpIdx, []);
              buckets.get(tgtGrpIdx).push(st);
            }
            if (buckets.size > 1) {
              // Record witnesses for newly separated pairs
              const bucketList = [...buckets.entries()];
              for (let i = 0; i < bucketList.length; i++) {
                for (let j = i + 1; j < bucketList.length; j++) {
                  const [g1Idx, list1] = bucketList[i];
                  const [g2Idx, list2] = bucketList[j];
                  const rep1 = parts[g1Idx][0], rep2 = parts[g2Idx][0];
                  const subW = witness.get(pairKey(rep1, rep2)) || '';
                  const fullW = subW === 'λ' ? sym : sym + subW;
                  for (const u of list1) for (const v of list2) {
                    if (!witness.has(pairKey(u, v))) witness.set(pairKey(u, v), fullW);
                  }
                }
              }
              const subGroups = [...buckets.values()];
              subGroups.forEach(sg => nextParts.push(sg));
              const splitDetail = [...buckets.entries()]
                .map(([tgIdx, list]) => `<code>{${esc(list.join(','))}}</code> 掉进组 <code>{${esc(parts[tgIdx].join(','))}}</code>`)
                .join('；而 ');
              steps.push({
                guideIdx: 1,
                title: `第 ${round} 轮 · 组 {${g.join(',')}} 读 '${sym}' → 💥 掉进不同色块，拆！`,
                parts: cloneParts(parts),
                focusGrp: gi,
                checkSym: sym,
                checkRows: rows,
                afterSplit: subGroups,
                note: `<b>【为什么要拆？】</b>同组 <code>{${esc(g.join(','))}}</code> 读入 <code>${esc(sym)}</code> 后分道扬镳了：${splitDetail}。<br>
                  掉进 <b>${buckets.size} 种不同颜色的现存组</b>，说明它们多读一步结局就不一样，不可能等价 ⇒ 立刻裂成 <b>${subGroups.map(x => '{' + esc(x.join(',')) + '}').join(' 与 ')}</b>！`
              });
              changed = true;
              splitDone = true;
              break;
            } else {
              steps.push({
                guideIdx: 1,
                title: `第 ${round} 轮 · 组 {${g.join(',')}} 读 '${sym}' → ✔ 全掉回同色块`,
                parts: cloneParts(parts),
                focusGrp: gi,
                checkSym: sym,
                checkRows: rows,
                note: `<b>【为什么暂时不拆？】</b>同组 <code>{${esc(g.join(','))}}</code> 里每个状态读入 <code>${esc(sym)}</code> 后，全都掉进了同一个现存颜色组 <code>${esc(rows[0].tgtGrpLabel)}</code>。<br>
                  单靠字母 <code>${esc(sym)}</code> 区分不开它们，暂时留在一起继续检查。`
              });
            }
          }
          if (!splitDone) nextParts.push(g);
        }
        parts = nextParts;
        round++;
      }

      // Build minimized DFA using "小标覆盖大标" (first element of each group is representative)
      const repOf = {};
      parts.forEach(g => g.forEach(st => { repOf[st] = g[0]; }));
      const reps = parts.map(g => g[0]);
      const minStart = repOf[dfa.start];
      const minAccept = reps.filter(r => acceptSet.has(r));
      const minTransList = [];
      reps.forEach(r => dfa.alpha.forEach(sym => {
        minTransList.push({ from: r, to: repOf[trans[r][sym]], label: sym });
      }));

      // Pairwise proof rows among final equivalence classes
      const proofRows = [];
      for (let i = 0; i < reps.length; i++) {
        for (let j = i + 1; j < reps.length; j++) {
          const u = reps[i], v = reps[j];
          proofRows.push({ u, v, w: witness.get(pairKey(u, v)) || '?' });
        }
      }

      steps.push({
        guideIdx: 2,
        title: `第 3 步 · 小标覆盖大标（剩 ${reps.length} 态）`,
        parts: cloneParts(parts),
        focusGrp: -1,
        checkSym: null,
        checkRows: [],
        done: true,
        note: `谁也拆不动了！每组留小号代表、删大号冗余行（<b>小标覆盖大标</b>），从 <b>${reachable.length} 态</b>合并成 <b>${reps.length} 态</b>（${parts.map(g => g.length > 1 ? `合并 {${esc(g.join(','))}}→${esc(g[0])}` : esc(g[0])).join('；')}）。`
      });

      return { dfa, reachable, acceptSet, trans, origTransList, reps, repOf, minStart, minAccept, minTransList, proofRows, steps };
    }

    let pKey = 'bili_01', step = 0;
    let compiled = compileMinimize(PRESETS[pKey]);

    host.innerHTML = `
      <div class="viz-box">
        <div class="viz-head">
          <div>
            <div class="viz-title">交互教程 1B：DFA 最小化（图 + 分组色块 + 小标覆盖大标）</div>
            <div class="viz-sub">不用背定义：盯着分组胶囊的颜色——同组状态读完字符还落回「同一个颜色组」就不拆，落进不同颜色组就立刻裂开！</div>
          </div>
          <span class="badge" id="min-prog"></span>
        </div>
        <div class="guide-bar" id="min-guide">
          <div class="guide-step" data-gs="0"><b>① 切两半（先删废点/补T）</b>终态 ★ 一组，非终态一组，只比组内</div>
          <div class="guide-step" data-gs="1"><b>② 看落点是不是同色组</b>同组状态读 <code>a</code> 若掉进不同色块就拆开，直到拆不动</div>
          <div class="guide-step" data-gs="2"><b>③ 小标覆盖大标 &amp; 画图</b>同组表行相同，留小号删大号；顺便记下区分串</div>
        </div>
        <div class="viz-controls">
          ${Object.keys(PRESETS).map(k => `<button class="viz-btn ${k===pKey?'active':''}" data-mp="${k}">${esc(PRESETS[k].name)}</button>`).join('')}
        </div>
        <div class="viz-controls">
          <button class="viz-btn" id="min-reset">⏮ 回到第 1 步</button>
          <button class="viz-btn" id="min-prev">← 上一步</button>
          <button class="viz-btn primary" id="min-next">下一步 →</button>
          <button class="viz-btn" id="min-end">⏭ 直接看最小化结果</button>
        </div>
        <div class="viz-stage" id="min-stage"></div>
        <div class="viz-explain" id="min-note"></div>
      </div>`;

    const GRP_COLORS = [
      { bg: '#eef4fb', bd: '#7fa4d4', fg: '#1e3f66' },
      { bg: '#e7f5ec', bd: '#6cb889', fg: '#185432' },
      { bg: '#fdf0d8', bd: '#d89c42', fg: '#7c4809' },
      { bg: '#f5ebf9', bd: '#b382cc', fg: '#54266e' },
      { bg: '#fcebe7', bd: '#d98172', fg: '#852417' },
      { bg: '#eaf6f6', bd: '#68b3b0', fg: '#125452' }
    ];

    function render() {
      const C = compiled, S = C.steps[step];
      host.querySelector('#min-prog').textContent = `${S.title} (${step + 1}/${C.steps.length})`;
      host.querySelectorAll('#min-guide .guide-step').forEach(el => {
        el.classList.toggle('on', +el.dataset.gs === S.guideIdx);
      });
      host.querySelector('#min-prev').disabled = step === 0;
      host.querySelector('#min-next').disabled = step === C.steps.length - 1;

      const pillsHtml = S.parts.map((g, idx) => {
        const isAcc = C.acceptSet.has(g[0]);
        const isFoc = idx === S.focusGrp;
        const pal = GRP_COLORS[idx % GRP_COLORS.length];
        return `<span class="part-pill ${isFoc ? 'focus' : ''}" style="background:${pal.bg};border-color:${pal.bd};color:${pal.fg}">${isAcc ? '★ ' : ''}{${esc(g.join(', '))}}</span>`;
      }).join('');

      let rightContent = '';
      if (S.checkRows.length) {
        rightContent += `<div style="font-size:12.5px;font-weight:700;margin-bottom:4px;color:var(--ink)">当前检验：读入符号 <code>${esc(S.checkSym)}</code> 后掉进哪个色块？</div>
          <table class="fa-tbl"><thead><tr><th>状态 q</th><th>读 '${esc(S.checkSym)}' 去向</th><th>目标所在组</th></tr></thead><tbody>`;
        S.checkRows.forEach(r => {
          const pal = GRP_COLORS[r.tgtGrpIdx % GRP_COLORS.length];
          rightContent += `<tr><td><code>${esc(r.st)}</code></td><td><code>${esc(r.tgt)}</code></td><td><span class="chip" style="background:${pal.bg};border-color:${pal.bd};color:${pal.fg}">${esc(r.tgtGrpLabel)}</span></td></tr>`;
        });
        rightContent += `</tbody></table>`;
      } else if (S.done) {
        // Show "小标覆盖大标" merged table + pairwise distinguishing strings
        const alphaHdr = C.dfa.alpha.map(a => `<th>读 ${esc(a)}</th>`).join('');
        const tblRows = C.reachable.map(st => {
          const isRep = C.repOf[st] === st;
          const cells = C.dfa.alpha.map(a => {
            const raw = C.trans[st][a], repT = C.repOf[raw];
            return `<td><code>${raw !== repT ? esc(raw) + '→<b>' + esc(repT) + '</b>' : esc(repT)}</code></td>`;
          }).join('');
          const tag = isRep ? '保留代表' : `被 ${C.repOf[st]} 覆盖删去`;
          return `<tr class="${isRep ? 'row-cur' : 'row-del'}"><td><code>${st===C.dfa.start?'→ ':''}${C.acceptSet.has(st)?'* ':''}${esc(st)}</code></td>${cells}<td>${esc(tag)}</td></tr>`;
        }).join('');
        rightContent += `<div style="font-size:12.5px;font-weight:700;margin-bottom:4px;color:var(--ink)">小标覆盖大标（合并冗余行）</div>
          <table class="fa-tbl"><thead><tr><th>原状态</th>${alphaHdr}<th>处理</th></tr></thead><tbody>${tblRows}</tbody></table>`;
        if (C.proofRows.length) {
          rightContent += `<div style="font-size:12.5px;font-weight:700;margin:8px 0 4px;color:var(--teal)">考场最小性证明（等价类两两区分串）</div>
            <div style="display:flex;flex-wrap:wrap;gap:5px">${C.proofRows.map(p => `<span class="chip">(${esc(p.u)}, ${esc(p.v)}) 由 <b>${esc(p.w)}</b> 区分</span>`).join('')}</div>`;
        }
      } else {
        rightContent += `<div style="padding:14px;color:var(--muted);font-size:13px">点击「下一步 →」逐组检查读入各字符后是否还落回同一现存组。<br><br><b>提示：</b>${esc(C.dfa.tip)}</div>`;
      }

      const focusMembers = S.focusGrp >= 0 ? S.parts[S.focusGrp] : [];
      const origSvg = renderAutomatonSVG({
        states: C.reachable,
        start: C.dfa.start,
        accept: [...C.acceptSet],
        transitions: C.origTransList,
        pos: C.dfa.pos || {},
        hiStates: focusMembers,
        title: `原 DFA（${C.reachable.length} 态${S.focusGrp >= 0 ? ' · 橙/绿=当前检验组' : ''}）`
      });

      const minSvg = renderAutomatonSVG({
        states: C.reps,
        start: C.minStart,
        accept: C.minAccept,
        transitions: C.minTransList,
        title: `化简后最小 DFA（${C.reps.length} 态 · 小标代表）`
      });

      host.querySelector('#min-stage').innerHTML = `
        <div style="margin-bottom:8px">
          <span style="font-size:12px;font-weight:700;color:var(--muted)">当前划分 Π（★=终态组）：</span>
          <div class="part-wrap">${pillsHtml}</div>
        </div>
        <div class="fa-grid">
          <div class="fa-panel">
            <div class="fa-panel-title"><span>${S.done ? '化简前后 DFA 对比图' : '待化简 DFA 状态图'}</span></div>
            <div class="fa-svg-wrap">${S.done ? minSvg : origSvg}</div>
            ${S.done ? `<div class="fa-svg-wrap" style="margin-top:8px;opacity:.88">${origSvg}</div>` : ''}
          </div>
          <div class="fa-panel">
            <div class="fa-panel-title"><span>等价性检验与合并表</span></div>
            ${rightContent}
          </div>
        </div>`;
      host.querySelector('#min-note').innerHTML = S.note;
    }

    host.querySelectorAll('[data-mp]').forEach(b => b.onclick = () => {
      pKey = b.dataset.mp; step = 0;
      host.querySelectorAll('[data-mp]').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      compiled = compileMinimize(PRESETS[pKey]);
      render();
    });
    host.querySelector('#min-reset').onclick = () => { step = 0; render(); };
    host.querySelector('#min-prev').onclick = () => { if (step > 0) { step--; render(); } };
    host.querySelector('#min-next').onclick = () => { if (step < compiled.steps.length - 1) { step++; render(); } };
    host.querySelector('#min-end').onclick = () => { step = compiled.steps.length - 1; render(); };
    render();
  },

  // =========================================================================
  // 2. M02: Regular Pumping Lemma Adversary Simulator
  // =========================================================================
  'reg-pumping'(host) {
    const CASES = {
      lt: {
        name: 'Midterm P4a: {#a < #b}',
        picks: [
          { label: '✅ 好串 w = aᵐbᵐ⁺¹', good: true, m: 4, str: 'aaaabbbbb', check: (s) => (s.match(/a/g)||[]).length < (s.match(/b/g)||[]).length, hint: '前缀全为 a（长 m），故 |xy|≤m 强迫 y = aᵏ (k≥1)；取 i=2 得 aᵐ⁺ᵏbᵐ⁺¹，因 m+k ≥ m+1 立刻违背 #a < #b！' },
          { label: '⚠️ 陷阱串 w = aᵐ⁻¹bᵐ', good: false, m: 4, str: 'aaabbbb', check: (s) => (s.match(/a/g)||[]).length < (s.match(/b/g)||[]).length, hint: '若取 w = aᵐ⁻¹bᵐ，对手可取 x = aᵐ⁻¹, y = b（满足 |xy|=m≤m！），此时 i=2 增加 b 仍在 L 中，需换 i=0；不如直接取 aᵐbᵐ⁺¹ 一击锁死 y 全为 a！' }
        ]
      },
      ww: {
        name: 'Midterm P4b: {ww}',
        picks: [
          { label: '✅ 好串 w = aᵐbaᵐb', good: true, m: 4, str: 'aaaabaaaab', check: (s) => s.length % 2 === 0 && s.slice(0, s.length/2) === s.slice(s.length/2), hint: '|xy|≤m 强迫 y = aᵏ (1≤k≤m) 全在第一段 a 内。取 i=0 或 i=2 后两段 a 长度不等（且每半段必以 b 结尾），绝不可能写成 uu！' },
          { label: '❌ 致命陷阱串 w = aᵐaᵐ', good: false, m: 4, str: 'aaaaaaaa', check: (s) => s.length % 2 === 0 && s.slice(0, s.length/2) === s.slice(s.length/2), hint: '致命错误！若选 w = a²ᵐ，对手只要选 y = aa（偶数长），则任意 i≥0 都有 |xyⁱz| 为偶数 ⇒ xyⁱz 永远属于 {ww}，我方彻底失败！' }
        ]
      },
      or: {
        name: 'Midterm P4c: {aⁿbᵐcᵏ : n=m or m=k}',
        picks: [
          { label: '✅ 好串 w = aᵐbᵐcᵐ⁺¹', good: true, m: 4, str: 'aaaabbbbccccc', check: (s) => { const mm = s.match(/^(a*)(b*)(c*)$/); if (!mm) return false; const a=mm[1].length,b=mm[2].length,c=mm[3].length; return a===b || b===c; }, hint: '故意让 b 与 c 不相等（m ≠ m+1），只靠 a=b 进入 L；泵 y=aᵏ 后 i=2 得 aᵐ⁺ᵏbᵐcᵐ⁺¹，既破 n=m 又保持 m≠k，直接淘汰！' },
          { label: '❌ 陷阱串 w = aᵐbᵐcᵐ', good: false, m: 4, str: 'aaaabbbbcccc', check: (s) => { const mm = s.match(/^(a*)(b*)(c*)$/); if (!mm) return false; const a=mm[1].length,b=mm[2].length,c=mm[3].length; return a===b || b===c; }, hint: '惨败！即使把 a 泵坏了，b 和 c 依然相等（m = m），满足 "or m = k"，串仍在 L 中！' }
        ]
      }
    };

    let cKey = 'ww', pIdx = 0, xLen = 1, yLen = 2, pumpI = 2;
    host.innerHTML = `
      <div class="viz-box">
        <div class="viz-head">
          <div>
            <div class="viz-title">交互教程 2：正则泵引理对抗游戏模拟器（为什么不能乱选 w？）</div>
            <div class="viz-sub">扮演「我方选 w 与 i」vs「对手拆 xyz（|xy|≤m, |y|≥1）」，亲眼看陷阱串怎么被对手反杀</div>
          </div>
        </div>
        <div class="viz-controls" id="rpl-cases"></div>
        <div class="viz-controls" id="rpl-picks"></div>
        <div class="viz-controls">
          <label>对手选 |x|：<input type="range" id="rpl-x" min="0" max="3" value="1"> <code id="rpl-xv">1</code></label>
          <label style="margin-left:10px">对手选 |y|：<input type="range" id="rpl-y" min="1" max="4" value="2"> <code id="rpl-yv">2</code></label>
          <label style="margin-left:10px">我方选泵次数 i：
            <button class="viz-btn" data-i="0">i = 0</button>
            <button class="viz-btn" data-i="1">i = 1</button>
            <button class="viz-btn active" data-i="2">i = 2</button>
            <button class="viz-btn" data-i="3">i = 3</button>
          </label>
        </div>
        <div class="viz-stage" id="rpl-stage"></div>
        <div class="viz-explain" id="rpl-note"></div>
      </div>`;

    function render() {
      const C = CASES[cKey], P = C.picks[pIdx], m = P.m;
      host.querySelector('#rpl-cases').innerHTML = '<strong>真题语言：</strong>' + Object.keys(CASES).map(k =>
        `<button class="viz-btn ${k===cKey?'active':''}" data-c="${k}">${esc(CASES[k].name)}</button>`).join('');
      host.querySelector('#rpl-picks').innerHTML = '<strong>我方选串：</strong>' + C.picks.map((p, i) =>
        `<button class="viz-btn ${i===pIdx?'active':''}" data-p="${i}">${esc(p.label)}</button>`).join('');

      if (xLen + yLen > m) yLen = Math.max(1, m - xLen);
      const xIn = host.querySelector('#rpl-x'), yIn = host.querySelector('#rpl-y');
      xIn.max = m - 1; xIn.value = xLen;
      yIn.max = m - xLen; yIn.value = yLen;
      host.querySelector('#rpl-xv').textContent = xLen;
      host.querySelector('#rpl-yv').textContent = yLen;

      const x = P.str.slice(0, xLen), y = P.str.slice(xLen, xLen + yLen), z = P.str.slice(xLen + yLen);
      const pumped = x + y.repeat(pumpI) + z;
      const stillIn = P.check(pumped);

      let strip = '<div class="pl-strip">';
      for (let i = 0; i < P.str.length; i++) {
        const cls = i < xLen ? 'seg-x' : (i < xLen + yLen ? 'seg-y' : 'seg-z');
        strip += `<span class="pl-ch ${cls}" title="${i<xLen?'x':i<xLen+yLen?'y (被泵区)':'z'}">${P.str[i]}</span>`;
      }
      strip += '</div>';
      host.querySelector('#rpl-stage').innerHTML = `
        <div style="font-size:12.5px;color:var(--muted)">假设泵长度 <code>m = ${m}</code>（前 ${m} 格为合法 |xy| ≤ m 区域；橙色为对手选的 <b>y</b>）</div>
        ${strip}
        <div style="margin-top:8px;font-family:Consolas,monospace;font-size:13.5px">
          拆解：x = "<b>${esc(x || 'λ')}</b>"，y = "<b style="color:#8a4f0e">${esc(y)}</b>"，z = "<b>${esc(z)}</b>"（|xy| = ${xLen+yLen} ≤ ${m}，|y| = ${yLen} ≥ 1）<br>
          泵结果 <b>xy<sup>${pumpI}</sup>z</b> = <code>${esc(pumped || 'λ')}</code> →
          ${stillIn ? '<span class="chip bad">仍在 L 中（我方未能击杀！）</span>' : '<span class="chip hi">∉ L（成功制造矛盾！）</span>'}
        </div>`;

      const noteEl = host.querySelector('#rpl-note');
      noteEl.className = 'viz-explain ' + (P.good ? (stillIn ? 'warn' : 'ok') : 'warn');
      noteEl.innerHTML = `<strong>${P.good ? '策略点评' : '⚠️ 陷阱警示'}：</strong>${P.hint}`;

      host.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { cKey = b.dataset.c; pIdx = 0; xLen = 1; yLen = 2; render(); });
      host.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { pIdx = +b.dataset.p; xLen = 1; yLen = 2; render(); });
    }
    host.querySelector('#rpl-x').oninput = e => { xLen = +e.target.value; render(); };
    host.querySelector('#rpl-y').oninput = e => { yLen = +e.target.value; render(); };
    host.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
      pumpI = +b.dataset.i;
      host.querySelectorAll('[data-i]').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      render();
    });
    render();
  },

  // =========================================================================
  // 3. M03: CFG Simplification & CNF Conversion Stepper
  // =========================================================================
  'cnf-stepper'(host) {
    const CASES = {
      mid5d: {
        name: '2627T1 Midterm P5(d) · 完整转 CNF',
        steps: [
          { tag: '原始文法', rules: ['S → AB | ba', 'A → aA | λ', 'B → abb | b'], msg: '检查：含 λ-产生式 A → λ，因此必须按 <b>① 消 λ → ② 消单位 → ③ 消无用 → ④ 提终结符 → ⑤ 二叉化</b> 严格流水线执行！' },
          { tag: 'Step 1 · 消 λ-产生式', rules: ['S → AB | B | ba', 'A → aA | a', 'B → abb | b'], msg: '可空集 N = {A}。把所有右部中的 A 枚举保留/删除：S → AB 补出 S → B；A → aA 补出 A → a；删去 A → λ。' },
          { tag: 'Step 2 · 消单位产生式', rules: ['S → AB | ba | abb | b', 'A → aA | a', 'B → abb | b'], msg: 'Step 1 新产生了单位规则 <b>S → B</b>！单位闭包 U(S) = {S, B}，把 B 的所有非单位右部（abb, b）复制给 S，删去 S → B。' },
          { tag: 'Step 3 · 查无用符号（先生成后可达）', rules: ['S → AB | ba | abb | b', 'A → aA | a', 'B → abb | b'], msg: '生成集 G = {S, A, B}；从 S 出发可达集 R = {S, A, B}（S → AB 用到 A, B）。无无用符号！' },
          { tag: 'Step 4 · 提取长右部中的终结符', rules: ['S → AB | TbTa | TaTbTb | b', 'A → TaA | a', 'B → TaTbTb | b', 'Ta → a,  Tb → b'], msg: '右部长度 ≥ 2 的规则中，所有终结符替换为新变量 Ta→a, Tb→b。⚠️ <b>单终结符规则（S→b, A→a, B→b）原封不动！</b>' },
          { tag: 'Step 5 · 长右部二叉化（CNF 完工！）', rules: ['S → AB | TbTa | TaV1 | b', 'A → TaA | a', 'B → TaV1 | b', 'Ta → a,  Tb → b,  V1 → TbTb'], msg: '长度 3 的 TaTbTb 拆为 TaV1 与 V1 → TbTb。复核：每条规则都是 A → BC 或 A → a，无 λ、无单位、无混杂！' }
        ]
      },
      hw4q1: {
        name: 'HW4 Q1 · 三大化简 + 判语言',
        steps: [
          { tag: '原始文法', rules: ['S → aaA | aBB', 'A → aA | λ', 'B → bB | bbC', 'C → B'], msg: '同时存在 λ 规则（A→λ）、单位规则（C→B）和无终结出口死循环（B, C）。按顺序一步步拆！' },
          { tag: 'Step 1 · 消 λ（N = {A}）', rules: ['S → aaA | aa | aBB', 'A → aA | a', 'B → bB | bbC', 'C → B'], msg: 'N = {A}（S, B, C 均含终结符故不可空）。S → aaA 补 aa；A → aA 补 a；删 A → λ。' },
          { tag: 'Step 2 · 消单位（C → B）', rules: ['S → aaA | aa | aBB', 'A → aA | a', 'B → bB | bbC', 'C → bB | bbC'], msg: 'U(C) = {C, B}，将 B 的非单位产生式 bB | bbC 复制给 C，删 C → B。' },
          { tag: 'Step 3a · 先求生成集 G', rules: ['S → aaA | aa', 'A → aA | a'], msg: '<b>先生成！</b>直接出终结串：S→aa, A→a ⇒ G = {S, A}。B 和 C 互相递归永无终结出口 ∉ G！删去 B, C 以及含 B 的 S → aBB。' },
          { tag: 'Step 3b · 后求可达集 R & 结论', rules: ['S → aaA | aa', 'A → aA | a', '⇒ L(G) = { aⁿ : n ≥ 2 }'], msg: '从 S 出发可达集 R = {S, A}。最终最简文法清晰直读：至少 2 个 a，即 <b>{aⁿ : n ≥ 2}</b>！' }
        ]
      },
      hw4q2: {
        name: 'HW4 Q2 · 8 变量标准 CNF',
        steps: [
          { tag: '原始文法（已无 λ / 单位 / 无用）', rules: ['S → AB | a', 'A → aAB | b', 'B → bB | bAC', 'C → c'], msg: '无 λ、无单位、全部生成且可达，S 未出现在右部。直接进入提纯终结符与二叉化！' },
          { tag: 'Step 1 · 提纯长右部终结符', rules: ['S → AB | a', 'A → TaAB | b', 'B → TbB | TbAC', 'C → c', 'Ta → a,  Tb → b'], msg: '保留 S→a, A→b, C→c 不动；把 aAB, bB, bAC 中的终结符替换为 Ta, Tb。' },
          { tag: 'Step 2 · 二叉化（完工：8 变量 11 规则）', rules: ['S → AB | a', 'A → TaD1 | b', 'B → TbB | TbD2', 'C → c,  Ta → a,  Tb → b', 'D1 → AB,  D2 → AC'], msg: 'TaAB → TaD1 (D1→AB)；TbAC → TbD2 (D2→AC)。全部符合 A → BC 或 A → a！' }
        ]
      }
    };
    let cKey = 'mid5d', sIdx = 0;
    host.innerHTML = `
      <div class="viz-box">
        <div class="viz-head">
          <div>
            <div class="viz-title">交互教程 3：CFG 化简与 CNF 转换流水线步进器</div>
            <div class="viz-sub">牢记铁律顺序：消 λ → 消单位 → 消无用（先生成 G 后可达 R）→ 提终结符 → 二叉化</div>
          </div>
          <span class="viz-step-bar" id="cnf-prog"></span>
        </div>
        <div class="viz-controls">
          ${Object.keys(CASES).map(k => `<button class="viz-btn ${k===cKey?'active':''}" data-c="${k}">${esc(CASES[k].name)}</button>`).join('')}
          <button class="viz-btn" id="cnf-prev" style="margin-left:auto">← 上一步</button>
          <button class="viz-btn primary" id="cnf-next">下一步 →</button>
        </div>
        <div class="viz-stage" id="cnf-stage"></div>
        <div class="viz-explain" id="cnf-note"></div>
      </div>`;

    function render() {
      const C = CASES[cKey], S = C.steps[sIdx];
      host.querySelector('#cnf-prog').textContent = `${S.tag} (${sIdx + 1}/${C.steps.length})`;
      host.querySelector('#cnf-prev').disabled = sIdx === 0;
      host.querySelector('#cnf-next').disabled = sIdx === C.steps.length - 1;
      host.querySelector('#cnf-stage').innerHTML = `<pre style="margin:0;font-size:14px">${esc(S.rules.join('\n'))}</pre>`;
      host.querySelector('#cnf-note').innerHTML = S.msg;
    }
    host.querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
      cKey = b.dataset.c; sIdx = 0;
      host.querySelectorAll('[data-c]').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); render();
    });
    host.querySelector('#cnf-prev').onclick = () => { if (sIdx > 0) { sIdx--; render(); } };
    host.querySelector('#cnf-next').onclick = () => { if (sIdx < CASES[cKey].steps.length - 1) { sIdx++; render(); } };
    render();
  },

  // =========================================================================
  // 4. M03: Interactive CYK Dynamic Programming Table
  // =========================================================================
  'cyk-table'(host) {
    const GRAMMARS = {
      tut8: {
        name: 'Tutorial 8 原例（S→TX, X→AB, T→c, A→a, B→b）',
        defWord: 'cab',
        start: 'S',
        term: { T: ['c'], A: ['a'], B: ['b'] },
        bin: [ ['S','T','X'], ['X','A','B'] ]
      },
      lec6: {
        name: 'Lec 6 经典 CNF（S→AB|BC, A→BA|a, B→CC|b, C→AB|a）',
        defWord: 'baaba',
        start: 'S',
        term: { A: ['a'], B: ['b'], C: ['a'] },
        bin: [ ['S','A','B'], ['S','B','C'], ['A','B','A'], ['B','C','C'], ['C','A','B'] ]
      }
    };
    let gKey = 'lec6', word = 'baaba', sel = null;

    function runCYK(G, w) {
      const n = w.length;
      const V = Array.from({ length: n + 1 }, () => Array.from({ length: n + 1 }, () => new Set()));
      const trace = {};
      for (let i = 1; i <= n; i++) {
        const ch = w[i - 1];
        const hits = [];
        for (const [A, ts] of Object.entries(G.term)) {
          if (ts.includes(ch)) { V[i][i].add(A); hits.push(`${A} → ${ch}`); }
        }
        trace[`${i},${i}`] = `<b>V[${i}, ${i}]</b>（长度 1 子串 "${ch}"）：查单终结符规则得 ${hits.length ? hits.join('，') : '∅'}。`;
      }
      for (let len = 2; len <= n; len++) {
        for (let i = 1; i <= n - len + 1; i++) {
          const j = i + len - 1;
          const lines = [];
          for (let k = i; k < j; k++) {
            const L = [...V[i][k]], R = [...V[k + 1][j]];
            const matched = [];
            for (const b of L) for (const c of R) {
              for (const [A, x, y] of G.bin) {
                if (x === b && y === c) { V[i][j].add(A); matched.push(`${A}→${b}${c}`); }
              }
            }
            const subL = w.slice(i - 1, k), subR = w.slice(k, j);
            const fmtSet = arr => arr.length ? `{${arr.join(',')}}` : '∅';
            lines.push(`切分 "${subL}|${subR}"（k=${k}）：V[${i},${k}]=${fmtSet(L)} × V[${k+1},${j}]=${fmtSet(R)} ⇒ ${matched.length ? matched.join(', ') : '无命中'}`);
          }
          trace[`${i},${j}`] = `<b>V[${i}, ${j}]</b>（子串 "${w.slice(i-1, j)}"）：<br>` + lines.join('<br>');
        }
      }
      return { V, trace };
    }

    host.innerHTML = `
      <div class="viz-box">
        <div class="viz-head">
          <div>
            <div class="viz-title">交互教程 4：CYK 算法动态填表器（点击任意格看切分推导）</div>
            <div class="viz-sub">横轴为起点 i，纵轴为子串长度 l = j − i + 1（单元格对应 Linz 教材 V[i, j]，即第 i 到第 j 位子串）；格内填「变量集合」且 AB ≠ BA</div>
          </div>
        </div>
        <div class="viz-controls">
          ${Object.keys(GRAMMARS).map(k => `<button class="viz-btn ${k===gKey?'active':''}" data-g="${k}">${esc(GRAMMARS[k].name)}</button>`).join('')}
        </div>
        <div class="viz-controls">
          <label>测试串 w（1–7 字符）：<input class="viz-input" id="cyk-w" value="${word}" maxlength="7" style="width:120px"></label>
          <button class="viz-btn primary" id="cyk-run">运行 CYK 填表</button>
          <span id="cyk-verdict" style="margin-left:8px"></span>
        </div>
        <div class="viz-stage" id="cyk-stage"></div>
        <div class="viz-explain" id="cyk-note">点击表格中任意单元格 <code>V[i, j]</code> 查看所有切分点 <code>k = i..j−1</code> 的详细比对过程。</div>
      </div>`;

    function render() {
      const G = GRAMMARS[gKey];
      const cleanW = word.trim();
      if (!cleanW) { host.querySelector('#cyk-stage').innerHTML = '<div class="error">请输入非空测试串（空串 λ 不走 CYK，直接查是否含 S → λ）</div>'; return; }
      const { V, trace } = runCYK(G, cleanW);
      const n = cleanW.length;
      const accepted = V[1][n].has(G.start);
      host.querySelector('#cyk-verdict').innerHTML = accepted
        ? `<span class="chip hi">✅ S ∈ V[1,${n}] → 接受 "${esc(cleanW)}"</span>`
        : `<span class="chip bad">❌ S ∉ V[1,${n}] → 拒绝 "${esc(cleanW)}"</span>`;

      let html = `<table class="cyk-table"><thead><tr><th>长度 l \\ 起点 i</th>`;
      for (let i = 1; i <= n; i++) html += `<th>i=${i} (${esc(cleanW[i-1])})</th>`;
      html += `</tr></thead><tbody>`;
      for (let len = n; len >= 1; len--) {
        html += `<tr><th>l = ${len}</th>`;
        for (let i = 1; i <= n; i++) {
          const j = i + len - 1;
          if (j > n) {
            html += `<td style="background:#f3ede0;color:#bbb">—</td>`;
          } else {
            const setArr = [...V[i][j]];
            const sub = cleanW.slice(i - 1, j);
            const key = `${i},${j}`;
            const isTop = i === 1 && j === n;
            const cls = ['cyk-cell', setArr.length ? '' : 'empty', sel === key ? 'active' : '', (isTop && accepted) ? 'accept' : ''].join(' ');
            const setTxt = setArr.length ? `{${setArr.join(', ')}}` : '∅';
            html += `<td class="${cls}" data-cell="${key}" title="V[${i},${j}]: ${esc(sub)}"><div style="font-size:10px;opacity:.65">V[${i},${j}] · ${esc(sub)}</div>${setTxt}</td>`;
          }
        }
        html += `</tr>`;
      }
      html += `</tbody></table>`;
      host.querySelector('#cyk-stage').innerHTML = html;
      if (sel && trace[sel]) host.querySelector('#cyk-note').innerHTML = trace[sel];
      else host.querySelector('#cyk-note').innerHTML = trace[`1,${n}`] || '';

      host.querySelectorAll('.cyk-cell').forEach(td => td.onclick = () => { sel = td.dataset.cell; render(); });
    }

    host.querySelectorAll('[data-g]').forEach(b => b.onclick = () => {
      gKey = b.dataset.g; word = GRAMMARS[gKey].defWord; sel = null;
      host.querySelector('#cyk-w').value = word;
      host.querySelectorAll('[data-g]').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); render();
    });
    host.querySelector('#cyk-run').onclick = () => { word = host.querySelector('#cyk-w').value; sel = null; render(); };
    render();
  },

  // =========================================================================
  // 5. M04: PDA Stack & ID Step Player
  // =========================================================================
  'pda-player'(host) {
    const TRACES = {
      ancbn: {
        name: 'HW4 Q4: aⁿcbⁿ（串 aacbb · DPDA）',
        steps: [
          { q: 'q₀', read: '', rem: 'aacbb', stack: ['z'], rule: '初始格局 (q₀, aacbb, z)', ok: false },
          { q: 'q₀', read: 'a', rem: 'acbb', stack: ['A','z'], rule: '读 a，栈顶 z → 压入 Az：δ(q₀, a, z) = (q₀, Az)' },
          { q: 'q₀', read: 'aa', rem: 'cbb', stack: ['A','A','z'], rule: '读 a，栈顶 A → 压入 AA：δ(q₀, a, A) = (q₀, AA)' },
          { q: 'q₁', read: 'aac', rem: 'bb', stack: ['A','A','z'], rule: '读中点 c，保持栈顶 A 不变，换挡到 q₁：δ(q₀, c, A) = (q₁, A)' },
          { q: 'q₁', read: 'aacb', rem: 'b', stack: ['A','z'], rule: '读 b，弹出一个 A：δ(q₁, b, A) = (q₁, λ)' },
          { q: 'q₁', read: 'aacbb', rem: '', stack: ['z'], rule: '读 b，弹出最后一个 A：δ(q₁, b, A) = (q₁, λ)' },
          { q: 'qf', read: 'aacbb', rem: '', stack: ['z'], rule: '输入读完且露出栈底 z，走 λ-边进终态 qf！✅ ACCEPT', ok: true }
        ]
      },
      zero1: {
        name: 'Tut 8: 0ⁿ1²ⁿ（串 001111 · 一次压 2 个 X）',
        steps: [
          { q: 'q₀', read: '', rem: '001111', stack: ['Z₀'], rule: '初始格局 (q₀, 001111, Z₀)' },
          { q: 'q₀', read: '0', rem: '01111', stack: ['X','X','Z₀'], rule: '每读 1 个 0 压 2 个 X：0, Z₀ → XXZ₀' },
          { q: 'q₀', read: '00', rem: '1111', stack: ['X','X','X','X','Z₀'], rule: '再读 0 压 2 个 X：0, X → XXX（现共 4 个 X）' },
          { q: 'q₁', read: '001', rem: '111', stack: ['X','X','X','Z₀'], rule: '遇首个 1 换挡并弹 1 个 X：1, X → λ' },
          { q: 'q₁', read: '0011', rem: '11', stack: ['X','X','Z₀'], rule: '弹 X：1, X → λ' },
          { q: 'q₁', read: '00111', rem: '1', stack: ['X','Z₀'], rule: '弹 X：1, X → λ' },
          { q: 'q₁', read: '001111', rem: '', stack: ['Z₀'], rule: '弹尽最后 1 个 X：1, X → λ' },
          { q: 'qf', read: '001111', rem: '', stack: ['Z₀'], rule: '走 λ, Z₀ → Z₀ 进双圈终态 qf！✅ ACCEPT（若是 00111 则剩 X 卡死拒绝）', ok: true }
        ]
      },
      wwr: {
        name: 'Lec 7: wwᴿ 回文（串 abba · NPDA 猜中点！）',
        steps: [
          { q: 'q₀', read: '', rem: 'abba', stack: ['z'], rule: '初始格局 (q₀, abba, z)；无中点分界符，需靠非确定性猜中点！' },
          { q: 'q₀', read: 'a', rem: 'bba', stack: ['A','z'], rule: '读 a 压 A（此处也有 λ-分支可猜中点，但若早猜后面会卡死）' },
          { q: 'q₀', read: 'ab', rem: 'ba', stack: ['B','A','z'], rule: '读 b 压 B，栈变为 BAz' },
          { q: 'q₁', read: 'ab', rem: 'ba', stack: ['B','A','z'], rule: '🎯 非确定性 λ-跳转猜中点！δ(q₀, λ, B) = (q₁, B)（不消耗字符，切入匹配态）' },
          { q: 'q₁', read: 'abb', rem: 'a', stack: ['A','z'], rule: '读 b 匹配栈顶 B 弹出：b, B → λ' },
          { q: 'q₁', read: 'abba', rem: '', stack: ['z'], rule: '读 a 匹配栈顶 A 弹出：a, A → λ' },
          { q: 'qf', read: 'abba', rem: '', stack: ['z'], rule: '走 λ, z → z 进入终态 qf！只要存在一条成功猜测路径即 ✅ ACCEPT！', ok: true }
        ]
      }
    };
    let tKey = 'ancbn', sIdx = 0;
    host.innerHTML = `
      <div class="viz-box">
        <div class="viz-head">
          <div>
            <div class="viz-title">交互教程 5：PDA 栈与瞬时描述（ID）步进播放器</div>
            <div class="viz-sub">同步观察「当前状态 q · 剩余未读输入 w · 栈顶到栈底内容 u」，掌握 ID 写法 (q, w, u)</div>
          </div>
          <span class="viz-step-bar" id="pda-prog"></span>
        </div>
        <div class="viz-controls">
          ${Object.keys(TRACES).map(k => `<button class="viz-btn ${k===tKey?'active':''}" data-t="${k}">${esc(TRACES[k].name)}</button>`).join('')}
          <button class="viz-btn" id="pda-prev" style="margin-left:auto">← 上一步</button>
          <button class="viz-btn primary" id="pda-next">下一步 →</button>
        </div>
        <div class="viz-stage pda-stage" id="pda-stage"></div>
        <div class="viz-explain" id="pda-note"></div>
      </div>`;

    function render() {
      const T = TRACES[tKey], S = T.steps[sIdx];
      host.querySelector('#pda-prog').textContent = `Step ${sIdx} / ${T.steps.length - 1}`;
      host.querySelector('#pda-prev').disabled = sIdx === 0;
      host.querySelector('#pda-next').disabled = sIdx === T.steps.length - 1;
      const stackHtml = S.stack.map((sym, i) => {
        const cls = i === 0 ? 'pda-frame top' : (i === S.stack.length - 1 ? 'pda-frame bottom' : 'pda-frame');
        return `<div class="${cls}">${esc(sym)}${i===0?' ← 栈顶':''}</div>`;
      }).join('');
      host.querySelector('#pda-stage').innerHTML = `
        <div>
          <div style="font-size:12px;color:var(--muted);margin-bottom:6px">当前状态与输入带</div>
          <div style="font-size:15px;margin-bottom:10px">状态：<span class="chip ${S.ok?'hi':'new'}">${esc(S.q)}</span> &nbsp; ID：<code>(${esc(S.q)}, ${esc(S.rem||'λ')}, ${esc(S.stack.join(''))})</code></div>
          <div style="font-family:Consolas,monospace;font-size:16px;padding:10px 12px;background:#f5f1e7;border-radius:6px;border:1px solid var(--line)">
            <span style="color:#9a9284;text-decoration:line-through">${esc(S.read)}</span><span style="color:#145c53;font-weight:700;background:#d7f1ea;padding:1px 4px;border-radius:3px">${esc(S.rem || 'λ (已读完)')}</span>
          </div>
          <div style="font-size:12px;color:var(--muted);margin-top:8px">提示：ID 栈串最左字符即为栈顶，终态接受只需输入读完且停在 qf，不强制空栈。</div>
        </div>
        <div>
          <div style="font-size:12px;color:var(--muted);text-align:center;margin-bottom:4px">下推栈（Top → Bottom）</div>
          <div class="pda-stack">${stackHtml}</div>
        </div>`;
      const note = host.querySelector('#pda-note');
      note.className = 'viz-explain ' + (S.ok ? 'ok' : '');
      note.innerHTML = `<strong>本步动作：</strong>${esc(S.rule)}`;
    }
    host.querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
      tKey = b.dataset.t; sIdx = 0;
      host.querySelectorAll('[data-t]').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); render();
    });
    host.querySelector('#pda-prev').onclick = () => { if (sIdx > 0) { sIdx--; render(); } };
    host.querySelector('#pda-next').onclick = () => { if (sIdx < TRACES[tKey].steps.length - 1) { sIdx++; render(); } };
    render();
  },

  // =========================================================================
  // 6. M04: DPDA Two-Condition Interactive Checker
  // =========================================================================
  'dpda-checker'(host) {
    const CASES = [
      {
        name: 'HW4 Q3(1) ✅ 确定',
        rules: [ ['q₀', 'a', 'z', '(q₀, Az)'], ['q₀', 'λ', 'A', '(q₁, λ)'] ],
        det: true,
        reason: '满足全部两条准则：① 每格至多 1 个结果；② λ-转移栈顶为 A，字符转移栈顶为 z，(状态, 栈顶) 组合互不重叠！'
      },
      {
        name: 'HW4 Q3(2) ❌ 非确定（冲突②）',
        rules: [ ['q₀', 'a', 'z', '(q₀, Az)'], ['q₀', 'λ', 'z', '(q₁, z)'] ],
        det: false,
        reason: '违反准则 ②！在同一个状态 q₀ 且同一个栈顶 z 下，同时定义了字符转移 δ(q₀, a, z) 与空转移 δ(q₀, λ, z)，读到 a 时机器不知该读 a 还是空跳！'
      },
      {
        name: 'Tut 8 例 1 ✅ 确定',
        rules: [ ['p', 'a', 'X', '(r, XX)'], ['p', 'b', 'X', '(s, X)'] ],
        det: true,
        reason: '满足全部两条准则：同一状态 p 同栈顶 X，但读入字符分别为 a 与 b，输入字符唯一决定分支！'
      },
      {
        name: '经典反例 ❌ 同格多分支（冲突①）',
        rules: [ ['q₀', 'a', 'z', '(q₀, Az) , (q₁, z)'] ],
        det: false,
        reason: '违反准则 ①！|δ(q₀, a, z)| = 2 > 1，同一 (状态, 字符, 栈顶) 存在多个可选动作！'
      }
    ];
    let idx = 0;
    host.innerHTML = `
      <div class="viz-box">
        <div class="viz-head">
          <div>
            <div class="viz-title">交互教程 6：DPDA 两条硬准则诊断器（HW4 Q3 & Tut 8 原题对照）</div>
            <div class="viz-sub">准则 ① 同格最多 1 分支；准则 ② 同状态＋同栈顶下 λ 与字符转移不可共存</div>
          </div>
        </div>
        <div class="viz-controls">
          ${CASES.map((c, i) => `<button class="viz-btn ${i===0?'active':''}" data-i="${i}">${esc(c.name)}</button>`).join('')}
        </div>
        <div class="viz-stage" id="dpda-stage"></div>
        <div class="viz-explain" id="dpda-note"></div>
      </div>`;

    function render() {
      const C = CASES[idx];
      let html = `<table style="margin:4px 0"><thead><tr><th>状态 q</th><th>输入 x</th><th>栈顶 X</th><th>转移结果 δ(q, x, X)</th></tr></thead><tbody>`;
      C.rules.forEach(r => {
        html += `<tr><td><code>${esc(r[0])}</code></td><td><code>${esc(r[1])}</code></td><td><code>${esc(r[2])}</code></td><td><code>{ ${esc(r[3])} }</code></td></tr>`;
      });
      html += `</tbody></table><div style="margin-top:8px">诊断结论：${C.det ? '<span class="chip hi">✅ Deterministic PDA (DPDA)</span>' : '<span class="chip bad">❌ Non-deterministic PDA</span>'}</div>`;
      host.querySelector('#dpda-stage').innerHTML = html;
      const note = host.querySelector('#dpda-note');
      note.className = 'viz-explain ' + (C.det ? 'ok' : 'warn');
      note.innerHTML = `<strong>判卷依据：</strong>${esc(C.reason)}`;
    }
    host.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
      idx = +b.dataset.i;
      host.querySelectorAll('[data-i]').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); render();
    });
    render();
  },

  // =========================================================================
  // 7. M05: CFL Pumping Lemma Sliding Window Simulator (|vxy| <= m)
  // =========================================================================
  'cfl-pumping'(host) {
    const CASES = {
      hw5q1: {
        name: 'HW5 Q1: aⁿbᵐcⁿdᵐ (选 w = aᵖbᵖcᵖdᵖ)',
        m: 3,
        str: 'aaabbbcccddd',
        analyze(pos, m) {
          const win = this.str.slice(pos, pos + m);
          const chars = [...new Set(win.split(''))];
          if (chars.length === 1) {
            return { kill: 'i = 2', msg: `窗口 vxy = "${win}" 全落在单段 <b>${chars[0]}</b> 内 ⇒ v, y 仅含 ${chars[0]}。取 <b>i = 2</b> 泵增后，该字母数量严格大于配对字母（#a≠#c 或 #b≠#d）⇒ <b>uv²xy²z ∉ L</b>！` };
          }
          return { kill: 'i = 2', msg: `窗口 vxy = "${win}" 跨相邻两段 <b>${chars.join(' 与 ')}</b>（因 |vxy|≤p，<b>绝不可能同时碰到 (a,c) 或 (b,d)</b>！）。若 v 或 y 含两种字母，取 <b>i = 2</b> 破坏块序；若各只含单字母，取 <b>i = 2</b> 同样破坏 #a=#c 或 #b=#d ⇒ <b>必矛盾</b>！` };
        }
      },
      anbncn: {
        name: 'Ex 8.1: aⁿbⁿcⁿ (选 w = aᵐbᵐcᵐ)',
        m: 4,
        str: 'aaaabbbbcccc',
        analyze(pos, m) {
          const win = this.str.slice(pos, pos + m);
          const chars = [...new Set(win.split(''))];
          return { kill: 'i = 2', msg: `窗口 vxy = "${win}" 仅包含 <b>{${chars.join(', ')}}</b>，因为 |vxy| ≤ m <b>永远无法同时包含 a 和 c</b>！取 <b>i = 2</b>：要么乱序，要么至少一个字母数量增加而另一个未变 ⇒ 三者不可能仍相等！` };
        }
      },
      anbn2: {
        name: 'Ex 8.4: aⁿbⁿ² (选 w = aᵐbᵐ² · 核心用 i=0!)',
        m: 3,
        str: 'aaabbbbbbbbb',
        analyze(pos, m) {
          const win = this.str.slice(pos, pos + m);
          const chars = [...new Set(win.split(''))];
          if (chars.length === 1) {
            return { kill: 'i = 2', msg: `窗口 vxy = "${win}" 全在单段 ${chars[0]} 内 ⇒ 取 <b>i = 2</b>（改变一侧而不改另一侧）立刻破坏 #b = (#a)²！` };
          }
          return { kill: 'i = 0 ⭐', msg: `窗口 vxy = "${win}" 跨 a/b 边界！最难情形 v = aᵏ¹, y = bᵏ² (k₁,k₂≥1, k₁+k₂≤m)：<b>必须取 i = 0！</b>泵减得 aᵐ⁻ᵏ¹bᵐ²⁻ᵏ²，而 (m−k₁)² ≤ (m−1)² = m²−2m+1 < m²−m < m²−k₂，平方数掉得比 b 快得多 ⇒ <b>uxz ∉ L</b>！` };
        }
      },
      quizd: {
        name: 'Lec 8 Quiz (d): nₐ<n_b<n_c (选 bᵐ⁺¹aᵐcᵐ⁺²)',
        m: 3,
        str: 'bbbbaaaccccc',
        analyze(pos, m) {
          const win = this.str.slice(pos, pos + m);
          const chars = [...new Set(win.split(''))];
          if (!chars.includes('c')) return { kill: 'i = 2', msg: `窗口 vxy = "${win}" 不含 c（把 aᵐ 夹在中间挡住 b 和 c！）。取 <b>i = 2</b> 泵增 a 或 b，最终必追上或超过 n_c 或破 nₐ < n_b！` };
          if (chars.length === 1 && chars[0] === 'c') return { kill: 'i = 0', msg: `窗口 vxy = "${win}" 全是 c ⇒ 取 <b>i = 0</b> 减少 c，使 n_c ≤ m+1 = n_b，破坏 n_b < n_c！` };
          return { kill: 'i = 0 或 i = 2', msg: `窗口 vxy = "${win}" 跨 a/c 边界（绝不含 b！）：设 v,y 含 k 个 a、l 个 c。若 l ≥ 1 取 <b>i = 0</b> 使 n_c ≤ n_b；若 l = 0（只含 a）取 <b>i = 2</b> 使 nₐ ≥ m+1 = n_b ⇒ 全部击杀！` };
        }
      }
    };
    let cKey = 'hw5q1', pos = 2;
    host.innerHTML = `
      <div class="viz-box">
        <div class="viz-head">
          <div>
            <div class="viz-title">交互教程 7：CFL 泵引理滑动窗口模拟器（|vxy| ≤ m 覆盖全情况）</div>
            <div class="viz-sub">拖动滑块移动长度 m 的窗口 vxy，直观理解为什么“每段长度 ≥ m”能彻底封死对手</div>
          </div>
        </div>
        <div class="viz-controls">
          ${Object.keys(CASES).map(k => `<button class="viz-btn ${k===cKey?'active':''}" data-c="${k}">${esc(CASES[k].name)}</button>`).join('')}
        </div>
        <div class="viz-controls">
          <label>滑动窗口起点位置：<input type="range" id="cpl-pos" min="0" max="9" value="2" style="width:220px"> <code id="cpl-pv">2</code></label>
        </div>
        <div class="viz-stage" id="cpl-stage"></div>
        <div class="viz-explain" id="cpl-note"></div>
      </div>`;

    function render() {
      const C = CASES[cKey], maxPos = C.str.length - C.m;
      if (pos > maxPos) pos = maxPos;
      const sl = host.querySelector('#cpl-pos');
      sl.max = maxPos; sl.value = pos;
      host.querySelector('#cpl-pv').textContent = `${pos} .. ${pos + C.m - 1}`;
      let strip = '<div class="pl-strip">';
      for (let i = 0; i < C.str.length; i++) {
        let cls = i < pos ? 'seg-u' : (i >= pos + C.m ? 'seg-z' : (i === pos ? 'seg-v' : (i === pos + C.m - 1 ? 'seg-y' : 'seg-mid')));
        strip += `<span class="pl-ch ${cls}">${C.str[i]}</span>`;
      }
      strip += '</div>';
      const res = C.analyze(pos, C.m);
      host.querySelector('#cpl-stage').innerHTML = `
        <div style="font-size:12.5px;color:var(--muted)">取演示泵长度 <code>m = ${C.m}</code>，高亮区为最大合法窗口 <code>vxy</code>（长 ${C.m}：绿=v、蓝=x、橙=y）</div>
        ${strip}
        <div style="margin-top:6px">推荐击杀泵次数：<span class="chip hi">${esc(res.kill)}</span></div>`;
      host.querySelector('#cpl-note').innerHTML = res.msg;
    }
    host.querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
      cKey = b.dataset.c; pos = 2;
      host.querySelectorAll('[data-c]').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); render();
    });
    host.querySelector('#cpl-pos').oninput = e => { pos = +e.target.value; render(); };
    render();
  },

  // =========================================================================
  // 8. M06: Live Single-Tape Standard Turing Machine Simulator (6 real machines!)
  // =========================================================================
  'tm-simulator'(host) {
    const B = '◊';
    const MACHINES = {
      anbn: {
        name: 'Ex 9.7: aⁿbⁿ (n≥1)',
        defInput: 'aabb',
        start: 'q0', accept: ['q4'],
        desc: '语言识别机（5 态）：把最左 a→x，右找最左 b→y，左回 x 循环；最后确认全为 y 至 ◊ 接受。',
        trans: {
          'q0,a':['q1','x','R'], 'q0,y':['q3','y','R'],
          'q1,a':['q1','a','R'], 'q1,y':['q1','y','R'], 'q1,b':['q2','y','L'],
          'q2,a':['q2','a','L'], 'q2,y':['q2','y','L'], 'q2,x':['q0','x','R'],
          'q3,y':['q3','y','R'], ['q3,'+B]:['q4',B,'L']
        }
      },
      anbncn: {
        name: 'Quiz 1a: aⁿbⁿcⁿ (n≥0)',
        defInput: 'aabbcc',
        start: 'q0', accept: ['q6'],
        desc: '语言识别机（7 态）：a→x 后右找 b→y 不折返，继续右找 c→z 再倒回 x；收尾先过 y 再过 z。',
        trans: {
          ['q0,'+B]:['q6',B,'R'], 'q0,a':['q1','x','R'], 'q0,y':['q4','y','R'],
          'q1,a':['q1','a','R'], 'q1,y':['q1','y','R'], 'q1,b':['q2','y','R'],
          'q2,b':['q2','b','R'], 'q2,z':['q2','z','R'], 'q2,c':['q3','z','L'],
          'q3,a':['q3','a','L'], 'q3,b':['q3','b','L'], 'q3,y':['q3','y','L'], 'q3,z':['q3','z','L'], 'q3,x':['q0','x','R'],
          'q4,y':['q4','y','R'], 'q4,z':['q5','z','R'],
          'q5,z':['q5','z','R'], ['q5,'+B]:['q6',B,'L']
        }
      },
      wwr: {
        name: 'Quiz 1b: wwᴿ 回文擦空',
        defInput: '0110',
        start: 'q0', accept: ['q6'],
        desc: '语言识别机（7 态）：读首字符擦成 ◊，跑去最右退一格核对并擦成 ◊，循环至全空接受！',
        trans: {
          ['q0,'+B]:['q6',B,'R'], 'q0,0':['q1',B,'R'], 'q0,1':['q2',B,'R'],
          'q1,0':['q1','0','R'], 'q1,1':['q1','1','R'], ['q1,'+B]:['q3',B,'L'],
          'q2,0':['q2','0','R'], 'q2,1':['q2','1','R'], ['q2,'+B]:['q4',B,'L'],
          'q3,0':['q5',B,'L'],
          'q4,1':['q5',B,'L'],
          'q5,0':['q5','0','L'], 'q5,1':['q5','1','L'], ['q5,'+B]:['q0',B,'R']
        }
      },
      add: {
        name: 'Ex 9.9: 一元加法 x+y',
        defInput: '110111',
        start: 'q0', accept: ['q4'],
        desc: '函数机（5 态）：输入 1ˣ01ʸ → 把中间 0 改 1，末尾 1 改 0，倒回首 1 停机（1ˣ⁺ʸ0）。',
        trans: {
          'q0,1':['q0','1','R'], 'q0,0':['q1','1','R'],
          'q1,1':['q1','1','R'], ['q1,'+B]:['q2',B,'L'],
          'q2,1':['q3','0','L'],
          'q3,1':['q3','1','L'], ['q3,'+B]:['q4',B,'R']
        }
      },
      dbl: {
        name: 'Ex 9.10: 一元翻倍 2x',
        defInput: '111',
        start: 'q0', accept: ['q3'],
        desc: '函数机（4 态）：先把所有 1→$，再从右往左逐个把 $ 还原回 1 并在末尾补 1，最终停在首 1。',
        trans: {
          'q0,1':['q0','$','R'], ['q0,'+B]:['q1',B,'L'],
          'q1,1':['q1','1','L'], 'q1,$':['q2','1','R'], ['q1,'+B]:['q3',B,'R'],
          'q2,1':['q2','1','R'], ['q2,'+B]:['q1','1','L']
        }
      },
      rev: {
        name: 'HW5 Q3: 串反转 f(w)=wᴿ',
        defInput: '011',
        start: 'q0', accept: ['q6'],
        desc: '函数机（7 态）：末尾立墙 # → 从 # 左边倒搬每个 0/1（原位标 X）抄到右侧末尾 → 最后擦干净 X 和 #，头正好停在 wᴿ 首字符！',
        trans: {
          'q0,0':['q0','0','R'], 'q0,1':['q0','1','R'], ['q0,'+B]:['q1','#','L'],
          'q1,X':['q1','X','L'], 'q1,0':['q2','X','R'], 'q1,1':['q3','X','R'], ['q1,'+B]:['q5',B,'R'],
          'q2,X':['q2','X','R'], 'q2,#':['q2','#','R'], 'q2,0':['q2','0','R'], 'q2,1':['q2','1','R'], ['q2,'+B]:['q4','0','L'],
          'q3,X':['q3','X','R'], 'q3,#':['q3','#','R'], 'q3,0':['q3','0','R'], 'q3,1':['q3','1','R'], ['q3,'+B]:['q4','1','L'],
          'q4,0':['q4','0','L'], 'q4,1':['q4','1','L'], 'q4,#':['q1','#','L'],
          'q5,X':['q5',B,'R'], 'q5,#':['q6',B,'R']
        }
      }
    };

    let mKey = 'rev', tape = [], head = 2, state = 'q0', stepCnt = 0, lastRule = '准备就绪，点击「单步」或「自动运行」', status = 'running', timer = null;

    function initMachine(customStr) {
      if (timer) { clearInterval(timer); timer = null; host.querySelector('#tm-play').textContent = '▶ 自动播放'; }
      const M = MACHINES[mKey];
      const str = customStr !== undefined ? customStr : M.defInput;
      tape = [B, B, ...(str ? str.split('') : [B]), B, B, B, B, B];
      head = 2;
      state = M.start;
      stepCnt = 0;
      status = 'running';
      lastRule = `初始 ID：q0 位于首格（输入 "${str || 'λ'}"）`;
      render();
    }

    function stepOnce() {
      if (status !== 'running') return;
      const M = MACHINES[mKey];
      if (head < 1) { tape.unshift(B); head++; }
      if (head >= tape.length - 1) { tape.push(B); }
      const sym = tape[head];
      const act = M.trans[`${state},${sym}`];
      if (!act) {
        status = M.accept.includes(state) ? 'accept' : 'reject';
        lastRule = status === 'accept'
          ? `✅ 在终态 ${state} 停机（终态无出边）→ ACCEPT！`
          : `❌ δ(${state}, ${sym}) 未定义，停机在非终态 ${state} → REJECT！`;
        render();
        return;
      }
      const [nq, nw, dir] = act;
      lastRule = `δ(${state}, ${sym}) = (${nq}, ${nw}, ${dir})`;
      tape[head] = nw;
      state = nq;
      head += (dir === 'R' ? 1 : -1);
      stepCnt++;
      if (M.accept.includes(state)) {
        status = 'accept';
        lastRule += ` → 进入终态 ${state}，停机 ACCEPT！`;
      } else if (stepCnt >= 200) {
        status = 'loop';
        lastRule = '⚠️ 已执行 200 步仍未停机（疑似死循环）！';
      }
      render();
    }

    function buildID() {
      let lo = 0, hi = tape.length - 1;
      while (lo < head && tape[lo] === B) lo++;
      while (hi > head && tape[hi] === B) hi--;
      const left = tape.slice(lo, head).join('');
      const right = tape.slice(head, hi + 1).join('');
      return `${left} ${state} ${right}`;
    }

    host.innerHTML = `
      <div class="viz-box">
        <div class="viz-head">
          <div>
            <div class="viz-title">交互教程 8：标准单带图灵机实时纸带模拟器（6 台讲义/作业真机可跑！）</div>
            <div class="viz-sub">严格遵守标准 TM 铁律：仅 L/R（无 S）、无 λ、终态无出边；可改任意测试串验证边界</div>
          </div>
          <span class="badge" id="tm-stat">Step 0</span>
        </div>
        <div class="viz-controls">
          ${Object.keys(MACHINES).map(k => `<button class="viz-btn ${k===mKey?'active':''}" data-m="${k}">${esc(MACHINES[k].name)}</button>`).join('')}
        </div>
        <div class="viz-controls">
          <label>输入串：<input class="viz-input" id="tm-in" value="${MACHINES[mKey].defInput}" style="width:120px"></label>
          <button class="viz-btn" id="tm-load">加载重置</button>
          <button class="viz-btn primary" id="tm-step">单步 ⊢</button>
          <button class="viz-btn" id="tm-play">▶ 自动播放</button>
        </div>
        <div class="viz-stage" id="tm-stage"></div>
        <div class="viz-explain" id="tm-note"></div>
      </div>`;

    function render() {
      const M = MACHINES[mKey];
      host.querySelector('#tm-stat').textContent = `Step ${stepCnt} · 状态 ${state}`;
      let cells = '<div class="tm-tape">';
      tape.forEach((ch, i) => {
        const isH = i === head;
        cells += `<div class="tm-cell-wrap"><div class="tm-ptr">${isH ? '▼ ' + esc(state) : ''}</div><div class="tm-cell ${isH?'head':''} ${ch===B?'blank':''}">${esc(ch)}</div><div class="tm-idx">${i - 2}</div></div>`;
      });
      cells += '</div>';
      const badge = status === 'accept' ? '<span class="chip hi">✅ HALT & ACCEPT</span>'
        : (status === 'reject' ? '<span class="chip bad">❌ HALT & REJECT</span>'
        : (status === 'loop' ? '<span class="chip bad">♾️ STEP LIMIT</span>' : '<span class="chip new">RUNNING</span>'));
      host.querySelector('#tm-stage').innerHTML = `
        <div style="font-size:12.5px;color:var(--muted);margin-bottom:4px">${esc(M.desc)}</div>
        ${cells}
        <div style="margin-top:8px;font-size:13px">当前 ID：<code>${esc(buildID())}</code> &nbsp; ${badge}</div>`;
      const note = host.querySelector('#tm-note');
      note.className = 'viz-explain ' + (status === 'accept' ? 'ok' : (status === 'reject' || status === 'loop' ? 'warn' : ''));
      note.innerHTML = `<strong>触发转移：</strong><code>${esc(lastRule)}</code>`;
    }

    host.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
      mKey = b.dataset.m;
      host.querySelector('#tm-in').value = MACHINES[mKey].defInput;
      host.querySelectorAll('[data-m]').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      initMachine();
    });
    host.querySelector('#tm-load').onclick = () => initMachine(host.querySelector('#tm-in').value.trim());
    host.querySelector('#tm-step').onclick = stepOnce;
    host.querySelector('#tm-play').onclick = () => {
      if (timer) { clearInterval(timer); timer = null; host.querySelector('#tm-play').textContent = '▶ 自动播放'; return; }
      if (status !== 'running') initMachine(host.querySelector('#tm-in').value.trim());
      host.querySelector('#tm-play').textContent = '⏸ 暂停';
      timer = setInterval(() => {
        stepOnce();
        if (status !== 'running') { clearInterval(timer); timer = null; host.querySelector('#tm-play').textContent = '▶ 自动播放'; }
      }, 240);
    };
    initMachine();
  },

  // =========================================================================
  // 9. M07: Cantor Diagonalization Interactive Flipper
  // =========================================================================
  'cantor-diag'(host) {
    const grid = [
      [1, 0, 0, 0, 1],
      [0, 1, 1, 0, 0],
      [1, 0, 1, 1, 0],
      [0, 1, 0, 1, 1],
      [1, 1, 0, 0, 0]
    ];
    host.innerHTML = `
      <div class="viz-box">
        <div class="viz-head">
          <div>
            <div class="viz-title">交互教程 9：康托尔对角线法翻转器（证明 2^(Σ*) 不可数）</div>
            <div class="viz-sub">点击红色对角线格翻转 0/1，看新构造的语言 L_new 为何永远与表格里每一行都不同</div>
          </div>
        </div>
        <div class="viz-stage" id="cd-stage"></div>
        <div class="viz-explain" id="cd-note"></div>
      </div>`;

    function render() {
      const flipped = grid.map((r, i) => 1 - r[i]);
      let html = `<table class="diag-tbl"><thead><tr><th>语言 \\ 串</th><th>w₁</th><th>w₂</th><th>w₃</th><th>w₄</th><th>w₅</th><th>…</th></tr></thead><tbody>`;
      for (let i = 0; i < 5; i++) {
        html += `<tr><th>L<sub>${i+1}</sub></th>`;
        for (let j = 0; j < 5; j++) {
          if (i === j) html += `<td class="diag-cell" data-d="${i}" title="点击翻转">${grid[i][j]}</td>`;
          else html += `<td>${grid[i][j]}</td>`;
        }
        html += `<td>…</td></tr>`;
      }
      html += `</tbody></table>`;
      host.querySelector('#cd-stage').innerHTML = html;
      host.querySelector('#cd-note').innerHTML =
        `对角线原特征向量：<code>${grid.map((r,i)=>r[i]).join('')}...</code> ⇒ 逐位取反构造新语言 <b><code>L_new = ${flipped.join('')}...</code></b>（对任意 i，<code>w_i ∈ L_new ⟺ w_i ∉ L_i</code>，故 <code>L_new ≠ L_i</code>，与“已列出全部语言”矛盾！）。`;
      host.querySelectorAll('[data-d]').forEach(td => td.onclick = () => {
        const i = +td.dataset.d; grid[i][i] = 1 - grid[i][i]; render();
      });
    }
    render();
  },

  // =========================================================================
  // 10. M07: Chomsky Hierarchy & Language Classifier Lab
  // =========================================================================
  'chomsky-lab'(host) {
    const LANGS = [
      { id: 'reg', label: 'a*b* / (0+10)*(λ+1)', level: 3, cls: 'Regular（Type 3）', auto: 'DFA ≡ NFA', gram: '右线性 / 左线性正则文法', det: '等价（NFA ≡ DFA）', closure: '并、交、补、差、连接、星号、反转全封闭', decide: '成员、判空、判无穷、等价全可判定' },
      { id: 'dcfl', label: '{aⁿcbⁿ : n ≥ 0}', level: 2.5, cls: 'DCFL（确定性上下文无关）', auto: 'DPDA（带中点分界符 c）', gram: '无二义 CFG（含 s-grammar 子类）', det: '严格弱于 NPDA（DCFL ⊊ CFL）', closure: '对补封闭、与正则交封闭；对并/交不封闭', decide: '成员 O(n)、判空、判无穷、等价均判定' },
      { id: 'cfl', label: '{wwᴿ : w ∈ {a,b}*}', level: 2, cls: 'CFL（Type 2 · 非 DCFL）', auto: 'NPDA（非确定性猜中点）', gram: 'CFG（任意 A → α）', det: 'NPDA ⊋ DPDA（无中点回文必非确定）', closure: '并、连接、星号、∩正则封闭；交/补/差不封闭！', decide: '成员(CYK O(n³))、判空、判无穷可判定；等价不可判定' },
      { id: 'csl', label: '{aⁿbⁿcⁿ} / {ww} / {aⁿ!}', level: 1, cls: 'CSL（Type 1 · 上下文有关）', auto: 'LBA（线性有界自动机，空间 O(|w|)）', gram: '上下文有关文法（|α| ≤ |β|）', det: '确定性 vs 非确定性 LBA 等价性至今是未解难题！', closure: '并、交、补（Immerman–Szelepcsényi）、连接、星号封闭', decide: '成员性可判定；判空不可判定' },
      { id: 're', label: '停机语言 / 任意可识别问题', level: 0, cls: 'RE（Type 0 · 递归可枚举）', auto: '标准 TM ≡ 多带 TM ≡ NTM ≡ UTM', gram: '无限制文法（Unrestricted）', det: '等价（NTM ≡ DTM，BFS 模拟慢指数倍）', closure: '并、交、连接、星号封闭；对补不封闭（Recursive 对补封闭）', decide: '普遍不可判定（停机问题、Rice 定理）' },
      { id: 'nonre', label: '对角线反例语言 L_diag', level: -1, cls: '非 RE（任何 TM 都无法识别）', auto: '无任何自动机/算法能识别', gram: '无任何有限文法能生成', det: '—', closure: '存在性由 2^(Σ*) 不可数 vs TM 可数保证', decide: '完全不可计算' }
    ];
    let cur = LANGS[2];
    host.innerHTML = `
      <div class="viz-box">
        <div class="viz-head">
          <div>
            <div class="viz-title">交互教程 10：乔姆斯基层级 & 自动机能力全景定位器</div>
            <div class="viz-sub">点击典型语言，一键核对：最小自动机、对应文法、确定性等价与否、闭包与判定性质</div>
          </div>
        </div>
        <div class="viz-controls">
          ${LANGS.map(l => `<button class="viz-btn ${l.id===cur.id?'active':''}" data-l="${l.id}">${esc(l.label)}</button>`).join('')}
        </div>
        <div class="viz-stage" id="ch-stage"></div>
      </div>`;

    function render() {
      const tiers = [
        { lv: 3, t: 'Type 3 · Regular (DFA≡NFA)' },
        { lv: 2.5, t: 'DCFL (DPDA)' },
        { lv: 2, t: 'Type 2 · CFL (NPDA)' },
        { lv: 1, t: 'Type 1 · CSL (LBA)' },
        { lv: 0, t: 'Type 0 · RE (TM≡NTM)' },
        { lv: -1, t: 'Non-RE (对角线存在)' }
      ];
      const bar = `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px">` +
        tiers.map(x => `<span class="chip ${x.lv===cur.level?'hi':(x.lv<cur.level?'':'')}" style="${x.lv===cur.level?'font-weight:800;transform:scale(1.03)':''}">${esc(x.t)}</span>`).join(' ⊊ ') + `</div>`;
      host.querySelector('#ch-stage').innerHTML = bar + `
        <table style="margin:0"><tbody>
          <tr><th style="width:160px">精确层级归属</th><td><b>${esc(cur.cls)}</b></td></tr>
          <tr><th>匹配自动机模型</th><td>${esc(cur.auto)}</td></tr>
          <tr><th>等价文法类型</th><td>${esc(cur.gram)}</td></tr>
          <tr><th>确定性 vs 非确定性</th><td>${esc(cur.det)}</td></tr>
          <tr><th>核心闭包性质</th><td>${esc(cur.closure)}</td></tr>
          <tr><th>判定问题现状</th><td>${esc(cur.decide)}</td></tr>
        </tbody></table>`;
    }
    host.querySelectorAll('[data-l]').forEach(b => b.onclick = () => {
      cur = LANGS.find(x => x.id === b.dataset.l);
      host.querySelectorAll('[data-l]').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); render();
    });
    render();
  }
};
