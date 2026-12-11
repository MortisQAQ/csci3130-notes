// CSCI3130 Final Review — Storage, Markdown/KaTeX/DOT/Mermaid Renderer, Mastery & Plan Tracker
window.ReviewStore = (() => {
  const KEY = 'csci3130_final_review_v1';
  let mem = {};
  function readAll() {
    try {
      const raw = window.localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : { ...mem };
    } catch {
      return { ...mem };
    }
  }
  function writeAll(obj) {
    mem = { ...obj };
    try {
      window.localStorage.setItem(KEY, JSON.stringify(obj));
    } catch {}
  }
  return {
    getAll: readAll,
    get(qid) { return readAll()[qid] || ''; },
    set(qid, val) {
      const all = readAll();
      if (!val) delete all[qid];
      else all[qid] = val;
      writeAll(all);
    },
    clearAll() { writeAll({}); }
  };
})();

window.PlanStore = (() => {
  const KEY = 'csci3130_final_plan_v1';
  let mem = {};
  function readAll() {
    try {
      const raw = window.localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : { ...mem };
    } catch {
      return { ...mem };
    }
  }
  function writeAll(obj) {
    mem = { ...obj };
    try {
      window.localStorage.setItem(KEY, JSON.stringify(obj));
    } catch {}
  }
  return {
    getAll: readAll,
    get(pid) { return !!readAll()[pid]; },
    set(pid, done) {
      const all = readAll();
      if (!done) delete all[pid];
      else all[pid] = true;
      writeAll(all);
    },
    clearAll() { writeAll({}); }
  };
})();

