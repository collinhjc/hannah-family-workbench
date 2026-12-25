/* ============================================================
   app.js · 家庭财务管家（独立 PWA）
   功能：多级分类 / 双向记账 / 多粒度统计 / 组合查账 / 预算 / 备份
   数据：仅存本机 localStorage，记录以 AES-GCM 加密（不支持时回落明文）
   ============================================================ */
(function () {
  'use strict';
  const C = window.FinCats, D = C.D, money = C.money, short = C.short, pad = C.pad;
  const Charts = window.FinCharts;
  const OUT = C.OUT, IN = C.IN;

  /* ---------------- 基础 DOM ---------------- */
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  function el(tag, attrs, html) {
    const n = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      if (k === 'class') n.className = attrs[k];
      else if (attrs[k] != null && attrs[k] !== false) n.setAttribute(k, attrs[k]);
    }
    if (html != null) n.innerHTML = html;
    return n;
  }
  function toast(msg) {
    const t = el('div', { class: 'toast' }, esc(msg));
    $('#toastLayer').appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, 2000);
  }
  const Modal = {
    confirm(msg, okText) {
      return new Promise((res) => {
        const layer = $('#modalLayer');
        const mask = el('div', { class: 'modal-mask' });
        const box = el('div', { class: 'modal' });
        box.innerHTML = `<h3>确认</h3><p>${esc(msg)}</p>
          <div class="modal-act"><button class="btn ghost" data-a="no">取消</button>
          <button class="btn primary" data-a="yes">${esc(okText || '确定')}</button></div>`;
        layer.appendChild(mask); layer.appendChild(box);
        requestAnimationFrame(() => { mask.classList.add('on'); box.classList.add('on'); });
        const close = (v) => { mask.classList.remove('on'); box.classList.remove('on'); setTimeout(() => { mask.remove(); box.remove(); }, 320); res(v); };
        box.querySelector('[data-a=no]').onclick = () => close(false);
        box.querySelector('[data-a=yes]').onclick = () => close(true);
        mask.onclick = () => close(false);
      });
    },
    prompt(title, def, ph) {
      return new Promise((res) => {
        const layer = $('#modalLayer');
        const mask = el('div', { class: 'modal-mask' });
        const box = el('div', { class: 'modal' });
        box.innerHTML = `<h3>${esc(title)}</h3><input class="input" id="mi" value="${esc(def == null ? '' : def)}" placeholder="${esc(ph || '')}">
          <div class="modal-act" style="margin-top:14px"><button class="btn ghost" data-a="no">取消</button>
          <button class="btn primary" data-a="yes">保存</button></div>`;
        layer.appendChild(mask); layer.appendChild(box);
        requestAnimationFrame(() => { mask.classList.add('on'); box.classList.add('on'); });
        const inp = box.querySelector('#mi');
        const close = (v) => { mask.classList.remove('on'); box.classList.remove('on'); setTimeout(() => { mask.remove(); box.remove(); }, 320); res(v); };
        box.querySelector('[data-a=no]').onclick = () => close(null);
        box.querySelector('[data-a=yes]').onclick = () => close(inp.value.trim());
        inp.onkeydown = (e) => { if (e.key === 'Enter') close(inp.value.trim()); };
        mask.onclick = () => close(null);
        setTimeout(() => inp.focus(), 340);
      });
    }
  };
  const Sheet = {
    open(opts) {
      const layer = $('#sheetLayer');
      const mask = el('div', { class: 'sheet-mask' });
      const box = el('div', { class: 'sheet' });
      box.innerHTML = `<div class="sheet-grab"></div><div class="sheet-hd"><h3>${esc(opts.title || '')}</h3><button class="view-back" data-close>✕</button></div><div class="sheet-bd"></div>`;
      const bd = box.querySelector('.sheet-bd');
      if (typeof opts.body === 'string') bd.innerHTML = opts.body;
      else if (opts.body) bd.appendChild(opts.body);
      layer.appendChild(mask); layer.appendChild(box);
      requestAnimationFrame(() => { mask.classList.add('on'); box.classList.add('on'); });
      const close = () => { mask.classList.remove('on'); box.classList.remove('on'); setTimeout(() => { mask.remove(); box.remove(); }, 420); };
      box.querySelector('[data-close]').onclick = close; mask.onclick = close;
      let y0 = null;
      box.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; box.style.transition = 'none'; }, { passive: true });
      box.addEventListener('touchmove', (e) => { if (y0 != null) { const dy = e.touches[0].clientY - y0; if (dy > 0) box.style.transform = 'translateY(' + dy + 'px)'; } }, { passive: true });
      box.addEventListener('touchend', (e) => {
        const dy = y0 == null ? 0 : (e.changedTouches[0].clientY - y0);
        y0 = null; box.style.transition = ''; box.style.transform = '';
        if (dy > 110) close();
      });
      return { box, body: bd, close };
    }
  };
  const isStandalone = () => !!(navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches));
  /* 导出三通道：iOS 主屏 PWA 的 <a download> 不可靠，优先「分享到文件」，再下载、再复制兜底 */
  async function deliver(text, name, mime) {
    const blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    const doShare = async () => {
      try {
        if (navigator.share && navigator.canShare) {
          const f = new File([blob], name, { type: blob.type });
          if (navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: name }); return 'share'; }
        }
      } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
      return '';
    };
    const doDownload = () => {
      try {
        const url = URL.createObjectURL(blob);
        const a = el('a', { href: url, download: name });
        document.body.appendChild(a); a.click();
        setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) { } if (a.remove) a.remove(); }, 4000);
        return 'download';
      } catch (e) { return ''; }
    };
    let r = '';
    if (isStandalone()) { r = await doShare(); if (!r) r = doDownload(); }
    else { r = doDownload(); if (!r) r = await doShare(); }
    if (r === 'cancel') { toast('已取消分享'); return 'cancel'; }
    if (r) return r;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        toast('当前环境不支持保存文件，已复制内容，请粘贴到备忘录或文件 App 保存');
        return 'clipboard';
      }
    } catch (e) { }
    throw new Error('导出失败：当前环境不支持保存文件，请用 Safari 打开本页后重试');
  }

  /* ---------------- 存储（NS 与主应用 fw. 隔离） ---------------- */
  const NS = 'fin.';
  let DATA_ALERT = '';      // 数据层异常说明（设置页 / 总览提示条展示）
  let DATA_LOCK = false;    // 数据异常时禁止写入，保护仅存的原始副本
  const Store = {
    get(k, def) { try { const v = localStorage.getItem(NS + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
    raw(k, s) { try { localStorage.setItem(NS + k, s); return true; } catch (e) { return false; } },
    set(k, v) { return this.raw(k, JSON.stringify(v)); },
    getRaw(k) { try { return localStorage.getItem(NS + k); } catch (e) { return null; } },
    del(k) { try { localStorage.removeItem(NS + k); } catch (e) { } },
    keys() { try { return Object.keys(localStorage).filter((k) => k.startsWith(NS)).map((k) => k.slice(NS.length)); } catch (e) { return []; } },
    usage() { try { let n = 0; for (const k in localStorage) if (k.indexOf(NS) === 0) n += (k.length + String(localStorage[k]).length) * 2; return n; } catch (e) { return 0; } }
  };
  const Secure = (function () {
    const K = NS + 'secret';
    async function key() {
      if (!window.crypto || !crypto.subtle) return null;
      try {
        let raw = localStorage.getItem(K);
        if (!raw) { const a = new Uint8Array(32); crypto.getRandomValues(a); raw = Array.from(a).map((b) => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem(K, raw); }
        return crypto.subtle.importKey('raw', new Uint8Array(raw.match(/.{2}/g).map((h) => parseInt(h, 16))), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
      } catch (e) { return null; }
    }
    return {
      available() { return !!(window.crypto && crypto.subtle && location.protocol !== 'file:'); },
      async encrypt(s) { const k = await key(); if (!k) return { plain: s }; const iv = crypto.getRandomValues(new Uint8Array(12)); const d = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(s)); return { iv: Array.from(iv), data: Array.from(new Uint8Array(d)) }; },
      async decrypt(o) { if (!o || o.plain != null) return o && o.plain; const k = await key(); if (!k) return null; try { const p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(o.iv) }, k, new Uint8Array(o.data)); return new TextDecoder().decode(p); } catch (e) { return null; } }
    };
  })();

  let RECS = [];
  let ENC = false;
  let LAST_SAVED = [];  // 上一次成功落盘的快照：写入失败时把内存恢复到与磁盘一致
  async function loadRecs() {
    RECS = []; ENC = false; DATA_ALERT = ''; DATA_LOCK = false; LAST_SAVED = [];
    const raw = Store.get('rec', null);
    if (raw == null) return;
    let s = null;
    if (raw && raw.plain != null) s = raw.plain;
    else s = await Secure.decrypt(raw);
    if (s == null) {
      // 解密/读取失败：保留原始副本并锁定写入，避免下次记账把可恢复数据彻底覆盖
      try { if (Store.getRaw('rec.corrupt') == null) Store.raw('rec.corrupt', Store.getRaw('rec') || ''); } catch (e) { }
      DATA_LOCK = true;
      DATA_ALERT = '本地数据读取异常（常见于清理过浏览器数据或密钥丢失）。原始数据已另存保护，暂不写入新记录；请到「设置 → 备份与迁移」导入 JSON 备份恢复，或明确选择重建。';
      return;
    }
    try { RECS = JSON.parse(s) || []; if (!Array.isArray(RECS)) RECS = []; } catch (e) { RECS = []; }
    ENC = !(raw && raw.plain != null);
    LAST_SAVED = RECS.slice();
  }
  async function saveRecs() {
    if (DATA_LOCK) { RECS = LAST_SAVED.slice(); throw new Error('数据处于保护状态，请先在「设置 → 备份与迁移」恢复或重建，再继续记账。'); }
    RECS.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : (b.ts || 0) - (a.ts || 0));
    const prev = Store.getRaw('rec');
    let payload;
    try { payload = Secure.available() ? await Secure.encrypt(JSON.stringify(RECS)) : { plain: JSON.stringify(RECS) }; }
    catch (e) { payload = { plain: JSON.stringify(RECS) }; }
    ENC = !(payload.plain != null);
    const fail = (msg) => {
      RECS = LAST_SAVED.slice();
      if (prev != null) Store.raw('rec', prev);
      try { render(S.tab); } catch (e) { }
      throw new Error(msg);
    };
    if (!Store.raw('rec', JSON.stringify(payload))) return fail('本机存储空间已满，本次未保存。请先到「设置」导出 JSON 备份，再清理旧记录后重试。');
    // 写后回读校验：确保加密数据可解密且条数一致，否则回滚到上一次的正确值
    const back = Store.get('rec', null);
    const chk = back && (back.plain != null ? back.plain : await Secure.decrypt(back));
    if (chk == null) return fail('写入校验未通过，已回滚到上一次的正确数据。请导出备份后重试。');
    try { const arr = JSON.parse(chk); if (!Array.isArray(arr) || arr.length !== RECS.length) throw new Error('count'); }
    catch (e) { return fail('写入校验未通过，已回滚到上一次的正确数据。请导出备份后重试。'); }
    LAST_SAVED = RECS.slice();
    return true;
  }

  /* ---------------- 配置 ---------------- */
  const CFG = {
    custom: Store.get('custom', { out: [], in: [] }),
    accounts: Store.get('accounts', C.DEF_ACCOUNTS.slice()),
    members: Store.get('members', C.DEF_MEMBERS.slice()),
    tags: Store.get('tags', C.DEF_TAGS.slice()),
    budget: Store.get('budget', { total: 0, byCat: {} }),
    templates: Store.get('templates', [])
  };
  const saveCfg = (k) => Store.set(k, CFG[k]);
  const catsOf = (type) => (type === 'in' ? IN : OUT).concat(CFG.custom[type] || []);
  const catById = (type, id) => catsOf(type).find((c) => c.id === id);
  const catName = (type, id) => { const c = catById(type, id); return c ? c.n : (id || '未分类'); };
  const catIcon = (type, id) => { const c = catById(type, id); return c ? c.e : '📦'; };

  /* ---------------- 全局状态 ---------------- */
  const S = {
    tab: 'home',
    gran: 'month', cursor: D.today(), quick: 'thisMonth',
    statGran: 'month', statQuick: 'thisMonth', statBucket: 'month', statDim: 'overview',
    filter: { type: 'all', cat: '', sub: '', quick: 'thisMonth', from: '', to: '', min: '', max: '', kw: '', account: '', member: '', tag: '', sort: 'dateDesc' },
    group: 'month',
    limit: 60,
    add: { type: 'out', cat: 'food', sub: '', amount: '', date: D.today(), account: CFG.accounts[0], member: '', tags: [], note: '' }
  };

  /* ---------------- 周期 / 分桶 ---------------- */
  const GRANS = { day: '日', week: '周', month: '月', quarter: '季', year: '年' };
  function quickRange(q, today) {
    today = today || D.today();
    const d = D.parse(today);
    const y = d.getFullYear(), m = d.getMonth() + 1;
    const qm = Math.floor((m - 1) / 3) * 3 + 1;
    switch (q) {
      case 'today': return { start: today, end: today, label: '今天 ' + D.md(today) };
      case '7d': return { start: D.addDays(today, -6), end: today, label: '近 7 天' };
      case '30d': return { start: D.addDays(today, -29), end: today, label: '近 30 天' };
      case 'thisMonth': return { start: D.monthStart(today), end: D.monthEnd(today), label: `${y}年${m}月` };
      case 'lastMonth': { const p = D.addMonths(today, -1); return { start: D.monthStart(p), end: D.monthEnd(p), label: D.monthKey(p).replace('-', '年') + '月' }; }
      case 'thisQuarter': return { start: D.quarterStart(today), end: D.quarterEnd(today), label: `${y}年 第${Math.floor((m - 1) / 3) + 1}季度` };
      case 'lastQuarter': { const p = D.addMonths(today, -3); return { start: D.quarterStart(p), end: D.quarterEnd(p), label: '上季度' }; }
      case 'thisYear': return { start: D.yearStart(today), end: D.yearEnd(today), label: `${y}年` };
      case 'lastYear': return { start: `${y - 1}-01-01`, end: `${y - 1}-12-31`, label: `${y - 1}年` };
      case 'all': return { start: '1900-01-01', end: '2199-12-31', label: '全部时间' };
      default: return null;
    }
  }
  function granRange(gran, cursor) {
    switch (gran) {
      case 'day': return { start: cursor, end: cursor, label: D.cn(cursor) };
      case 'week': { const s = D.weekStart(cursor); return { start: s, end: D.addDays(s, 6), label: `${D.md(s)} - ${D.addDays(s, 6)} 这一周` }; }
      case 'month': return { start: D.monthStart(cursor), end: D.monthEnd(cursor), label: D.monthKey(cursor).replace('-', '年') + '月' };
      case 'quarter': return { start: D.quarterStart(cursor), end: D.quarterEnd(cursor), label: D.quarterKey(cursor).replace('-Q', '年 第') + '季度' };
      case 'year': return { start: D.yearStart(cursor), end: D.yearEnd(cursor), label: D.yearKey(cursor) + '年' };
    }
  }
  function currentRange() {
    if (S.quick === 'custom') return { start: S.filter.from || D.today(), end: S.filter.to || D.today(), label: '自定义区间' };
    return quickRange(S.quick, S.cursor) || granRange(S.gran, S.cursor);
  }
  function shiftPeriod(n) {
    if (S.quick !== 'custom' && quickRange(S.quick)) {
      // 快捷周期按同长度平移
      const r = quickRange(S.quick, S.cursor);
      const len = D.diffDays(r.start, r.end) + 1;
      S.cursor = D.addDays(S.cursor, n * (S.quick === 'thisYear' || S.quick === 'lastYear' ? 365 : S.quick === 'thisQuarter' || S.quick === 'lastQuarter' ? 91 : S.quick === 'thisMonth' || S.quick === 'lastMonth' ? 30 : len));
      S.quick = 'custom'; S.filter.from = D.addDays(r.start, n * len); S.filter.to = D.addDays(r.end, n * len);
      return;
    }
    if (S.gran === 'day') S.cursor = D.addDays(S.cursor, n);
    else if (S.gran === 'week') S.cursor = D.addDays(S.cursor, n * 7);
    else if (S.gran === 'month') S.cursor = D.addMonths(S.cursor, n);
    else if (S.gran === 'quarter') S.cursor = D.addMonths(S.cursor, n * 3);
    else S.cursor = D.addMonths(S.cursor, n * 12);
  }
  function periodOf(gran, quick, cursor, from, to) {
    if (quick === 'custom') return { start: from || D.today(), end: to || D.today(), label: '自定义区间' };
    if (quick && quickRange(quick, cursor)) return quickRange(quick, cursor);
    return granRange(gran, cursor);
  }
  function groupKey(date, g) {
    if (g === 'day') return date;
    if (g === 'week') return D.weekStart(date);
    if (g === 'month') return D.monthKey(date);
    if (g === 'quarter') return D.quarterKey(date);
    return D.yearKey(date);
  }
  function bucketLabel(key, g) {
    if (g === 'day') return D.md(key);
    if (g === 'week') return D.md(key) + '周';
    if (g === 'month') return key.split('-')[1] + '月';
    if (g === 'quarter') return key.split('-')[1];
    return key + '年';
  }
  function bucketsOf(start, end, g) {
    const map = new Map();
    let cur = start < '1900-01-01' ? '1900-01-01' : start;
    let guard = 0;
    while (cur <= end && guard++ < 9000) {
      const k = groupKey(cur, g);
      if (!map.has(k)) map.set(k, { key: k, label: bucketLabel(k, g), start: cur, end: cur });
      else { const b = map.get(k); if (cur > b.end) b.end = cur; if (cur < b.start) b.start = cur; }
      cur = D.addDays(cur, 1);
    }
    return Array.from(map.values());
  }
  function autoGran(start, end) {
    const n = D.diffDays(start, end);
    if (n <= 14) return 'day';
    if (n <= 120) return 'week';
    if (n <= 900) return 'month';
    return 'year';
  }

  /* ---------------- 聚合 ---------------- */
  const inR = (r, rg) => r.date >= rg.start && r.date <= rg.end;
  function aggr(list) {
    const o = { income: 0, expense: 0, bal: 0, n: list.length, nIn: 0, nOut: 0, maxOut: 0, maxIn: 0, byCat: {}, bySub: {}, byAccount: {}, byMember: {}, byTag: {}, byDate: {} };
    list.forEach((r) => {
      const a = Number(r.amount) || 0;
      if (r.type === 'in') { o.income += a; o.nIn++; if (a > o.maxIn) o.maxIn = a; }
      else { o.expense += a; o.nOut++; if (a > o.maxOut) o.maxOut = a; }
      const ck = r.type + ':' + r.cat; o.byCat[ck] = (o.byCat[ck] || 0) + a;
      const sk = r.type + ':' + r.cat + ':' + (r.sub || ''); o.bySub[sk] = (o.bySub[sk] || 0) + a;
      if (r.account) o.byAccount[r.account] = (o.byAccount[r.account] || 0) + a;
      if (r.member) o.byMember[r.member] = (o.byMember[r.member] || 0) + a;
      (r.tags || []).forEach((t) => { o.byTag[t] = (o.byTag[t] || 0) + a; });
      if (!o.byDate[r.date]) o.byDate[r.date] = { in: 0, out: 0 };
      o.byDate[r.date][r.type === 'in' ? 'in' : 'out'] += a;
    });
    o.bal = o.income - o.expense;
    return o;
  }
  const sum = (a) => a.reduce((s, x) => s + x, 0);
  function seriesFor(list, buckets, type) {
    return buckets.map((b) => sum(list.filter((r) => r.type === type && r.date >= b.start && r.date <= b.end).map((r) => r.amount)));
  }
  function ranked(byObj, type, limit) {
    return Object.keys(byObj).filter((k) => k.indexOf(type + ':') === 0)
      .map((k) => ({ key: k.slice(type.length + 1), value: byObj[k] }))
      .sort((a, b) => b.value - a.value).slice(0, limit || 99);
  }

  /* ---------------- 筛选 ---------------- */
  function filterRecs(f) {
    const rg = periodOf('month', f.quick, S.cursor, f.from, f.to);
    const kw = (f.kw || '').trim().toLowerCase();
    let list = RECS.filter((r) => {
      if (f.type !== 'all' && r.type !== f.type) return false;
      if (f.cat && r.cat !== f.cat) return false;
      if (f.sub && r.sub !== f.sub) return false;
      if (!f.quick || f.quick !== 'all') { if (r.date < rg.start || r.date > rg.end) return false; }
      if (f.from && r.date < f.from) return false;
      if (f.to && r.date > f.to) return false;
      if (f.min && r.amount < Number(f.min)) return false;
      if (f.max && r.amount > Number(f.max)) return false;
      if (f.account && r.account !== f.account) return false;
      if (f.member && r.member !== f.member) return false;
      if (f.tag && (r.tags || []).indexOf(f.tag) < 0) return false;
      if (kw) {
        const hay = [r.note, (r.tags || []).join(' '), catName(r.type, r.cat), r.sub, r.account, r.member].join(' ').toLowerCase();
        if (hay.indexOf(kw) < 0) return false;
      }
      return true;
    });
    const s = f.sort;
    list.sort((a, b) => {
      if (s === 'dateAsc') return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
      if (s === 'amtDesc') return b.amount - a.amount;
      if (s === 'amtAsc') return a.amount - b.amount;
      return a.date < b.date ? 1 : a.date > b.date ? -1 : (b.ts || 0) - (a.ts || 0);
    });
    return list;
  }

  /* ---------------- 通用片段 ---------------- */
  const quickChips = (sel) => [['today', '今天'], ['7d', '近7天'], ['30d', '近30天'], ['thisMonth', '本月'], ['lastMonth', '上月'], ['thisQuarter', '本季'], ['thisYear', '本年'], ['all', '全部']]
    .map(([k, n]) => `<button class="chip mini${sel === k ? ' on' : ''}" data-q="${k}">${n}</button>`).join('');
  const statLine = (label, value, cls) => `<div class="kv"><span>${esc(label)}</span><b class="${cls || ''}">${value}</b></div>`;
  function rankHtml(items, type, total, onPick) {
    if (!items.length) return `<div class="empty"><p>暂无数据</p></div>`;
    const max = items[0].value || 1;
    return `<div class="rank">` + items.map((it) => {
      const nm = it.key.indexOf(':') >= 0 ? it.key.split(':').slice(0, 2).join(' · ') : catName(type, it.key);
      const em = it.key.indexOf(':') >= 0 ? catIcon(type, it.key.split(':')[0]) : catIcon(type, it.key);
      return `<div class="rank-row" ${onPick ? `data-pick="${esc(it.key)}"` : ''}>
        <div class="rank-nm">${em} <b>${esc(nm)}</b></div>
        <div class="rank-track"><i style="width:${Math.max(2, it.value / max * 100)}%;background:${C.colorOf(type, it.key.indexOf(':') >= 0 ? it.key.split(':')[0] : it.key)}"></i></div>
        <div class="rank-v">${esc(money(it.value))}<span class="muted tiny"> ${total ? '·' + Math.round(it.value / total * 100) + '%' : ''}</span></div>
      </div>`;
    }).join('') + `</div>`;
  }
  function setTab(p) {
    S.tab = p;
    $$('#tabbar .tab').forEach((b) => b.classList.toggle('is-active', b.dataset.p === p));
    $$('.page').forEach((s) => s.classList.toggle('is-active', s.id === 'page-' + p));
    render(p);
    window.scrollTo(0, 0);
  }
  function render(p) {
    try {
      if (p === 'home') renderHome();
      else if (p === 'query') renderQuery();
      else if (p === 'stats') renderStats();
      else if (p === 'add') renderAdd();
      else if (p === 'set') renderSet();
    } catch (e) {
      console.error(e);
      $('#page-' + p).innerHTML = `<div class="empty"><p>页面加载失败：${esc(e.message)}</p></div>`;
    }
  }
  function refreshAll() { render(S.tab); }

  /* ============================================================
     页面一：总览
     ============================================================ */
  function renderHome() {
    const box = $('#page-home');
    const rg = S.quick === 'custom'
      ? { start: S.filter.from || D.today(), end: S.filter.to || D.today(), label: '自定义区间' }
      : (quickRange(S.quick, S.cursor) || granRange(S.gran, S.cursor));
    const list = RECS.filter((r) => inR(r, rg));
    const a = aggr(list);
    const days = Math.max(1, D.diffDays(rg.start, rg.end) + 1);
    const rate = a.income > 0 ? (a.bal / a.income * 100) : 0;

    let html = statusBanner() + `<div class="card">
      <div class="row" style="margin-bottom:10px"><b style="font-size:15px">收支总览</b><span class="spacer"></span>
        <span class="badge ${ENC ? 'ok' : ''}">${ENC ? 'AES-GCM 加密' : '本机存储'}</span></div>
      <div class="seg" id="granSeg">${Object.keys(GRANS).map((g) => `<button class="${S.gran === g && S.quick === 'custom' ? 'on' : ''}" data-g="${g}">${GRANS[g]}</button>`).join('')}</div>
      <div class="row" style="margin-top:11px;gap:6px">
        <button class="btn sm ghost" id="prev" style="width:38px">‹</button>
        <div style="flex:1;text-align:center;font-size:14px;font-weight:700">${esc(rg.label)}</div>
        <button class="btn sm ghost" id="next" style="width:38px">›</button>
      </div>
      <div class="chips" style="margin-top:10px">${quickChips(S.quick)}<button class="chip mini${S.quick === 'custom' ? ' on' : ''}" data-q="custom">自定义</button></div>
      <div id="customRg" class="field-2 ${S.quick === 'custom' ? '' : 'hidden'}" style="margin-top:10px">
        <div class="field" style="margin:0"><label>开始</label><input class="input" type="date" id="rgFrom" value="${esc(S.filter.from || rg.start)}"></div>
        <div class="field" style="margin:0"><label>结束</label><input class="input" type="date" id="rgTo" value="${esc(S.filter.to || rg.end)}"></div>
      </div>
    </div>`;

    html += `<div class="stats">
      <div class="stat neg"><b>${esc(short(a.income))}</b><span>总收入</span></div>
      <div class="stat pos"><b>${esc(short(a.expense))}</b><span>总支出</span></div>
      <div class="stat ${a.bal >= 0 ? 'neg' : 'pos'}"><b>${esc(short(a.bal))}</b><span>${a.bal >= 0 ? '结余' : '超支'}</span></div>
    </div>
    <div class="card" style="margin-top:12px">
      ${statLine('结余率', (a.income > 0 ? rate.toFixed(1) + '%' : '—'), a.bal >= 0 ? 'amt-in' : 'amt-out')}
      ${statLine('记录笔数', a.n + ' 笔（收 ' + a.nIn + ' / 支 ' + a.nOut + '）')}
      ${statLine('日均支出', money(a.expense / days) + ' 元')}
      ${statLine('笔均支出', money(a.nOut ? a.expense / a.nOut : 0) + ' 元')}
      ${statLine('最大单笔支出', money(a.maxOut) + ' 元', 'amt-out')}
    </div>`;

    /* 环比 / 同比 */
    const len = D.diffDays(rg.start, rg.end) + 1;
    const prevRg = { start: D.addDays(rg.start, -len), end: D.addDays(rg.start, -1) };
    const yoyRg = { start: D.addMonths(rg.start, -12), end: D.addMonths(rg.end, -12) };
    const pa = aggr(RECS.filter((r) => inR(r, prevRg)));
    const ya = aggr(RECS.filter((r) => inR(r, yoyRg)));
    const chg = (x, y) => y > 0 ? ((x - y) / y * 100).toFixed(1) + '%' : '—';
    html += `<div class="sec"><h3>周期对比</h3><span class="sub">环比 / 同比</span></div>
      <div class="card">
        <div class="kv"><span>上期支出</span><b>${esc(money(pa.expense))} 元</b></div>
        <div class="kv"><span>支出环比</span><b class="${(a.expense - pa.expense) > 0 ? 'amt-out' : 'amt-in'}">${pa.expense > 0 ? (a.expense - pa.expense >= 0 ? '+' : '') + chg(a.expense, pa.expense) : '—'}</b></div>
        <div class="kv"><span>去年同期支出</span><b>${esc(money(ya.expense))} 元</b></div>
        <div class="kv"><span>支出同比</span><b class="${(a.expense - ya.expense) > 0 ? 'amt-out' : 'amt-in'}">${ya.expense > 0 ? (a.expense - ya.expense >= 0 ? '+' : '') + chg(a.expense, ya.expense) : '—'}</b></div>
      </div>`;

    /* 预算进度（按月） */
    const bt = Number(CFG.budget.total) || 0;
    if (bt > 0) {
      const mrg = { start: D.monthStart(rg.start), end: D.monthEnd(rg.start) };
      const mExp = aggr(RECS.filter((r) => inR(r, mrg) && r.type === 'out')).expense;
      const pct = Math.min(100, mExp / bt * 100);
      html += `<div class="sec"><h3>本月预算</h3><span class="sub">${esc(money(mExp))} / ${esc(money(bt))}</span></div>
        <div class="card"><div class="bar"><i class="${mExp > bt ? 'over' : ''}" style="width:${pct}%"></i></div>
        <div class="tiny muted" style="margin-top:8px">${mExp > bt ? '已超支 ' + esc(money(mExp - bt)) + ' 元' : '剩余 ' + esc(money(bt - mExp)) + ' 元 · 已用 ' + pct.toFixed(0) + '%'}</div></div>`;
    }

    /* 趋势 */
    const bg = autoGran(rg.start, rg.end);
    const buckets = bucketsOf(rg.start, rg.end, bg);
    html += `<div class="sec"><h3>收支趋势</h3><span class="sub">按${GRANS[bg]} · ${buckets.length} 个区间</span></div>
      <div class="chart-box"><canvas id="hTrend"></canvas></div>
      <div class="legend"><span><i style="background:var(--out)"></i>支出</span><span><i style="background:var(--in)"></i>收入</span></div>`;

    /* 结构 + 排行 */
    const outs = ranked(a.byCat, 'out');
    const ins = ranked(a.byCat, 'in');
    html += `<div class="sec"><h3>支出结构</h3><span class="sub">点分类可查账</span></div>
      <div class="chart-box"><canvas id="hDonut"></canvas></div>
      <div class="card" style="margin-top:12px" id="hRank">${rankHtml(outs.slice(0, 10), 'out', a.expense, true)}</div>`;
    if (ins.length) html += `<div class="sec"><h3>收入结构</h3><span class="sub">点分类可查账</span></div><div class="card" id="hInRank">${rankHtml(ins.slice(0, 8), 'in', a.income, true)}</div>`;

    /* 日历热力 */
    html += `<div class="sec"><h3>每日支出热力</h3><span class="sub">${esc(rg.label)}</span></div>
      <div class="card" id="hCal"></div>`;

    /* 最近流水 */
    const recent = list.slice().sort((x, y) => x.date < y.date ? 1 : -1).slice(0, 8);
    html += `<div class="sec"><h3>最近记录</h3><span class="sub">点按可编辑</span></div>`;
    html += recent.length ? `<div class="list">${recent.map(recRow).join('')}</div>` : `<div class="empty"><p>本期还没有记录，点下方「＋ 记一笔」开始</p></div>`;

    box.innerHTML = html;

    /* 图表 */
    const bl = buckets.map((b) => b.label);
    if (bg === 'day' || bg === 'week') Charts.line($('#hTrend'), { labels: bl, series: [{ data: seriesFor(list, buckets, 'out'), color: C.SERIES.out }, { data: seriesFor(list, buckets, 'in'), color: C.SERIES.in }], h: 185, fmt: (v) => short(v) });
    else Charts.bars($('#hTrend'), { labels: bl, series: [{ data: seriesFor(list, buckets, 'out'), color: C.SERIES.out }, { data: seriesFor(list, buckets, 'in'), color: C.SERIES.in }], h: 185, fmt: (v) => short(v) });
    Charts.donut($('#hDonut'), { items: outs.map((x) => ({ label: catName('out', x.key), value: x.value, color: C.colorOf('out', x.key) })), center: short(a.expense), sub: '总支出', h: 200 });
    drawCal($('#hCal'), rg, a.byDate);

    /* 事件 */
    $$('#granSeg button').forEach((b) => b.onclick = () => { S.gran = b.dataset.g; S.quick = 'custom'; const r = granRange(S.gran, S.cursor); S.filter.from = r.start; S.filter.to = r.end; renderHome(); });
    $('#prev').onclick = () => { shiftPeriod(-1); renderHome(); };
    $('#next').onclick = () => { shiftPeriod(1); renderHome(); };
    $$('[data-q]', box).forEach((b) => b.onclick = () => {
      S.quick = b.dataset.q;
      if (S.quick === 'custom') { const r = granRange(S.gran, S.cursor); S.filter.from = r.start; S.filter.to = r.end; }
      renderHome();
    });
    if (S.quick === 'custom') {
      $('#rgFrom').onchange = (e) => { S.filter.from = e.target.value; renderHome(); };
      $('#rgTo').onchange = (e) => { S.filter.to = e.target.value; renderHome(); };
    }
    const bindPicks = (root) => $$('[data-pick]', root).forEach((n) => n.onclick = () => {
      const k = n.dataset.pick;
      const type = $('#hInRank') && $('#hInRank').contains(n) ? 'in' : 'out';
      S.filter.type = type; S.filter.cat = k.indexOf(':') >= 0 ? k.split(':')[0] : k;
      S.filter.sub = k.indexOf(':') >= 0 ? k.split(':')[1] || '' : '';
      S.filter.quick = 'all'; setTab('query'); toast('已定位到「' + catName(type, S.filter.cat) + '」');
    });
    if ($('#goBackup')) $('#goBackup').onclick = exportJson;
    if ($('#goRecover')) $('#goRecover').onclick = () => { setTab('set'); setTimeout(() => { const n = $('#sImpJson'); if (n && n.scrollIntoView) n.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 120); };
    bindPicks($('#hRank')); if ($('#hInRank')) bindPicks($('#hInRank'));
    $$('.item[data-id]', box).forEach((n) => n.onclick = (e) => { if (e.target.classList.contains('it-x')) return; openEdit(n.dataset.id); });
    $$('.it-x', box).forEach((n) => n.onclick = async (e) => { e.stopPropagation(); const it = n.closest('.item'); if (await Modal.confirm('删除这笔记录？', '删除')) { RECS = RECS.filter((x) => x.id !== it.dataset.id); await saveRecs(); toast('已删除'); renderHome(); } });
  }

  function drawCal(box, rg, byDate) {
    const start = rg.start < '1900-01-01' ? D.today() : rg.start;
    const calStart = D.weekStart(start);
    const end = rg.end > '2199-01-01' ? D.monthEnd(D.today()) : rg.end;
    const cells = Math.min(98, D.diffDays(calStart, end) + 1);
    const vals = Object.keys(byDate).map((k) => byDate[k].out).filter((v) => v > 0);
    const max = Math.max(1, ...vals);
    let h = `<div class="cal">` + ['一', '二', '三', '四', '五', '六', '日'].map((x) => `<div class="hd">${x}</div>`).join('');
    for (let i = 0; i < cells; i++) {
      const day = D.addDays(calStart, i);
      const v = (byDate[day] || {}).out || 0;
      const alpha = v > 0 ? .25 + .75 * (v / max) : 0;
      const col = v > 0 ? `background:rgba(217,122,92,${alpha.toFixed(2)});color:${alpha > .55 ? '#fff' : 'var(--fg2)'}` : '';
      h += `<div class="cell ${v > 0 ? 'on' : ''}" style="${col}" title="${day} 支出 ${money(v)}">${D.parse(day).getDate()}</div>`;
    }
    h += `</div><div class="tiny muted" style="margin-top:9px;line-height:1.7">颜色越深代表当日支出越高；共 ${vals.length} 天有支出记录。</div>`;
    box.innerHTML = h;
  }

  function recRow(r) {
    const em = catIcon(r.type, r.cat);
    const sub = r.sub ? ' · ' + r.sub : '';
    const tags = (r.tags || []).length ? ' · ' + r.tags.join('/') : '';
    return `<div class="item" data-id="${esc(r.id)}">
      <div class="it-ico">${em}</div>
      <div class="it-main"><div class="it-t">${esc(catName(r.type, r.cat))}<span class="tiny muted">${esc(sub)} · ${esc(D.md(r.date))}</span></div>
        <div class="it-s ellip">${esc(r.note || (r.account || '') + (r.member ? ' · ' + r.member : '') + tags || '无备注')}</div></div>
      <div class="it-v ${r.type === 'in' ? 'amt-in' : 'amt-out'}">${r.type === 'in' ? '+' : '-'}${esc(money(r.amount))}</div>
      <button class="it-x">×</button></div>`;
  }

  /* ============================================================
     页面二：查账（多条件组合 + 阶段性小计 + 明细）
     ============================================================ */
  function renderQuery() {
    const box = $('#page-query'); const f = S.filter;
    const list = filterRecs(f);
    const a = aggr(list);
    const rg = periodOf('month', f.quick, S.cursor, f.from, f.to);
    const periodAll = aggr(RECS.filter((r) => inR(r, rg)));
    const denom = f.type === 'in' ? periodAll.income : f.type === 'out' ? periodAll.expense : periodAll.income + periodAll.expense;
    const shareAmt = f.type === 'in' ? a.income : f.type === 'out' ? a.expense : (a.income + a.expense);
    const share = denom > 0 ? (shareAmt / denom * 100) : 0;
    const catOpts = (t) => catsOf(t).map((c) => `<option value="${esc(c.id)}"${f.cat === c.id ? ' selected' : ''}>${esc(c.e + ' ' + c.n)}</option>`).join('');
    const subOpts = (() => { const c = catById(f.type === 'in' ? 'in' : 'out', f.cat) || catById('out', f.cat); if (!c) return ''; return c.subs.map((s) => `<option value="${esc(s)}"${f.sub === s ? ' selected' : ''}>${esc(s)}</option>`).join(''); })();
    const gt = ['day', 'week', 'month', 'quarter', 'year'];

    let html = `<div class="card">
      <div class="row" style="margin-bottom:10px"><b style="font-size:15px">组合查账</b><span class="spacer"></span>
        <button class="btn xs ghost" id="fReset">重置</button></div>
      <div class="seg" id="fType" style="margin-bottom:12px">
        <button class="${f.type === 'all' ? 'on' : ''}" data-t="all">全部</button>
        <button class="${f.type === 'out' ? 'on' : ''}" data-t="out">支出</button>
        <button class="${f.type === 'in' ? 'on' : ''}" data-t="in">收入</button></div>
      <div class="field-2">
        <div class="field"><label>大类</label><select class="input" id="fCat"><option value="">全部大类</option>${catOpts(f.type === 'in' ? 'in' : 'out')}</select></div>
        <div class="field"><label>子类</label><select class="input" id="fSub"><option value="">全部子类</option>${subOpts}</select></div>
      </div>
      <div class="field"><label>时间范围（快捷）</label><div class="chips" id="fQuick">${quickChips(f.quick)}<button class="chip mini${f.quick === 'custom' ? ' on' : ''}" data-q="custom">自定义</button></div></div>
      <div class="field-2 ${f.quick === 'custom' ? '' : 'hidden'}" id="fRange">
        <div class="field"><label>开始日期</label><input class="input" type="date" id="fFrom" value="${esc(f.from)}"></div>
        <div class="field"><label>结束日期</label><input class="input" type="date" id="fTo" value="${esc(f.to)}"></div>
      </div>
      <div class="field-2">
        <div class="field"><label>最小金额</label><input class="input" type="number" inputmode="decimal" id="fMin" value="${esc(f.min)}" placeholder="不限"></div>
        <div class="field"><label>最大金额</label><input class="input" type="number" inputmode="decimal" id="fMax" value="${esc(f.max)}" placeholder="不限"></div>
      </div>
      <div class="field"><label>关键词（备注 / 标签 / 分类 / 账户）</label><input class="input" id="fKw" value="${esc(f.kw)}" placeholder="如：超市、奶粉、报销"></div>
      <div class="field-2">
        <div class="field"><label>账户</label><select class="input" id="fAccount"><option value="">全部账户</option>${CFG.accounts.map((x) => `<option value="${esc(x)}"${f.account === x ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
        <div class="field"><label>成员</label><select class="input" id="fMember"><option value="">全部成员</option>${CFG.members.map((x) => `<option value="${esc(x)}"${f.member === x ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
      </div>
      <div class="field"><label>标签</label><div class="chips" id="fTags"><button class="chip mini${!f.tag ? ' on' : ''}" data-tag="">不限</button>${CFG.tags.map((x) => `<button class="chip mini${f.tag === x ? ' on' : ''}" data-tag="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>
      <div class="field" style="margin-bottom:0"><label>排序</label><select class="input" id="fSort">
        <option value="dateDesc"${f.sort === 'dateDesc' ? ' selected' : ''}>日期（新 → 旧）</option>
        <option value="dateAsc"${f.sort === 'dateAsc' ? ' selected' : ''}>日期（旧 → 新）</option>
        <option value="amtDesc"${f.sort === 'amtDesc' ? ' selected' : ''}>金额（高 → 低）</option>
        <option value="amtAsc"${f.sort === 'amtAsc' ? ' selected' : ''}>金额（低 → 高）</option></select></div>
    </div>`;

    /* 结果汇总 */
    html += `<div class="sec"><h3>查询结果</h3><span class="sub">${esc(rg.label)}${f.cat ? ' · ' + esc(catName(f.type === 'in' ? 'in' : 'out', f.cat)) : ''}</span></div>
      <div class="stats">
        <div class="stat"><b>${a.n}</b><span>笔数</span></div>
        <div class="stat neg"><b>${esc(short(a.income))}</b><span>收入合计</span></div>
        <div class="stat pos"><b>${esc(short(a.expense))}</b><span>支出合计</span></div>
      </div>
      <div class="card" style="margin-top:12px">
        ${statLine('结余', money(a.bal) + ' 元', a.bal >= 0 ? 'amt-in' : 'amt-out')}
        ${statLine('笔均金额', money(a.n ? (a.income + a.expense) / a.n : 0) + ' 元')}
        ${statLine('最大单笔', money(Math.max(a.maxIn, a.maxOut)) + ' 元')}
        ${statLine('占同期同类比重', denom > 0 ? share.toFixed(1) + '%' : '—')}
      </div>`;

    /* 阶段性小计 */
    const g = S.group;
    let dmin = '', dmax = '';
    list.forEach((r) => { if (!dmin || r.date < dmin) dmin = r.date; if (!dmax || r.date > dmax) dmax = r.date; });
    const buckets = list.length ? bucketsOf(dmin, dmax, g) : [];
    // 桶按日期正序
    const gl = [];
    buckets.forEach((b) => {
      const sub = list.filter((r) => r.date >= b.start && r.date <= b.end);
      if (sub.length) { const x = aggr(sub); gl.push({ b, income: x.income, expense: x.expense, bal: x.bal, n: sub.length }); }
    });
    html += `<div class="sec"><h3>阶段性统计</h3><span class="sub">点某一行可下钻</span></div>
      <div class="seg" id="gSeg" style="margin-bottom:10px">${gt.map((x) => `<button class="${g === x ? 'on' : ''}" data-g="${x}">按${GRANS[x]}</button>`).join('')}</div>
      <div class="card tbl-wrap">` + (gl.length ? `<table class="tbl"><thead><tr><th>期间</th><th class="num">收入</th><th class="num">支出</th><th class="num">结余</th><th class="num">笔</th></tr></thead><tbody>` +
      gl.map((x) => `<tr data-drill="${esc(x.b.start)}|${esc(x.b.end)}"><td><b>${esc(x.b.label)}</b><div class="tiny muted">${esc(x.b.start)} ~ ${esc(x.b.end)}</div></td>
        <td class="num amt-in">${esc(short(x.income))}</td><td class="num amt-out">${esc(short(x.expense))}</td>
        <td class="num ${x.bal >= 0 ? 'amt-in' : 'amt-out'}">${esc(short(x.bal))}</td><td class="num">${x.n}</td></tr>`).join('') + `</tbody></table>` : `<div class="empty"><p>没有符合条件的记录</p></div>`) + `</div>`;

    /* 明细 */
    html += `<div class="sec"><h3>具体明细</h3><span class="sub">${list.length} 笔 · 显示 ${Math.min(S.limit, list.length)} 笔</span></div>`;
    html += list.length ? `<div class="list" id="qList">${list.slice(0, S.limit).map(recRow).join('')}</div>` : `<div class="empty"><p>没有符合条件的记录，试试放宽筛选条件</p></div>`;
    if (list.length > S.limit) html += `<button class="btn ghost block" id="qMore" style="margin-top:10px">加载更多（还有 ${list.length - S.limit} 笔）</button>`;
    html += `<div class="foot-ref">统计口径：按记录日期归入所属周期；金额为含税实缴金额。数据源自你本机录入，不做任何云端上传（<a href="https://developer.mozilla.org/zh-CN/docs/Web/API/Window/localStorage">MDN · localStorage</a>）。</div>`;

    box.innerHTML = html;

    /* 事件 */
    $$('#fType button').forEach((b) => b.onclick = () => { f.type = b.dataset.t; f.cat = ''; f.sub = ''; S.limit = 60; renderQuery(); });
    $('#fCat').onchange = (e) => { f.cat = e.target.value; f.sub = ''; renderQuery(); };
    $('#fSub').onchange = (e) => { f.sub = e.target.value; renderQuery(); };
    $$('#fQuick [data-q]').forEach((b) => b.onclick = () => { f.quick = b.dataset.q; if (f.quick !== 'custom') { f.from = ''; f.to = ''; } renderQuery(); });
    if (f.quick === 'custom') {
      $('#fFrom').onchange = (e) => { f.from = e.target.value; renderQuery(); };
      $('#fTo').onchange = (e) => { f.to = e.target.value; renderQuery(); };
    }
    $('#fMin').onchange = (e) => { f.min = e.target.value; renderQuery(); };
    $('#fMax').onchange = (e) => { f.max = e.target.value; renderQuery(); };
    $('#fKw').onchange = (e) => { f.kw = e.target.value; renderQuery(); };
    $('#fAccount').onchange = (e) => { f.account = e.target.value; renderQuery(); };
    $('#fMember').onchange = (e) => { f.member = e.target.value; renderQuery(); };
    $$('#fTags [data-tag]').forEach((b) => b.onclick = () => { f.tag = b.dataset.tag; renderQuery(); });
    $('#fSort').onchange = (e) => { f.sort = e.target.value; renderQuery(); };
    $('#fReset').onclick = () => { S.filter = { type: 'all', cat: '', sub: '', quick: 'thisMonth', from: '', to: '', min: '', max: '', kw: '', account: '', member: '', tag: '', sort: 'dateDesc' }; S.limit = 60; renderQuery(); toast('已重置筛选'); };
    $$('#gSeg button').forEach((b) => b.onclick = () => { S.group = b.dataset.g; renderQuery(); });
    $$('[data-drill]').forEach((n) => n.onclick = () => { const [a1, b1] = n.dataset.drill.split('|'); f.quick = 'custom'; f.from = a1; f.to = b1; S.limit = 60; renderQuery(); toast('已下钻到 ' + a1 + ' ~ ' + b1); });
    if ($('#qMore')) $('#qMore').onclick = () => { S.limit += 60; renderQuery(); };
    $$('.item[data-id]', box).forEach((n) => n.onclick = (e) => { if (e.target.classList.contains('it-x')) return; openEdit(n.dataset.id); });
    $$('.it-x', box).forEach((n) => n.onclick = async (e) => { e.stopPropagation(); const it = n.closest('.item'); if (await Modal.confirm('删除这笔记录？', '删除')) { RECS = RECS.filter((x) => x.id !== it.dataset.id); await saveRecs(); toast('已删除'); renderQuery(); } });
  }

  /* ============================================================
     页面三：统计（多维 / 多粒度 / 全面口径）
     ============================================================ */
  function renderStats() {
    const box = $('#page-stats');
    const rg = periodOf('month', S.statQuick, S.cursor, S.statFrom, S.statTo);
    const list = RECS.filter((r) => inR(r, rg));
    const a = aggr(list);
    const days = Math.max(1, D.diffDays(rg.start, rg.end) + 1);
    const rate = a.income > 0 ? a.bal / a.income * 100 : 0;
    const buckets = bucketsOf(rg.start, rg.end, S.statBucket);
    const outs = ranked(a.byCat, 'out'), ins = ranked(a.byCat, 'in');
    const subRank = Object.keys(a.bySub).filter((k) => k.indexOf('out:') === 0)
      .map((k) => ({ key: k.slice(4), value: a.bySub[k] })).sort((x, y) => y.value - x.value);
    const gl = [];
    buckets.forEach((b) => {
      const sub = list.filter((r) => r.date >= b.start && r.date <= b.end);
      if (sub.length) { const x = aggr(sub); gl.push({ b, income: x.income, expense: x.expense, bal: x.bal, n: sub.length }); }
    });
    const dims = [['overview', '总览'], ['cat', '按分类'], ['time', '按时间'], ['account', '按账户'], ['member', '按成员']];
    const bks = ['day', 'week', 'month', 'quarter', 'year'];

    let html = `<div class="card">
      <div class="row" style="margin-bottom:10px"><b style="font-size:15px">统计范围</b><span class="spacer"></span><span class="badge">${esc(rg.label)}</span></div>
      <div class="chips" id="sQuick">${quickChips(S.statQuick)}<button class="chip mini${S.statQuick === 'custom' ? ' on' : ''}" data-q="custom">自定义</button></div>
      <div class="field-2 ${S.statQuick === 'custom' ? '' : 'hidden'}" style="margin-top:10px">
        <div class="field" style="margin:0"><label>开始</label><input class="input" type="date" id="sFrom" value="${esc(S.statFrom || rg.start)}"></div>
        <div class="field" style="margin:0"><label>结束</label><input class="input" type="date" id="sTo" value="${esc(S.statTo || rg.end)}"></div>
      </div>
      <div class="field" style="margin:12px 0 0"><label>统计维度</label><div class="seg" id="sDim">${dims.map(([k, n]) => `<button class="${S.statDim === k ? 'on' : ''}" data-d="${k}">${n}</button>`).join('')}</div></div>
      <div class="field" style="margin:12px 0 0"><label>趋势分桶粒度</label><div class="seg" id="sBk">${bks.map((k) => `<button class="${S.statBucket === k ? 'on' : ''}" data-b="${k}">${GRANS[k]}</button>`).join('')}</div></div>
    </div>`;

    /* 核心指标（全面口径） */
    html += `<div class="sec"><h3>核心指标</h3><span class="sub">${a.n} 笔记录</span></div>
      <div class="stats">
        <div class="stat neg"><b>${esc(short(a.income))}</b><span>总收入</span></div>
        <div class="stat pos"><b>${esc(short(a.expense))}</b><span>总支出</span></div>
        <div class="stat ${a.bal >= 0 ? 'neg' : 'pos'}"><b>${esc(short(a.bal))}</b><span>结余</span></div>
      </div>
      <div class="card" style="margin-top:12px">
        ${statLine('结余率', a.income > 0 ? rate.toFixed(1) + '%' : '—', rate >= 0 ? 'amt-in' : 'amt-out')}
        ${statLine('收入 / 支出笔数', a.nIn + ' / ' + a.nOut)}
        ${statLine('日均收入 / 支出', money(a.income / days) + ' / ' + money(a.expense / days) + ' 元')}
        ${statLine('笔均收入 / 支出', money(a.nIn ? a.income / a.nIn : 0) + ' / ' + money(a.nOut ? a.expense / a.nOut : 0) + ' 元')}
        ${statLine('最大单笔收入', money(a.maxIn) + ' 元', 'amt-in')}
        ${statLine('最大单笔支出', money(a.maxOut) + ' 元', 'amt-out')}
        ${statLine('品类覆盖', outs.length + ' 个支出大类 / ' + ins.length + ' 个收入大类')}
      </div>`;

    /* 趋势 + 累计 */
    html += `<div class="sec"><h3>收支趋势</h3><span class="sub">按${GRANS[S.statBucket]} · ${buckets.length} 桶</span></div>
      <div class="chart-box"><canvas id="sTrend"></canvas></div>
      <div class="legend"><span><i style="background:var(--out)"></i>支出</span><span><i style="background:var(--in)"></i>收入</span></div>
      <div class="sec"><h3>累计结余</h3><span class="sub">逐${GRANS[S.statBucket]}累加</span></div>
      <div class="chart-box"><canvas id="sCum"></canvas></div>`;

    if (S.statDim === 'overview') {
      /* 环比同比 */
      const len = D.diffDays(rg.start, rg.end) + 1;
      const p = aggr(RECS.filter((r) => inR(r, { start: D.addDays(rg.start, -len), end: D.addDays(rg.start, -1) })));
      const y = aggr(RECS.filter((r) => inR(r, { start: D.addMonths(rg.start, -12), end: D.addMonths(rg.end, -12) })));
      const pc = (x, q) => q > 0 ? ((x - q) / q * 100).toFixed(1) + '%' : '—';
      html += `<div class="sec"><h3>环比与同比</h3></div><div class="card tbl-wrap"><table class="tbl">
        <thead><tr><th>口径</th><th class="num">本期</th><th class="num">上期</th><th class="num">环比</th><th class="num">去年同期</th><th class="num">同比</th></tr></thead><tbody>
        <tr><td>支出</td><td class="num">${esc(short(a.expense))}</td><td class="num">${esc(short(p.expense))}</td><td class="num">${pc(a.expense, p.expense)}</td><td class="num">${esc(short(y.expense))}</td><td class="num">${pc(a.expense, y.expense)}</td></tr>
        <tr><td>收入</td><td class="num">${esc(short(a.income))}</td><td class="num">${esc(short(p.income))}</td><td class="num">${pc(a.income, p.income)}</td><td class="num">${esc(short(y.income))}</td><td class="num">${pc(a.income, y.income)}</td></tr>
        </tbody></table></div>`;
      html += `<div class="sec"><h3>支出结构</h3><span class="sub">占比</span></div>
        <div class="chart-box"><canvas id="sDonutO"></canvas></div>
        <div class="card" style="margin-top:12px">${rankHtml(outs.slice(0, 12), 'out', a.expense)}</div>`;
      if (ins.length) html += `<div class="sec"><h3>收入结构</h3></div><div class="chart-box"><canvas id="sDonutI"></canvas></div>
        <div class="card" style="margin-top:12px">${rankHtml(ins.slice(0, 10), 'in', a.income)}</div>`;
      html += healthHtml(a, rate, days);
    }

    if (S.statDim === 'cat') {
      html += `<div class="sec"><h3>支出大类明细</h3><span class="sub">${outs.length} 类</span></div>
        <div class="card tbl-wrap"><table class="tbl"><thead><tr><th>大类</th><th class="num">金额</th><th class="num">占比</th><th class="num">笔数</th><th class="num">笔均</th></tr></thead><tbody>` +
        outs.map((x) => { const n = list.filter((r) => r.type === 'out' && r.cat === x.key).length; return `<tr><td>${catIcon('out', x.key)} <b>${esc(catName('out', x.key))}</b></td><td class="num amt-out">${esc(money(x.value))}</td><td class="num">${a.expense ? (x.value / a.expense * 100).toFixed(1) : 0}%</td><td class="num">${n}</td><td class="num">${esc(money(x.value / n))}</td></tr>`; }).join('') + `</tbody></table></div>`;
      html += `<div class="sec"><h3>支出子类 Top 20</h3><span class="sub">点击可查账</span></div>
        <div class="card" id="sSub">${subRank.slice(0, 20).length ? `<div class="rank">` + subRank.slice(0, 20).map((x) => {
          const [cat, sub] = x.key.split(':'); const max = subRank[0].value || 1;
          return `<div class="rank-row" data-pick="${esc(x.key)}"><div class="rank-nm">${catIcon('out', cat)} <b>${esc(catName('out', cat))} · ${esc(sub || '未填')}</b></div>
            <div class="rank-track"><i style="width:${Math.max(2, x.value / max * 100)}%;background:${C.colorOf('out', cat)}"></i></div>
            <div class="rank-v">${esc(money(x.value))}</div></div>`;
        }).join('') + `</div>` : `<div class="empty"><p>暂无数据</p></div>`}</div>`;
      html += `<div class="sec"><h3>收入大类明细</h3></div><div class="card tbl-wrap"><table class="tbl">
        <thead><tr><th>大类</th><th class="num">金额</th><th class="num">占比</th><th class="num">笔数</th></tr></thead><tbody>` +
        ins.map((x) => { const n = list.filter((r) => r.type === 'in' && r.cat === x.key).length; return `<tr><td>${catIcon('in', x.key)} <b>${esc(catName('in', x.key))}</b></td><td class="num amt-in">${esc(money(x.value))}</td><td class="num">${a.income ? (x.value / a.income * 100).toFixed(1) : 0}%</td><td class="num">${n}</td></tr>`; }).join('') + `</tbody></table></div>`;
      /* 分类预算对比 */
      const bc = CFG.budget.byCat || {};
      if (Object.keys(bc).length) {
        html += `<div class="sec"><h3>分类预算执行</h3><span class="sub">本期支出 / 月度预算</span></div><div class="card">` +
          Object.keys(bc).map((k) => { const v = a.byCat['out:' + k] || 0, b = Number(bc[k]) || 0; const pct = b > 0 ? Math.min(100, v / b * 100) : 0;
            return `<div style="margin-bottom:12px"><div class="kv" style="border:0"><span>${catIcon('out', k)} ${esc(catName('out', k))}</span><b class="${v > b ? 'amt-out' : ''}">${esc(money(v))} / ${esc(money(b))}</b></div>
              <div class="bar"><i class="${v > b ? 'over' : ''}" style="width:${pct}%"></i></div></div>`; }).join('') + `</div>`;
      }
    }

    if (S.statDim === 'time') {
      html += `<div class="sec"><h3>阶段性收支表</h3><span class="sub">按${GRANS[S.statBucket]}</span></div>
        <div class="card tbl-wrap">` + (gl.length ? `<table class="tbl"><thead><tr><th>期间</th><th class="num">收入</th><th class="num">支出</th><th class="num">结余</th><th class="num">笔数</th></tr></thead><tbody>` +
        gl.map((x) => `<tr><td><b>${esc(x.b.label)}</b><div class="tiny muted">${esc(x.b.start)} ~ ${esc(x.b.end)}</div></td>
          <td class="num amt-in">${esc(money(x.income))}</td><td class="num amt-out">${esc(money(x.expense))}</td>
          <td class="num ${x.bal >= 0 ? 'amt-in' : 'amt-out'}">${esc(money(x.bal))}</td><td class="num">${x.n}</td></tr>`).join('') + `</tbody></table>` : `<div class="empty"><p>暂无数据</p></div>`) + `</div>`;
      const dayVals = Object.keys(a.byDate).map((k) => ({ k, out: a.byDate[k].out, inn: a.byDate[k].in })).sort((x, y) => y.out - x.out);
      if (dayVals.length) {
        html += `<div class="sec"><h3>单日之最</h3></div><div class="card">
          ${statLine('支出最高日', dayVals[0].k + ' · ' + money(dayVals[0].out) + ' 元', 'amt-out')}
          ${statLine('支出最低日', dayVals[dayVals.length - 1].k + ' · ' + money(dayVals[dayVals.length - 1].out) + ' 元')}
          ${statLine('有记录天数', dayVals.length + ' 天 / ' + days + ' 天')}
          ${statLine('有记录日均支出', money(a.expense / dayVals.length) + ' 元')}
        </div>`;
      }
    }

    if (S.statDim === 'account') {
      const accs = CFG.accounts;
      html += `<div class="sec"><h3>账户收支</h3><span class="sub">按资金渠道</span></div><div class="card tbl-wrap"><table class="tbl">
        <thead><tr><th>账户</th><th class="num">收入</th><th class="num">支出</th><th class="num">净额</th><th class="num">笔数</th></tr></thead><tbody>` +
        accs.map((ac) => { const rs = list.filter((r) => r.account === ac); const x = aggr(rs); return `<tr><td><b>${esc(ac)}</b></td><td class="num amt-in">${esc(money(x.income))}</td><td class="num amt-out">${esc(money(x.expense))}</td><td class="num">${esc(money(x.bal))}</td><td class="num">${x.n}</td></tr>`; }).join('') +
        `<tr><td><b>未指定</b></td><td class="num">${esc(money(aggr(list.filter((r) => !r.account || CFG.accounts.indexOf(r.account) < 0)).income))}</td><td class="num">${esc(money(aggr(list.filter((r) => !r.account || CFG.accounts.indexOf(r.account) < 0)).expense))}</td><td class="num">—</td><td class="num">${list.filter((r) => !r.account || CFG.accounts.indexOf(r.account) < 0).length}</td></tr>` +
        `</tbody></table></div><div class="note" style="margin-top:10px">账户净额由该账户的收入减支出推算，不等同于银行实时余额（不含账户间转账与初始余额）。</div>`;
    }

    if (S.statDim === 'member') {
      const mem = CFG.members;
      html += `<div class="sec"><h3>成员支出</h3><span class="sub">按归属成员</span></div><div class="card tbl-wrap"><table class="tbl">
        <thead><tr><th>成员</th><th class="num">支出</th><th class="num">占比</th><th class="num">笔数</th></tr></thead><tbody>` +
        mem.map((m) => { const rs = list.filter((r) => r.member === m && r.type === 'out'); const v = sum(rs.map((r) => r.amount)); return `<tr><td><b>${esc(m)}</b></td><td class="num amt-out">${esc(money(v))}</td><td class="num">${a.expense ? (v / a.expense * 100).toFixed(1) : 0}%</td><td class="num">${rs.length}</td></tr>`; }).join('') +
        `</tbody></table></div>`;
      const tagRows = Object.keys(a.byTag).map((k) => ({ k, v: a.byTag[k] })).sort((x, y) => y.v - x.v);
      if (tagRows.length) html += `<div class="sec"><h3>标签分布</h3></div><div class="card">${tagRows.map((x) => statLine(x.k, money(x.v) + ' 元')).join('')}</div>`;
    }

    html += `<div class="foot-ref">统计方法：结余率＝结余÷总收入；恩格尔系数＝食品支出÷总支出；50/30/20 为经验性预算框架，仅作参考（<a href="https://www.investopedia.com/terms/5/50-30-20-rule.asp">Investopedia · 50/30/20 Rule</a>；<a href="https://www.investopedia.com/terms/e/engels-law.asp">Engel's Law</a>）。</div>`;
    box.innerHTML = html;

    /* 图表 */
    const bl = buckets.map((b) => b.label);
    const so = seriesFor(list, buckets, 'out'), si = seriesFor(list, buckets, 'in');
    if (S.statBucket === 'day' || S.statBucket === 'week') Charts.line($('#sTrend'), { labels: bl, series: [{ data: so, color: C.SERIES.out }, { data: si, color: C.SERIES.in }], h: 190, fmt: (v) => short(v) });
    else Charts.bars($('#sTrend'), { labels: bl, series: [{ data: so, color: C.SERIES.out }, { data: si, color: C.SERIES.in }], h: 190, fmt: (v) => short(v) });
    let cum = 0; const cd = so.map((v, i) => { cum += (si[i] - v); return cum; });
    Charts.line($('#sCum'), { labels: bl, series: [{ data: cd, color: '#6D9DC5' }], h: 175, fmt: (v) => short(v) });
    if ($('#sDonutO')) Charts.donut($('#sDonutO'), { items: outs.map((x) => ({ label: catName('out', x.key), value: x.value, color: C.colorOf('out', x.key) })), center: short(a.expense), sub: '总支出', h: 200 });
    if ($('#sDonutI')) Charts.donut($('#sDonutI'), { items: ins.map((x) => ({ label: catName('in', x.key), value: x.value, color: C.colorOf('in', x.key) })), center: short(a.income), sub: '总收入', h: 200 });

    /* 事件 */
    $$('#sQuick [data-q]').forEach((b) => b.onclick = () => { S.statQuick = b.dataset.q; if (b.dataset.q === 'custom') { S.statFrom = rg.start; S.statTo = rg.end; } renderStats(); });
    if (S.statQuick === 'custom') { $('#sFrom').onchange = (e) => { S.statFrom = e.target.value; renderStats(); }; $('#sTo').onchange = (e) => { S.statTo = e.target.value; renderStats(); }; }
    $$('#sDim button').forEach((b) => b.onclick = () => { S.statDim = b.dataset.d; renderStats(); });
    $$('#sBk button').forEach((b) => b.onclick = () => { S.statBucket = b.dataset.b; renderStats(); });
    if ($('#sSub')) $$('#sSub [data-pick]').forEach((n) => n.onclick = () => { const [cat, sub] = n.dataset.pick.split(':'); S.filter.type = 'out'; S.filter.cat = cat; S.filter.sub = sub || ''; S.filter.quick = 'all'; setTab('query'); });
  }

  function healthHtml(a, rate, days) {
    const food = ['food'].reduce((s, k) => s + (a.byCat['out:' + k] || 0), 0);
    const engel = a.expense > 0 ? food / a.expense * 100 : 0;
    const items = [];
    if (a.income > 0) items.push(['结余率 ' + rate.toFixed(1) + '%', rate < 10 ? '偏低：优先补足 3–6 个月固定支出的应急金，再考虑其他目标。' : rate < 30 ? '处于常见合理区间：应急金达标后可做中长期配置。' : '较高：建议明确教育金、住房或养老等中长期目标并分账户管理。']);
    if (a.expense > 0) items.push(['食品支出占比 ' + engel.toFixed(1) + '%', engel > 50 ? '偏高：食品属刚性支出，占比过高通常意味着可压缩的非刚需空间有限，宜从收入端或固定支出端着手。' : engel > 30 ? '中等：仍有优化空间，可关注外卖与聚餐频次。' : '较低：恩格尔系数越低，通常代表财务弹性越好。']);
    if (a.nOut > 0) items.push(['支出集中度', (() => { const t = ranked(a.byCat, 'out', 1)[0]; return t ? `最大支出项为「${catName('out', t.key)}」，占 ${(t.value / a.expense * 100).toFixed(1)}%。` : ''; })() + ' 集中度过高时，该项的波动会显著影响整体结余。']);
    items.push(['数据口径说明', `本期覆盖 ${days} 天、${a.n} 笔记录。以上为基于本机数据的量化推演，不构成投资建议；涉及具体金融产品请咨询持牌顾问。`]);
    return `<div class="sec"><h3>财务健康提示</h3><span class="sub">基于本机数据</span></div>
      <div class="card">${items.map(([t, d]) => `<div style="margin-bottom:12px"><b style="font-size:13.5px">${esc(t)}</b><div class="tiny muted" style="margin-top:5px;line-height:1.8">${esc(d)}</div></div>`).join('')}</div>`;
  }

  /* ============================================================
     页面四：记一笔
     ============================================================ */
  function renderAdd() {
    const box = $('#page-add'); const d = S.add;
    const cats = catsOf(d.type);
    const curCat = catById(d.type, d.cat) || cats[0];
    if (!curCat) { box.innerHTML = `<div class="empty"><p>请先在设置中添加分类</p></div>`; return; }
    if (cats.map((c) => c.id).indexOf(d.cat) < 0) d.cat = curCat.id;

    let html = `<div class="card">
      <div class="seg" id="aType" style="margin-bottom:6px"><button class="${d.type === 'out' ? 'on' : ''}" data-t="out">支出</button><button class="${d.type === 'in' ? 'on' : ''}" data-t="in">收入</button></div>
      <div class="amt-big ${d.type === 'in' ? 'amt-in' : 'amt-out'}"><small>¥</small><span id="aAmtShow">${esc(d.amount || '0')}</span></div>
      <div class="keypad" id="aPad">
        ${['1','2','3','4','5','6','7','8','9','.','0','⌫'].map((k) => `<button class="key" data-k="${k}">${k}</button>`).join('')}
      </div>
      <div class="field" style="margin-top:12px"><label>或手动输入金额</label><input class="input" type="number" step="0.01" inputmode="decimal" id="aAmt" value="${esc(d.amount)}" placeholder="0.00"></div>
      <div class="field"><label>日期</label><input class="input" type="date" id="aDate" value="${esc(d.date)}"></div>
    </div>`;

    /* 智能识别 */
    html += `<div class="card"><b style="font-size:14px">⚡ 智能识别一句话</b>
      <p class="tiny muted" style="line-height:1.7;margin:6px 0 10px">如「今天超市买菜 58 元」「工资到账 12000」，自动判断收/支与分类。</p>
      <div class="row" style="gap:8px"><input class="input" id="aSmart" placeholder="输入或说出一句记账描述" style="flex:1">
        <button class="btn sm" id="aMic" style="flex:none">🎤</button></div>
      <button class="btn ghost block sm" id="aGo" style="margin-top:8px">识别并填入</button>
    </div>`;

    /* 常用模板 */
    if (CFG.templates.length) {
      html += `<div class="sec"><h3>常用模板</h3><span class="sub">点击预填</span></div><div class="chips">` +
        CFG.templates.slice(0, 12).map((t, i) => `<button class="chip mini" data-tpl="${i}">${catIcon(t.type, t.cat)} ${esc(catName(t.type, t.cat) + (t.sub ? '·' + t.sub : ''))} ${t.amount ? '¥' + t.amount : ''}</button>`).join('') + `</div>`;
    }

    /* 大类九宫格 */
    html += `<div class="sec"><h3>选择大类</h3><span class="sub">${cats.length} 类 · 可自定义</span></div>
      <div class="card"><div class="catgrid" id="aCats">${cats.map((c) => `<button class="catcell${c.id === d.cat ? ' on' : ''}" data-c="${esc(c.id)}"><span class="e">${c.e}</span>${esc(c.n)}</button>`).join('')}</div></div>`;
    /* 子类 */
    html += `<div class="sec"><h3>选择子类</h3><span class="sub">${esc(curCat.n)} · ${curCat.subs.length} 项</span></div>
      <div class="card"><div class="chips" id="aSubs"><button class="chip mini${!d.sub ? ' on' : ''}" data-s="">不填</button>${curCat.subs.map((s) => `<button class="chip mini${d.sub === s ? ' on' : ''}" data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div></div>`;
    /* 账户 / 成员 / 标签 / 备注 */
    html += `<div class="card">
      <div class="field"><label>账户</label><div class="chips" id="aAcc">${CFG.accounts.map((x) => `<button class="chip mini${d.account === x ? ' on' : ''}" data-a="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>
      <div class="field"><label>成员</label><div class="chips" id="aMem"><button class="chip mini${!d.member ? ' on' : ''}" data-m="">不指定</button>${CFG.members.map((x) => `<button class="chip mini${d.member === x ? ' on' : ''}" data-m="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>
      <div class="field"><label>标签（可多选）</label><div class="chips" id="aTags">${CFG.tags.map((x) => `<button class="chip mini${d.tags.indexOf(x) >= 0 ? ' on' : ''}" data-g="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>
      <div class="field" style="margin-bottom:12px"><label>备注</label><input class="input" id="aNote" value="${esc(d.note)}" placeholder="如：周末超市采购"></div>
      <button class="btn primary block" id="aSave">保存这笔记录</button>
    </div>
    <div class="foot-ref">全部数据仅写入本机浏览器存储，记录主体经 AES-GCM 加密（<a href="https://developer.mozilla.org/zh-CN/docs/Web/API/SubtleCrypto/encrypt">MDN · WebCrypto</a>）；建议定期在「设置」导出备份。</div>`;
    box.innerHTML = html;

    /* 事件 */
    $$('#aType button').forEach((b) => b.onclick = () => { d.type = b.dataset.t; d.cat = catsOf(d.type)[0].id; d.sub = ''; renderAdd(); });
    $$('#aPad .key').forEach((b) => b.onclick = () => {
      const k = b.dataset.k; let v = d.amount || '';
      if (k === '⌫') v = v.slice(0, -1);
      else if (k === '.') { if (v.indexOf('.') < 0) v = (v || '0') + '.'; }
      else { if ((v + k).length <= 10) v = (v === '0' ? '' : v) + k; }
      d.amount = v; $('#aAmtShow').textContent = v || '0'; $('#aAmt').value = v;
    });
    $('#aAmt').oninput = (e) => { d.amount = e.target.value; $('#aAmtShow').textContent = d.amount || '0'; };
    $('#aDate').onchange = (e) => { d.date = e.target.value || D.today(); };
    $$('#aCats .catcell').forEach((b) => b.onclick = () => { d.cat = b.dataset.c; d.sub = ''; renderAdd(); });
    $$('#aSubs [data-s]').forEach((b) => b.onclick = () => { d.sub = b.dataset.s; renderAdd(); });
    $$('#aAcc [data-a]').forEach((b) => b.onclick = () => { d.account = b.dataset.a; renderAdd(); });
    $$('#aMem [data-m]').forEach((b) => b.onclick = () => { d.member = b.dataset.m; renderAdd(); });
    $$('#aTags [data-g]').forEach((b) => b.onclick = () => { const x = b.dataset.g, i = d.tags.indexOf(x); if (i >= 0) d.tags.splice(i, 1); else d.tags.push(x); renderAdd(); });
    $('#aNote').oninput = (e) => { d.note = e.target.value; };
    $$('[data-tpl]').forEach((b) => b.onclick = () => { const t = CFG.templates[+b.dataset.tpl]; d.type = t.type; d.cat = t.cat; d.sub = t.sub || ''; d.amount = String(t.amount || ''); d.account = t.account || d.account; renderAdd(); toast('已填入模板'); });
    $('#aGo').onclick = () => { const t = $('#aSmart').value.trim(); if (!t) { toast('请输入描述'); return; } const o = smartParse(t); if (!o) { toast('未识别到金额'); return; } d.type = o.type; d.cat = o.cat; d.sub = o.sub || ''; d.amount = String(o.amount); d.note = t; renderAdd(); toast('已识别：' + catName(o.type, o.cat) + (o.sub ? '·' + o.sub : '')); };
    $('#aMic').onclick = () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { toast('当前浏览器不支持语音，请用文字输入'); return; }
      const r = new SR(); r.lang = 'zh-CN'; r.interimResults = false;
      toast('请说出记账描述…');
      r.onresult = (e) => { const t = e.results[0][0].transcript; $('#aSmart').value = t; $('#aGo').click(); };
      r.onerror = () => toast('语音识别失败'); r.start();
    };
    $('#aSave').onclick = async () => {
      const amt = Math.round((parseFloat(d.amount) || 0) * 100) / 100;
      if (!amt || amt <= 0) { toast('请输入有效金额'); return; }
      const rec = { id: uid(), type: d.type, cat: d.cat, sub: d.sub || '', amount: amt, date: d.date || D.today(), account: d.account || '', member: d.member || '', tags: d.tags.slice(), note: d.note.trim(), ts: Date.now() };
      RECS.push(rec); await saveRecs();
      // 记录模板
      const key = rec.type + '|' + rec.cat + '|' + rec.sub;
      CFG.templates = CFG.templates.filter((t) => (t.type + '|' + t.cat + '|' + (t.sub || '')) !== key);
      CFG.templates.unshift({ type: rec.type, cat: rec.cat, sub: rec.sub, amount: rec.amount, account: rec.account });
      CFG.templates = CFG.templates.slice(0, 12); saveCfg('templates');
      try { navigator.vibrate && navigator.vibrate([8, 40, 14]); } catch (e) { }
      toast('已记一笔：' + (rec.type === 'in' ? '+' : '-') + money(amt));
      d.amount = ''; d.note = ''; d.sub = ''; d.tags = [];
      renderAdd();
    };
  }

  /* 智能解析：金额 + 收/支 + 大类/子类关键词 */
  function smartParse(t) {
    const m = t.match(/(\d+(?:\.\d+)?)/);
    if (!m) return null;
    const amount = parseFloat(m[1]);
    const isIn = /工资|薪|发|奖金|收入|到账|分红|利息|收益|报销|退款|红包|礼金|兼职|稿费|租金收入/.test(t);
    const type = isIn ? 'in' : 'out';
    let cat = '', sub = '', best = 0;
    catsOf(type).forEach((c) => c.subs.forEach((s) => {
      // 用子类名与常见口语词做匹配，取最长命中
      const ks = [s].concat(aliasOf(s));
      ks.forEach((k) => { if (k && t.indexOf(k) >= 0 && k.length > best) { best = k.length; cat = c.id; sub = s; } });
    }));
    if (!cat) { const ks = keywordCats(type); for (const [k, cid] of ks) { if (t.indexOf(k) >= 0) { cat = cid; break; } } }
    if (!cat) cat = type === 'in' ? 'salary' : 'other';
    return { amount, type, cat, sub };
  }
  const ALIAS = { '食材采购': ['买菜', '超市', '菜'], '外卖': ['外卖', '点了', '配送'], '公交地铁': ['地铁', '公交'], '打车网约车': ['打车', '滴滴', '网约车'], '加油': ['加油', '油费'], '药品': ['买药', '药'], '奶粉': ['奶粉'], '纸尿裤': ['尿不湿', '纸尿裤'], '基本工资': ['工资', '发工资', '薪资'], '银行利息': ['利息'], '午餐': ['午饭'], '晚餐': ['晚饭'], '早餐': ['早饭'], '咖啡茶饮': ['咖啡', '奶茶'], '蔬菜水果': ['水果'], '零食饮品': ['零食'], '童装童鞋': ['童装'], '房贷': ['房贷', '月供'], '房租': ['房租'], '水费': ['水费'], '电费': ['电费'], '燃气费': ['燃气'], '物业费': ['物业'], '宽带网络': ['宽带', '网费'], '手机话费': ['话费', '充值'], '游戏充值': ['游戏'], '会员订阅': ['会员', '订阅'], '红包礼金': ['红包', '份子'], '请客聚餐': ['请客'], '电影演出': ['电影', '看电影'], '旅游景点': ['门票', '景区'], '酒店住宿': ['酒店', '住宿'], '飞机机票': ['机票', '飞机'], '高铁火车': ['高铁', '火车票'], '停车费': ['停车'], '过路费': ['高速费', '过路'], '体检': ['体检'], '疫苗': ['疫苗'], '学费': ['学费'], '课外培训': ['培训', '补课'], '年终奖': ['年终奖'], '绩效奖金': ['绩效', '奖金'], '退货退款': ['退款', '退货'], '差旅报销': ['报销'], '二手出售': ['二手', '闲鱼'] };
  const aliasOf = (s) => ALIAS[s] || [];
  function keywordCats(type) {
    const ks = type === 'in'
      ? [['工资', 'salary'], ['奖金', 'salary'], ['分红', 'invest'], ['基金', 'invest'], ['股票', 'invest'], ['利息', 'invest'], ['报销', 'reimburse'], ['退款', 'reimburse'], ['红包', 'gift'], ['稿费', 'parttime'], ['兼职', 'parttime'], ['租金', 'invest'], ['卖', 'asset'], ['收入', 'other_in']]
      : [['饭', 'food'], ['吃', 'food'], ['菜', 'food'], ['超市', 'food'], ['水果', 'food'], ['奶茶', 'food'], ['外卖', 'food'], ['房', 'home'], ['水电', 'home'], ['物业', 'home'], ['车', 'transport'], ['打车', 'transport'], ['油', 'transport'], ['地铁', 'transport'], ['衣', 'shopping'], ['买', 'shopping'], ['药', 'medical'], ['医院', 'medical'], ['书', 'edu'], ['课', 'edu'], ['宝', 'baby'], ['尿不湿', 'baby'], ['电影', 'fun'], ['玩', 'fun'], ['会员', 'fun'], ['礼', 'social'], ['红包', 'social'], ['保险', 'finance'], ['手续费', 'finance'], ['话费', 'digital'], ['宠', 'pet'], ['理发', 'beauty'], ['旅行', 'travel']];
    return ks;
  }

  /* ============================================================
     页面五：设置
     ============================================================ */
  function renderSet() {
    const box = $('#page-set');
    const catCount = { out: catsOf('out').length, in: catsOf('in').length };
    const subCount = { out: catsOf('out').reduce((s, c) => s + c.subs.length, 0), in: catsOf('in').reduce((s, c) => s + c.subs.length, 0) };
    const usage = Store.usage();
    const st = backupState();
    let html = `<div class="card"><div class="row"><b style="font-size:15px">数据与隐私</b><span class="spacer"></span><span class="badge ${ENC ? 'ok' : ''}">${ENC ? 'AES-GCM 加密' : '本机明文'}</span></div>
      <div class="kv" style="margin-top:8px"><span>记录数</span><b>${RECS.length} 笔</b></div>
      <div class="kv"><span>本机占用</span><b>${(usage / 1024 / 1024).toFixed(2)} MB <span class="tiny muted">/ 约 5 MB 上限</span></b></div>
      <div class="kv"><span>上次备份</span><b>${st.b ? esc(st.b.date) + '（' + (st.b.count || 0) + ' 笔）' : '从未备份'}</b></div>
      <div class="tiny muted" style="line-height:1.8;margin-top:8px">全部数据保存在本机浏览器，不经过任何服务器。清除浏览器数据、卸载 PWA 或长期未打开可能导致数据被系统清理，请定期导出 JSON 备份并存到「文件」App / iCloud（iOS 主屏应用的数据容器与 Safari 相互独立(https://developer.mozilla.org/zh-CN/docs/Web/API/Storage_API)）。</div></div>`;
    if (DATA_ALERT) html += `<div class="alert danger"><b>⚠ 数据保护中</b><p>${esc(DATA_ALERT)}</p>
      <div class="field-2"><button class="btn ghost" id="sRecover">导入备份恢复</button><button class="btn ghost" id="sRebuild">放弃异常数据并重建</button></div></div>`;

    html += `<div class="sec"><h3>分类体系</h3><span class="sub">${catCount.out + catCount.in} 大类 / ${subCount.out + subCount.in} 子类</span></div>
      <div class="card">
        <div class="kv"><span>支出大类 / 子类</span><b>${catCount.out} / ${subCount.out}</b></div>
        <div class="kv"><span>收入大类 / 子类</span><b>${catCount.in} / ${subCount.in}</b></div>
        <div class="kv"><span>账户 / 成员 / 标签</span><b>${CFG.accounts.length} / ${CFG.members.length} / ${CFG.tags.length}</b></div>
        <button class="btn ghost block" id="sCatMgr" style="margin-top:12px">管理大类与子类</button>
        <div class="field-2" style="margin-top:10px">
          <button class="btn ghost" id="sAcc">管理账户</button><button class="btn ghost" id="sMem">管理成员</button>
        </div>
        <button class="btn ghost block" id="sTag" style="margin-top:10px">管理标签</button>
      </div>`;

    html += `<div class="sec"><h3>预算</h3><span class="sub">月度 / 分类</span></div>
      <div class="card"><div class="kv"><span>月度总预算</span><b>${CFG.budget.total ? money(CFG.budget.total) + ' 元' : '未设置'}</b></div>
        <div class="kv"><span>已设分类预算</span><b>${Object.keys(CFG.budget.byCat || {}).length} 项</b></div>
        <button class="btn ghost block" id="sBudget" style="margin-top:12px">设置预算</button></div>`;

    html += `<div class="sec"><h3>备份与迁移</h3><span class="sub">CSV / JSON</span></div>
      <div class="card">
        <div class="field-2"><button class="btn ghost" id="sCsv">导出 CSV</button><button class="btn ghost" id="sJson">导出 JSON 备份</button></div>
        <button class="btn ghost block" id="sCopyBak" style="margin-top:10px">复制备份内容（保存到备忘录 / 文件）</button>
        <div class="field-2" style="margin-top:10px"><button class="btn ghost" id="sImpJson">导入 JSON</button><button class="btn ghost" id="sImpCsv">导入 CSV</button></div>
        <button class="btn danger block" id="sClear" style="margin-top:10px">清空全部记录</button>
        <div class="tiny muted" style="margin-top:10px;line-height:1.7">导出会优先调用系统分享（可「存储到文件」），若环境不支持则下载，再不行可复制内容粘贴保存。CSV 可用 Excel / Numbers 做二次分析；JSON 备份为明文、含记录与全部配置，换机也能恢复，不依赖本机密钥。</div>
      </div>`;

    html += `<div class="sec"><h3>关于</h3></div><div class="card">
      <div class="kv"><span>应用</span><b>家庭财务管家 · 独立 PWA</b></div>
      <div class="kv"><span>安装</span><b>iPhone Safari → 分享 → 添加到主屏幕</b></div>
      <div class="kv"><span>数据来源</span><b>纯本机录入</b></div>
      <button class="btn ghost block" id="sUpdate" style="margin-top:12px">检查更新（离线版本）</button>
      <div class="foot-ref" style="margin-top:10px">分类与统计口径参考主流记账/预算工具及公开理财框架；预算 50/30/20 与恩格尔系数仅作经验参考，不构成投资建议（<a href="https://www.investopedia.com/terms/5/50-30-20-rule.asp">Investopedia</a>；<a href="https://web.dev/articles/install-criteria">web.dev · PWA 安装标准</a>）。</div>
    </div>`;
    box.innerHTML = html;

    $('#sCatMgr').onclick = catManager;
    $('#sAcc').onclick = () => listManager('账户', 'accounts');
    $('#sMem').onclick = () => listManager('成员', 'members');
    $('#sTag').onclick = () => listManager('标签', 'tags');
    $('#sBudget').onclick = budgetManager;
    $('#sCsv').onclick = exportCsv;
    $('#sJson').onclick = exportJson;
    $('#sCopyBak').onclick = copyBackup;
    $('#sImpJson').onclick = () => importFile('json');
    $('#sImpCsv').onclick = () => importFile('csv');
    if ($('#sRecover')) $('#sRecover').onclick = () => importFile('json');
    if ($('#sRebuild')) $('#sRebuild').onclick = async () => {
      if (await Modal.confirm('将放弃无法读取的异常数据（原始副本仍保留在本机），从空记录重新开始。仅在确认没有备份或不需要恢复时操作。', '确认重建')) {
        DATA_LOCK = false; DATA_ALERT = ''; RECS = [];
        Store.del('rec'); await saveRecs(); toast('已重建，可继续记账'); renderSet();
      }
    };
    $('#sUpdate').onclick = async () => {
      try {
        if (!navigator.serviceWorker || !navigator.serviceWorker.getRegistration) { toast('当前环境不支持离线更新'); return; }
        const reg = await navigator.serviceWorker.getRegistration('./');
        if (!reg) { toast('离线服务尚未就绪，请联网重开一次'); return; }
        await reg.update();
        toast('已检查更新；如有新版本，会在下次打开时自动生效');
      } catch (e) { toast('检查失败：' + (e && e.message ? e.message : e)); }
    };
    $('#sClear').onclick = async () => {
      if (await Modal.confirm('将删除全部 ' + RECS.length + ' 笔记录，且无法恢复。建议先导出备份。', '确认清空')) {
        RECS = []; await saveRecs(); toast('已清空'); renderSet();
      }
    };
  }

  /* 通用列表管理 */
  function listManager(title, key) {
    const body = el('div', { class: 'stack' });
    const s = Sheet.open({ title: '管理' + title, body });
    const draw = () => {
      body.innerHTML = `<div class="chips">${CFG[key].map((x, i) => `<span class="chip on" data-i="${i}">${esc(x)} <b data-x="${i}" style="margin-left:4px;opacity:.6">×</b></span>`).join('')}</div>
        <div class="row" style="margin-top:10px;gap:8px"><input class="input" id="li" placeholder="新增${title}"><button class="btn sm" id="la">添加</button></div>
        <div class="tiny muted" style="line-height:1.7;margin-top:6px">已用于记录的${title}被删除后，历史记录仍保留原值。</div>`;
      body.querySelectorAll('[data-x]').forEach((b) => b.onclick = () => { CFG[key].splice(+b.dataset.x, 1); saveCfg(key); draw(); });
      body.querySelector('#la').onclick = () => { const v = body.querySelector('#li').value.trim(); if (v && CFG[key].indexOf(v) < 0) { CFG[key].push(v); saveCfg(key); draw(); } };
    };
    draw();
  }

  /* 分类管理：自定义大类 + 编辑子类 */
  function catManager() {
    const body = el('div', { class: 'stack' });
    const s = Sheet.open({ title: '管理大类与子类', body });
    let type = 'out';
    const draw = () => {
      const custom = CFG.custom[type] || [];
      body.innerHTML = `<div class="seg" id="cmT"><button class="${type === 'out' ? 'on' : ''}" data-t="out">支出</button><button class="${type === 'in' ? 'on' : ''}" data-t="in">收入</button></div>
        <div class="note">内置大类不可删除，但可为其增删子类；自定义大类可整个删除。</div>
        <div class="field"><label>新增自定义大类</label><div class="row" style="gap:8px"><input class="input" id="cmN" placeholder="如：宠物医疗专项"><button class="btn sm" id="cmA">添加</button></div></div>
        <div class="sec" style="margin:6px 0"><h3>现有大类</h3><span class="sub">${catsOf(type).length} 类</span></div>
        <div class="list">${catsOf(type).map((c) => `<div class="item" data-c="${esc(c.id)}">
          <div class="it-ico">${c.e}</div><div class="it-main"><div class="it-t">${esc(c.n)}${custom.some((x) => x.id === c.id) ? ' <span class="pill">自定义</span>' : ''}</div>
          <div class="it-s">${c.subs.length} 个子类 · 点击编辑</div></div></div>`).join('')}</div>`;
      $$('#cmT button', body).forEach((b) => b.onclick = () => { type = b.dataset.t; draw(); });
      body.querySelector('#cmA').onclick = () => {
        const v = body.querySelector('#cmN').value.trim();
        if (!v) return;
        const id = 'u' + uid();
        CFG.custom[type].push({ id, n: v, e: '🏷️', subs: [] }); saveCfg('custom'); draw(); toast('已添加大类');
      };
      $$('.item[data-c]', body).forEach((n) => n.onclick = () => subManager(type, n.dataset.c, draw));
    };
    draw();
  }
  function subManager(type, cid, onBack) {
    const c = catById(type, cid); if (!c) return;
    const body = el('div', { class: 'stack' });
    const s = Sheet.open({ title: c.e + ' ' + c.n + ' · 子类', body });
    const isCustom = () => (CFG.custom[type] || []).some((x) => x.id === cid);
    const getC = () => isCustom() ? CFG.custom[type].find((x) => x.id === cid) : null;
    const draw = () => {
      body.innerHTML = `<div class="chips">${c.subs.map((x, i) => `<span class="chip on" data-i="${i}">${esc(x)} <b data-x="${i}" style="margin-left:4px;opacity:.6">×</b></span>`).join('')}</div>
        <div class="row" style="margin-top:12px;gap:8px"><input class="input" id="smN" placeholder="新增子类"><button class="btn sm" id="smA">添加</button></div>
        ${isCustom() ? `<button class="btn danger block" id="smD" style="margin-top:12px">删除这个自定义大类</button>` : ''}
        <button class="btn ghost block" id="smB" style="margin-top:10px">返回大类列表</button>
        <div class="tiny muted" style="line-height:1.7">内置大类的子类改动会保存在本机配置中；已用于历史记录的子类删除后仍保留原值。</div>`;
      body.querySelectorAll('[data-x]').forEach((b) => b.onclick = () => { c.subs.splice(+b.dataset.x, 1); persistSubs(type, cid, c.subs); draw(); });
      body.querySelector('#smA').onclick = () => { const v = body.querySelector('#smN').value.trim(); if (v && c.subs.indexOf(v) < 0) { c.subs.push(v); persistSubs(type, cid, c.subs); draw(); } };
      if (body.querySelector('#smD')) body.querySelector('#smD').onclick = async () => {
        if (await Modal.confirm('删除自定义大类「' + c.n + '」？历史记录不受影响。', '删除')) { CFG.custom[type] = CFG.custom[type].filter((x) => x.id !== cid); saveCfg('custom'); s.close(); onBack && onBack(); }
      };
      body.querySelector('#smB').onclick = () => { s.close(); onBack && onBack(); };
    };
    draw();
  }
  function persistSubs(type, cid, subs) {
    // 内置大类：把子类覆盖存到 fin.subcfg；自定义大类：直接写回对象
    const custom = (CFG.custom[type] || []).find((x) => x.id === cid);
    if (custom) { custom.subs = subs.slice(); saveCfg('custom'); }
    else { const m = Store.get('subcfg', {}); m[type + ':' + cid] = subs.slice(); Store.set('subcfg', m); }
  }
  function applySubcfg() {
    const m = Store.get('subcfg', {});
    ['out', 'in'].forEach((t) => catsOf(t).forEach((c) => { if (m[t + ':' + c.id]) c.subs = m[t + ':' + c.id].slice(); }));
  }

  /* 预算管理 */
  function budgetManager() {
    const body = el('div', { class: 'stack' });
    const s = Sheet.open({ title: '预算设置', body });
    const draw = () => {
      body.innerHTML = `<div class="field"><label>月度总预算（元，0 为不启用）</label><input class="input" type="number" id="bt" value="${CFG.budget.total || ''}" placeholder="如 8000"></div>
        <div class="sec" style="margin:6px 0"><h3>分类月度预算</h3><span class="sub">按支出大类</span></div>
        <div class="card">${catsOf('out').map((c) => `<div class="field-2" style="margin-bottom:8px;align-items:center">
          <div style="font-size:13px">${c.e} ${esc(c.n)}</div>
          <input class="input" type="number" data-bc="${esc(c.id)}" value="${CFG.budget.byCat[c.id] || ''}" placeholder="不限"></div>`).join('')}</div>
        <button class="btn primary block" id="bOk">保存预算</button>`;
      body.querySelector('#bOk').onclick = () => {
        CFG.budget.total = Number(body.querySelector('#bt').value) || 0;
        const m = {};
        $$('[data-bc]', body).forEach((i) => { const v = Number(i.value) || 0; if (v > 0) m[i.dataset.bc] = v; });
        CFG.budget.byCat = m; saveCfg('budget'); s.close(); toast('预算已保存'); renderSet();
      };
    };
    draw();
  }

  /* ============================================================
     记录编辑
     ============================================================ */
  function openEdit(id) {
    const r = RECS.find((x) => x.id === id); if (!r) return;
    const body = el('div', { class: 'stack' });
    const s = Sheet.open({ title: '编辑记录', body });
    let type = r.type, cat = r.cat, sub = r.sub || '', tags = (r.tags || []).slice();
    const draw = () => {
      const c = catById(type, cat) || catsOf(type)[0];
      body.innerHTML = `<div class="seg" id="eT"><button class="${type === 'out' ? 'on' : ''}" data-t="out">支出</button><button class="${type === 'in' ? 'on' : ''}" data-t="in">收入</button></div>
        <div class="field"><label>金额</label><input class="input" type="number" step="0.01" id="eA" value="${r.amount}"></div>
        <div class="field"><label>日期</label><input class="input" type="date" id="eD" value="${esc(r.date)}"></div>
        <div class="field"><label>大类</label><div class="chips" id="eC">${catsOf(type).map((x) => `<button class="chip mini${x.id === cat ? ' on' : ''}" data-c="${esc(x.id)}">${x.e} ${esc(x.n)}</button>`).join('')}</div></div>
        <div class="field"><label>子类</label><div class="chips" id="eS"><button class="chip mini${!sub ? ' on' : ''}" data-s="">不填</button>${(c ? c.subs : []).map((x) => `<button class="chip mini${x === sub ? ' on' : ''}" data-s="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>
        <div class="field"><label>账户</label><div class="chips" id="eAc">${CFG.accounts.map((x) => `<button class="chip mini${x === r.account ? ' on' : ''}" data-a="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>
        <div class="field"><label>成员</label><div class="chips" id="eM"><button class="chip mini${!r.member ? ' on' : ''}" data-m="">不指定</button>${CFG.members.map((x) => `<button class="chip mini${x === r.member ? ' on' : ''}" data-m="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>
        <div class="field"><label>标签</label><div class="chips" id="eG">${CFG.tags.map((x) => `<button class="chip mini${tags.indexOf(x) >= 0 ? ' on' : ''}" data-g="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>
        <div class="field"><label>备注</label><input class="input" id="eN" value="${esc(r.note || '')}"></div>
        <button class="btn primary block" id="eOk">保存修改</button><button class="btn danger block" id="eDel">删除记录</button>`;
      $$('#eT button', body).forEach((b) => b.onclick = () => { type = b.dataset.t; cat = catsOf(type)[0].id; sub = ''; draw(); });
      $$('#eC [data-c]', body).forEach((b) => b.onclick = () => { cat = b.dataset.c; sub = ''; draw(); });
      $$('#eS [data-s]', body).forEach((b) => b.onclick = () => { sub = b.dataset.s; draw(); });
      $$('#eAc [data-a]', body).forEach((b) => b.onclick = () => { r.account = b.dataset.a; draw(); });
      $$('#eM [data-m]', body).forEach((b) => b.onclick = () => { r.member = b.dataset.m; draw(); });
      $$('#eG [data-g]', body).forEach((b) => b.onclick = () => { const x = b.dataset.g, i = tags.indexOf(x); if (i >= 0) tags.splice(i, 1); else tags.push(x); draw(); });
      body.querySelector('#eOk').onclick = async () => {
        r.amount = Math.round((parseFloat(body.querySelector('#eA').value) || 0) * 100) / 100;
        r.date = body.querySelector('#eD').value || r.date;
        r.note = body.querySelector('#eN').value.trim();
        r.type = type; r.cat = cat; r.sub = sub; r.tags = tags;
        await saveRecs(); s.close(); toast('已保存'); render(S.tab);
      };
      body.querySelector('#eDel').onclick = async () => {
        if (await Modal.confirm('删除这笔记录？', '删除')) { RECS = RECS.filter((x) => x.id !== id); await saveRecs(); s.close(); toast('已删除'); render(S.tab); }
      };
    };
    draw();
  }

  /* ============================================================
     导入 / 导出
     ============================================================ */
  const CSV_HEAD = ['日期', '类型', '大类', '子类', '金额', '账户', '成员', '标签', '备注'];
  function csvCell(v) { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function backupState() {
    const b = Store.get('lastBackup', null);
    const days = b && b.date ? Math.max(0, D.diffDays(b.date, D.today())) : null;
    const need = !b || days >= 30 || (RECS.length - (b.count || 0)) >= 50;
    return { b, days, need };
  }
  function statusBanner() {
    let h = '';
    if (DATA_ALERT) h += `<div class="alert danger" id="dataAlert"><b>⚠ 数据保护中</b><p>${esc(DATA_ALERT)}</p><button class="btn sm ghost" id="goRecover">去设置恢复</button></div>`;
    const st = backupState();
    if (st.need && RECS.length) {
      const why = !st.b ? '还没有导出过备份' : (st.days >= 30 ? '距上次备份已 ' + st.days + ' 天' : '自上次备份新增了 ' + (RECS.length - (st.b.count || 0)) + ' 笔记录');
      h += `<div class="alert" id="backupAlert"><b>✦ 建议备份</b><p>${esc(why)}。数据只存在这台手机上，导出一份 JSON 存到「文件」App 或 iCloud，换机、清缓存都不怕。</p><button class="btn sm ghost" id="goBackup">立即导出备份</button></div>`;
    }
    return h;
  }
  const markBackup = () => { Store.set('lastBackup', { date: D.today(), count: RECS.length }); };
  async function exportCsv() {
    if (!RECS.length) { toast('暂无记录'); return; }
    const rows = [CSV_HEAD.join(',')].concat(RECS.slice().sort((a, b) => a.date < b.date ? 1 : -1).map((r) => [r.date, r.type === 'in' ? '收入' : '支出', catName(r.type, r.cat), r.sub || '', r.amount, r.account || '', r.member || '', (r.tags || []).join('|'), r.note || ''].map(csvCell).join(',')));
    try {
      const r = await deliver('\ufeff' + rows.join('\r\n'), '家庭财务管家-流水-' + D.today() + '.csv', 'text/csv;charset=utf-8');
      if (r === 'cancel') return;
      markBackup(); toast('已导出 ' + RECS.length + ' 笔' + (r === 'share' ? '（请在「存储到文件」中选择位置）' : ''));
      if (S.tab === 'home') renderHome();
    } catch (e) { toast(e.message); }
  }
  async function exportJson() {
    const text = JSON.stringify({ app: 'hannah-family-finance', v: 1, exported: new Date().toISOString(), records: RECS, cfg: { custom: CFG.custom, accounts: CFG.accounts, members: CFG.members, tags: CFG.tags, budget: CFG.budget, templates: CFG.templates, subcfg: Store.get('subcfg', {}) } }, null, 2);
    try {
      const r = await deliver(text, '家庭财务管家-备份-' + D.today() + '.json', 'application/json;charset=utf-8');
      if (r === 'cancel') return;
      markBackup(); toast('已导出备份' + (r === 'share' ? '（请在「存储到文件」中选择位置）' : ''));
      if (S.tab === 'home') renderHome(); if (S.tab === 'set') renderSet();
    } catch (e) { toast(e.message); }
  }
  async function copyBackup() {
    const text = JSON.stringify({ app: 'hannah-family-finance', v: 1, exported: new Date().toISOString(), records: RECS, cfg: { custom: CFG.custom, accounts: CFG.accounts, members: CFG.members, tags: CFG.tags, budget: CFG.budget, templates: CFG.templates, subcfg: Store.get('subcfg', {}) } }, null, 2);
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error('不支持剪贴板');
      await navigator.clipboard.writeText(text); markBackup();
      toast('备份内容已复制，请粘贴到备忘录或文件 App 保存');
      if (S.tab === 'set') renderSet();
    } catch (e) { toast('复制失败：' + e.message); }
  }
  function importFile(kind) {
    const inp = $('#filePicker'); inp.value = '';
    inp.onchange = () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      const fr = new FileReader();
      fr.onload = async () => {
        const txt = String(fr.result || '');
        try {
          if (kind === 'json') {
            const o = JSON.parse(txt);
            const recs = Array.isArray(o.records) ? o.records : (Array.isArray(o) ? o : null);
            if (!recs) throw new Error('不是有效的备份文件');
            const merge = await Modal.confirm('导入 ' + recs.length + ' 笔记录。选择「确定」= 与现有数据合并（按 ID 去重）；选择「取消」可放弃。', '合并导入');
            if (!merge) return;
            if (DATA_LOCK) { DATA_LOCK = false; DATA_ALERT = ''; RECS = []; }
            const ids = new Set(RECS.map((x) => x.id));
            let n = 0;
            recs.forEach((r) => { if (r && r.date && r.amount != null && !ids.has(r.id)) { RECS.push({ id: r.id || uid(), type: r.type === 'in' ? 'in' : 'out', cat: r.cat || 'other', sub: r.sub || '', amount: Number(r.amount) || 0, date: r.date, account: r.account || '', member: r.member || '', tags: Array.isArray(r.tags) ? r.tags : [], note: r.note || '', ts: r.ts || Date.now() }); ids.add(r.id); n++; } });
            if (o.cfg) {
              ['custom', 'accounts', 'members', 'tags', 'budget', 'templates'].forEach((k) => { if (o.cfg[k] != null) { CFG[k] = o.cfg[k]; saveCfg(k); } });
              if (o.cfg.subcfg) Store.set('subcfg', o.cfg.subcfg);
              applySubcfg();
            }
            await saveRecs(); toast('已合并导入 ' + n + ' 笔'); render(S.tab);
          } else {
            const lines = txt.replace(/^\ufeff/, '').split(/\r?\n/).filter((x) => x.trim());
            if (lines.length < 2) throw new Error('CSV 无数据行');
            const parseLine = (l) => { const out = []; let cur = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; } else if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
            let n = 0;
            for (let i = 1; i < lines.length; i++) {
              const c = parseLine(lines[i]);
              const date = (c[0] || '').trim(); if (!/^\d{4}-\d{1,2}-\d{1,2}$/.test(date)) continue;
              const p = date.split('-'); const iso = p[0] + '-' + pad(+p[1]) + '-' + pad(+p[2]);
              const type = (c[1] || '').indexOf('收') >= 0 ? 'in' : 'out';
              const nm = (c[2] || '').trim();
              const cc = catsOf(type).find((x) => x.n === nm);
              RECS.push({ id: uid(), type, cat: cc ? cc.id : 'other', sub: (c[3] || '').trim(), amount: Number(c[4]) || 0, date: iso, account: (c[5] || '').trim(), member: (c[6] || '').trim(), tags: (c[7] || '').split('|').filter(Boolean), note: (c[8] || '').trim(), ts: Date.now() });
              n++;
            }
            await saveRecs(); toast('已导入 ' + n + ' 笔'); render(S.tab);
          }
        } catch (e) { toast('导入失败：' + e.message); }
      };
      fr.readAsText(f, 'utf-8');
    };
    inp.click();
  }

  /* ============================================================
     初始化
     ============================================================ */
  /* 全局兜底：任何未捕获异常都给出可操作界面，而不是白屏或静默失败 */
  function fatal(title, detail) {
    try {
      let n = $('#fatalBar');
      if (!n) { n = el('div', { class: 'fatal', id: 'fatalBar' }); document.body.appendChild(n); }
      n.innerHTML = `<b>${esc(title)}</b><p>${esc(detail || '')}</p>
        <div class="field-2"><button class="btn ghost" data-a="reload">重新加载</button><button class="btn ghost" data-a="export">先导出数据</button></div>`;
      n.querySelector('[data-a=reload]').onclick = () => location.reload();
      n.querySelector('[data-a=export]').onclick = () => { try { exportJson(); } catch (e) { toast('导出失败'); } };
    } catch (e) { }
  }
  window.addEventListener('error', (e) => { if (e && e.message) fatal('出了点小问题，数据未受影响', e.message); });
  window.addEventListener('unhandledrejection', (e) => {
    const m = String((e && e.reason && e.reason.message) || (e && e.reason) || '');
    if (/存储空间已满|写入校验|保护状态|导出失败/.test(m)) fatal('本次未保存，数据已自动回滚', m + ' 建议先导出备份。');
    else fatal('操作未能完成，数据未受影响', m);
  });

  async function boot() {
    try {
      applySubcfg();
      await loadRecs();
      $$('#tabbar .tab').forEach((b) => b.onclick = () => setTab(b.dataset.p));
      $('#abAction').onclick = () => { setTab('set'); setTimeout(() => { const n = $('#sCsv'); if (n && n.scrollIntoView) n.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 120); };
      window.addEventListener('scroll', () => { const n = $('#appbar'); if (n && n.classList) n.classList.toggle('stuck', window.scrollY > 6); }, { passive: true });
      setTab('home');
      // 每次打开检查一次离线版本更新；新版本在下次打开时生效，不强制刷新当前页面
      try {
        if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
          const reg = await navigator.serviceWorker.getRegistration('./');
          if (reg && reg.update) reg.update().catch(() => { });
          navigator.serviceWorker.addEventListener('controllerchange', () => { toast('已更新到新版本，下次打开即生效'); });
        }
      } catch (e) { }
    } catch (e) {
      fatal('启动未完成，可重新加载或先导出数据', (e && e.message) ? e.message : String(e));
    }
  }
  boot();
})();