window.initReviewPage = async function initReviewPage() {
  const statusEl = document.getElementById('status');
  const rawScript = document.getElementById('source-md');

  // 1. Parse embedded markdown if present
  if (rawScript) {
    const raw = JSON.parse(rawScript.textContent);
    const store = [];
    let n = 0;

    function protectFence(s) {
      const fence = String.fromCharCode(96).repeat(3);
      return s.replace(new RegExp('(\\n?)(' + fence + '[\\s\\S]*?' + fence + '|~~~[\\s\\S]*?~~~)', 'g'), (m) => {
        const k = '@@FENCE' + n + '@@';
        store.push(marked.parse(m));
        n++;
        return '\n\n' + k + '\n\n';
      });
    }
    function protectWidgets(s) {
      return s.replace(/<div\s+class="viz-mount"[^>]*><\/div>/g, (m) => {
        const k = '@@WIDGET' + n + '@@';
        store.push(m);
        n++;
        return '\n\n' + k + '\n\n';
      });
    }
    function protectSvg(s) {
      return s.replace(/<svg\b[\s\S]*?<\/svg>/g, (m) => {
        const k = '@@SVG' + n + '@@';
        store.push(m);
        n++;
        return '<div class="diagram-card"><div class="diagram-svg">' + k + '</div></div>';
      });
    }
    function protectInlineCode(s) {
      return s.replace(/`[^`\n]+`/g, (m) => {
        const k = '@@CODE' + n + '@@';
        store.push(m);
        n++;
        return k;
      });
    }

    let prepared = protectFence(raw);
    prepared = protectWidgets(prepared);
    prepared = protectSvg(prepared);
    prepared = protectInlineCode(prepared);
    prepared = prepared.replace(/\$\$([\s\S]+?)\$\$|\$([^\n$]+?)\$/g, (m, a, b) => {
      const k = '@@MATH' + n + '@@';
      store.push({ math: a || b, display: !!a });
      n++;
      return k;
    });
    prepared = prepared.replace(/@@CODE(\d+)@@/g, (_, i) => store[+i]);

    let html = marked.parse(prepared, { gfm: true, breaks: false });
    html = html.replace(/@@MATH(\d+)@@/g, (_, i) => {
      const x = store[+i];
      try {
        return katex.renderToString(x.math, { displayMode: x.display, throwOnError: true, trust: false });
      } catch (e) {
        return '<span class="error">公式错误：' + String(e.message) + '</span>';
      }
    });
    html = html.replace(/(?:<p>)?@@FENCE(\d+)@@(?:<\/p>)?/g, (_, i) => store[+i]);
    html = html.replace(/(?:<p>)?@@SVG(\d+)@@(?:<\/p>)?/g, (_, i) => store[+i]);
    html = html.replace(/(?:<p>)?@@WIDGET(\d+)@@(?:<\/p>)?/g, (_, i) => store[+i]);

    document.getElementById('content').innerHTML = html;
  }

  const content = document.getElementById('content');
  let diagrams = 0, mermaids = 0;

  // 2. Render DOT and Mermaid code fences
  if (content) {
    let vizInstance = null;
    const pres = [...content.querySelectorAll('pre')];
    for (const pre of pres) {
      const code = pre.querySelector('code');
      if (!code) continue;
      const cls = code.className || '';
      const txt = code.textContent.trim();
      const isDot = /\blanguage-dot\b|\blanguage-graphviz\b/.test(cls) || (!/\blanguage-mermaid\b/.test(cls) && /^digraph\s|^strict\s+digraph\s|^graph\s+\w+\s*\{/.test(txt));
      const isMermaid = /\blanguage-mermaid\b/.test(cls) || (!isDot && /^(flowchart|graph|sequenceDiagram|stateDiagram|stateDiagram-v2|erDiagram)\b/.test(txt));

      if (isDot && window.Viz) {
        diagrams++;
        const card = document.createElement('section');
        card.className = 'diagram-card';
        card.innerHTML = '<div class="diagram-tools"><button type="button" class="zoom-in">放大</button><button type="button" class="zoom-out">缩小</button><button type="button" class="zoom-reset">重置</button><button type="button" class="source-toggle">查看 DOT</button></div><div class="diagram-svg"></div><div class="source"><pre></pre></div>';
        pre.replaceWith(card);
        card.querySelector('.source pre').textContent = txt;
        try {
          if (!vizInstance) vizInstance = await Viz.instance();
          const svg = vizInstance.renderSVGElement(txt);
          card.querySelector('.diagram-svg').append(svg);
          let scale = 1;
          const set = () => { svg.style.transform = 'scale(' + scale + ')'; };
          card.querySelector('.zoom-in').onclick = () => { scale = Math.min(2, +(scale + .15).toFixed(2)); set(); };
          card.querySelector('.zoom-out').onclick = () => { scale = Math.max(.5, +(scale - .15).toFixed(2)); set(); };
          card.querySelector('.zoom-reset').onclick = () => { scale = 1; set(); };
          card.querySelector('.source-toggle').onclick = () => card.querySelector('.source').classList.toggle('open');
        } catch (e) {
          card.querySelector('.diagram-svg').innerHTML = '<div class="error">DOT 渲染失败：' + String(e.message) + '</div>';
        }
      } else if (isMermaid && window.mermaid) {
        mermaids++;
        const card = document.createElement('section');
        card.className = 'diagram-card';
        const host = document.createElement('div');
        host.className = 'mermaid diagram-svg';
        host.textContent = txt;
        card.append(host);
        pre.replaceWith(card);
      }
    }

    if (mermaids > 0 && window.mermaid) {
      mermaid.initialize({ startOnLoad: false, securityLevel: 'loose', theme: 'neutral' });
      let mIdx = 0;
      for (const host of content.querySelectorAll('.mermaid')) {
        try {
          const r = await mermaid.render('m-' + (++mIdx), host.textContent);
          host.innerHTML = r.svg;
        } catch (e) {
          host.innerHTML = '<div class="error">Mermaid 渲染失败：' + String(e.message) + '</div>';
        }
      }
    }
  }

  // 3. Mount interactive visualizers
  if (window.mountVisualizers) {
    window.mountVisualizers();
  }

  // 4. Setup Question Cards Mastery Rating & Filtering
  const cards = [...document.querySelectorAll('.q-card[data-qid]')];
  function updatePageMastery() {
    const total = cards.length;
    if (!total) return;
    let ok = 0, fuzzy = 0, hard = 0;
    cards.forEach(card => {
      const qid = card.dataset.qid;
      const st = ReviewStore.get(qid);
      card.classList.remove('mastered', 'fuzzy', 'hard');
      if (st === 'ok') { card.classList.add('mastered'); ok++; }
      else if (st === 'fuzzy') { card.classList.add('fuzzy'); fuzzy++; }
      else if (st === 'hard') { card.classList.add('hard'); hard++; }

      card.querySelectorAll('.rate-btn').forEach(btn => {
        btn.classList.remove('on-hard', 'on-fuzzy', 'on-ok');
        if (btn.dataset.val === st) btn.classList.add('on-' + st);
      });
    });
    const pct = Math.round((ok / total) * 100);
    const bar = document.getElementById('page-mastery-bar');
    const txt = document.getElementById('page-mastery-text');
    const cnt = document.getElementById('page-mastery-cnt');
    if (bar) bar.style.width = pct + '%';
    if (txt) txt.textContent = `稳了 ${ok}/${total} (${pct}%)`;
    if (cnt) cnt.textContent = `模糊 ${fuzzy} · 不会 ${hard}`;
  }

  cards.forEach(card => {
    const qid = card.dataset.qid;
    let rateWrap = card.querySelector('.q-rate');
    if (!rateWrap) {
      const head = card.querySelector('.q-head');
      if (head) {
        rateWrap = document.createElement('div');
        rateWrap.className = 'q-rate';
        head.appendChild(rateWrap);
      }
    }
    if (rateWrap) {
      rateWrap.innerHTML =
        '<button type="button" class="rate-btn" data-val="hard">不会</button>' +
        '<button type="button" class="rate-btn" data-val="fuzzy">模糊</button>' +
        '<button type="button" class="rate-btn" data-val="ok">稳了</button>';
      rateWrap.querySelectorAll('.rate-btn').forEach(btn => {
        btn.onclick = () => {
          const curr = ReviewStore.get(qid);
          ReviewStore.set(qid, curr === btn.dataset.val ? '' : btn.dataset.val);
          updatePageMastery();
          applyQuestionFilter();
        };
      });
    }
  });

  let currFilter = 'all';
  function applyQuestionFilter() {
    cards.forEach(card => {
      const st = ReviewStore.get(card.dataset.qid);
      let show = true;
      if (currFilter === 'todo') show = st !== 'ok';
      else if (currFilter === 'hard') show = st === 'hard' || st === 'fuzzy';
      card.classList.toggle('hidden-by-filter', !show);
    });
  }
  document.querySelectorAll('[data-qfilter]').forEach(btn => {
    btn.onclick = () => {
      currFilter = btn.dataset.qfilter;
      document.querySelectorAll('[data-qfilter]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      applyQuestionFilter();
    };
  });
  updatePageMastery();

  // 5. Drill mode & Timer controls in top bar
  const drillBtn = document.getElementById('btn-drill');
  if (drillBtn) {
    drillBtn.onclick = () => {
      const on = drillBtn.classList.toggle('active');
      document.querySelectorAll('.q-card details').forEach(d => { d.open = false; });
      if (on) {
        const firstQ = document.querySelector('.q-card');
        if (firstQ) firstQ.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };
  }
  const expandBtn = document.getElementById('btn-expand');
  if (expandBtn) {
    expandBtn.onclick = () => {
      const on = expandBtn.classList.toggle('active');
      expandBtn.textContent = on ? '折叠全部解析' : '展开全部解析';
      document.querySelectorAll('.q-card details, details.worked-sol').forEach(d => { d.open = on; });
    };
  }
  const origBtn = document.getElementById('btn-orig');
  if (origBtn) {
    origBtn.onclick = () => {
      const shown = origBtn.classList.toggle('active');
      origBtn.textContent = shown ? '🌐 英文原文: 开' : '🌐 英文原文: 关';
      document.querySelectorAll('.q-orig').forEach(el => {
        el.classList.toggle('hidden-orig', !shown);
      });
    };
  }
  const timerBtn = document.getElementById('btn-timer');
  if (timerBtn) {
    let tid = null, secs = 0;
    timerBtn.onclick = () => {
      if (tid) {
        clearInterval(tid); tid = null;
        timerBtn.classList.remove('active');
        timerBtn.textContent = '⏱ 15m计时';
        return;
      }
      secs = 15 * 60;
      timerBtn.classList.add('active');
      const renderT = () => {
        const m = String(Math.floor(secs / 60)).padStart(2, '0');
        const s = String(secs % 60).padStart(2, '0');
        timerBtn.textContent = `⏱ ${m}:${s}`;
      };
      renderT();
      tid = setInterval(() => {
        secs--;
        if (secs <= 0) {
          clearInterval(tid); tid = null;
          timerBtn.textContent = '⏱ 时间到!';
          return;
        }
        renderT();
      }, 1000);
    };
  }

  // 6. TOC Generation
  const tocEl = document.getElementById('toc-list');
  if (tocEl && content) {
    const headings = [...content.querySelectorAll('h2,h3')];
    const cleanText = el => {
      const c = el.cloneNode(true);
      c.querySelectorAll('.katex-mathml, annotation').forEach(x => x.remove());
      return c.textContent.trim();
    };
    const slug = s => s.trim().toLowerCase().replace(/<[^>]+>/g, '').replace(/\s+/g, '-').replace(/[^\w\u4e00-\u9fff-]/g, '');
    const seen = {};
    headings.forEach(h => {
      const label = cleanText(h);
      const base = slug(label) || 'sec';
      const id = seen[base] != null ? base + '-' + (++seen[base]) : (seen[base] = 0, base);
      h.id = id;
      h.dataset.tocLabel = label;
    });
    tocEl.innerHTML = headings.map(h =>
      '<a href="#' + h.id + '" class="' + (h.tagName === 'H3' ? 'sub' : '') + '">' + h.dataset.tocLabel + '</a>'
    ).join('');
    const tocLinks = [...tocEl.querySelectorAll('a')];
    tocLinks.forEach(a => a.addEventListener('click', e => {
      e.preventDefault();
      const target = document.getElementById(a.getAttribute('href').slice(1));
      if (target) target.scrollIntoView({ behavior: 'smooth' });
    }));
    if ('IntersectionObserver' in window && headings.length) {
      const map = new Map(tocLinks.map(a => [a.getAttribute('href').slice(1), a]));
      const io = new IntersectionObserver(entries => {
        for (const en of entries) {
          if (en.isIntersecting) {
            tocLinks.forEach(x => x.classList.remove('active'));
            const a = map.get(en.target.id);
            if (a) a.classList.add('active');
          }
        }
      }, { rootMargin: '-64px 0px -75% 0px' });
      headings.forEach(h => io.observe(h));
    }
  }

  // 7. Progress bar & status
  const prog = document.getElementById('progress');
  const updateProg = () => {
    const d = document.documentElement;
    const max = d.scrollHeight - innerHeight;
    if (prog) prog.style.width = (max > 0 ? Math.min(100, Math.max(0, scrollY / max * 100)) : 0) + '%';
  };
  addEventListener('scroll', updateProg, { passive: true });
  updateProg();

  if (statusEl) {
    const parts = ['Ready ✓'];
    if (diagrams) parts.push(diagrams + ' DOT');
    if (mermaids) parts.push(mermaids + ' Mermaid');
    const vCnt = document.querySelectorAll('.viz-box').length;
    if (vCnt) parts.push(vCnt + ' 交互教程');
    statusEl.textContent = parts.join(' · ');
  }
};
