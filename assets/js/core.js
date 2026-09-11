/* ============================================================
   core.js · 运行时内核
   DOM / 存储 / 重命名 / 视图栈 / 抽屉 / 弹窗 / 相册 / 语音 / 加密
   ============================================================ */
(function () {
  'use strict';

  /* ---------------- 基础 DOM ---------------- */
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const round = (v, d) => { const p = Math.pow(10, d || 0); return Math.round(v * p) / p; };

  function el(tag, attrs, html) {
    const n = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      if (k === 'class') n.className = attrs[k];
      else if (k === 'style') n.setAttribute('style', attrs[k]);
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] != null && attrs[k] !== false) n.setAttribute(k, attrs[k]);
    }
    if (html != null) n.innerHTML = html;
    return n;
  }
  const frag = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content; };
  const node = (html) => frag(html).firstElementChild;

  /* ---------------- 本地存储 ---------------- */
  const NS = 'fw.';
  const Store = {
    get(k, def) {
      try { const v = localStorage.getItem(NS + k); return v == null ? def : JSON.parse(v); }
      catch (e) { return def; }
    },
    set(k, v) { try { localStorage.setItem(NS + k, JSON.stringify(v)); } catch (e) { toast('本地存储空间不足'); } },
    del(k) { localStorage.removeItem(NS + k); },
    keys() { return Object.keys(localStorage).filter((k) => k.startsWith(NS)).map((k) => k.slice(NS.length)); },
    exportAll() { const o = {}; this.keys().forEach((k) => o[k] = this.get(k)); return o; }
  };

  /* ---------------- 事件总线 ---------------- */
  const bus = (function () {
    const m = {};
    return {
      on(k, f) { (m[k] = m[k] || []).push(f); },
      emit(k, d) { (m[k] || []).forEach((f) => { try { f(d); } catch (e) { console.warn(e); } }); }
    };
  })();

  /* ---------------- 命名（长按重命名） ---------------- */
  const Labels = {
    get(k, def) { const m = Store.get('labels', {}); return (m[k] != null && m[k] !== '') ? m[k] : def; },
    set(k, v) {
      const m = Store.get('labels', {}); m[k] = String(v).trim() || Labels.def(k);
      Store.set('labels', m); Labels.apply(); bus.emit('label', { key: k, value: m[k] });
    },
    def(k) { return (Labels.defaults && Labels.defaults[k]) || k.split('.').pop(); },
    reset(k) { const m = Store.get('labels', {}); delete m[k]; Store.set('labels', m); Labels.apply(); },
    apply() { $$('[data-rn]').forEach((n) => { const d = n.getAttribute('data-default'); if (d != null) n.textContent = Labels.get(n.dataset.rn, d); }); },
    defaults: {}
  };

  /* ---------------- 触控反馈 ---------------- */
  const Haptics = {
    tap() { try { navigator.vibrate && navigator.vibrate(8); } catch (e) { } },
    ok() { try { navigator.vibrate && navigator.vibrate([8, 40, 14]); } catch (e) { } }
  };

  /* ---------------- Toast ---------------- */
  function toast(msg, ms) {
    const t = el('div', { class: 'toast' }, esc(msg));
    $('#toastLayer').appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, ms || 2000);
  }

  /* ---------------- Modal ---------------- */
  const Modal = {
    _cur: null,
    _build(inner) {
      const layer = $('#modalLayer');
      const mask = el('div', { class: 'modal-mask' });
      const box = el('div', { class: 'modal' }, inner);
      layer.appendChild(mask); layer.appendChild(box);
      requestAnimationFrame(() => { mask.classList.add('on'); box.classList.add('on'); });
      return { mask, box, layer };
    },
    _close(m, v) {
      m.mask.classList.remove('on'); m.box.classList.remove('on');
      setTimeout(() => { m.mask.remove(); m.box.remove(); }, 320);
      if (Modal._cur && Modal._cur.resolve) Modal._cur.resolve(v);
      Modal._cur = null;
    },
    alert(msg, title) {
      return new Promise((res) => {
        const m = Modal._build(
          `<h3>${esc(title || '提示')}</h3><p>${esc(msg)}</p>
           <div class="modal-act"><button class="btn primary" data-a="ok">好的</button></div>`);
        m.box.querySelector('[data-a=ok]').onclick = () => Modal._close(m, true);
        m.mask.onclick = () => Modal._close(m, true);
      });
    },
    confirm(msg, title, okText) {
      return new Promise((res) => {
        const m = Modal._build(
          `<h3>${esc(title || '确认')}</h3><p>${esc(msg)}</p>
           <div class="modal-act"><button class="btn ghost" data-a="no">取消</button>
           <button class="btn primary" data-a="yes">${esc(okText || '确定')}</button></div>`);
        m.box.querySelector('[data-a=no]').onclick = () => Modal._close(m, false);
        m.box.querySelector('[data-a=yes]').onclick = () => Modal._close(m, true);
        m.mask.onclick = () => Modal._close(m, false);
        Modal._cur = { resolve: res };
      });
    },
    prompt(title, def, ph) {
      return new Promise((res) => {
        const m = Modal._build(
          `<h3>${esc(title)}</h3>
           <input class="input" id="mdlIn" value="${esc(def == null ? '' : def)}" placeholder="${esc(ph || '')}">
           <div class="modal-act"><button class="btn ghost" data-a="no">取消</button>
           <button class="btn primary" data-a="yes">保存</button></div>`);
        const inp = m.box.querySelector('#mdlIn');
        const ok = () => Modal._close(m, inp.value.trim());
        m.box.querySelector('[data-a=no]').onclick = () => Modal._close(m, null);
        m.box.querySelector('[data-a=yes]').onclick = ok;
        inp.onkeydown = (e) => { if (e.key === 'Enter') ok(); };
        m.mask.onclick = () => Modal._close(m, null);
        setTimeout(() => inp.focus(), 340);
        Modal._cur = { resolve: res };
      });
    }
  };

  /* ---------------- Sheet（底部抽屉） ---------------- */
  const Sheet = {
    open(opts) {
      const layer = $('#sheetLayer');
      const mask = el('div', { class: 'sheet-mask' });
      const box = el('div', { class: 'sheet' });
      box.innerHTML = `<div class="sheet-grab"></div>
        <div class="sheet-hd"><h3>${esc(opts.title || '')}</h3>
          <button class="view-back" data-close>${Icons.close}</button></div>
        <div class="sheet-bd"></div>`;
      const bd = box.querySelector('.sheet-bd');
      if (typeof opts.body === 'string') bd.innerHTML = opts.body;
      else if (opts.body) bd.appendChild(opts.body);
      layer.appendChild(mask); layer.appendChild(box);
      requestAnimationFrame(() => { mask.classList.add('on'); box.classList.add('on'); });
      const close = () => {
        mask.classList.remove('on'); box.classList.remove('on');
        setTimeout(() => { mask.remove(); box.remove(); bus.emit('sheet:close'); }, 420);
      };
      box.querySelector('[data-close]').onclick = close;
      mask.onclick = close;
      // 下滑关闭
      let y0 = null;
      box.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; box.style.transition = 'none'; }, { passive: true });
      box.addEventListener('touchmove', (e) => {
        if (y0 == null) return; const dy = e.touches[0].clientY - y0;
        if (dy > 0) box.style.transform = 'translateY(' + dy + 'px)';
      }, { passive: true });
      box.addEventListener('touchend', (e) => {
        const dy = (e.changedTouches[0].clientY - (y0 || 0)); y0 = null;
        box.style.transition = ''; box.style.transform = '';
        if (dy > 110) close();
      });
      return { box, body: bd, close };
    }
  };

  /* ---------------- 二级视图栈 ---------------- */
  const View = {
    stack: [],
    open(opts) {
      const layer = $('#viewLayer');
      const v = el('div', { class: 'view' });
      const rnAttr = opts.rn ? ` data-rn="${esc(opts.rn)}" data-default="${esc(opts.title)}"` : '';
      v.innerHTML = `<div class="view-hd">
          <button class="view-back">${Icons.back}</button>
          <h2${rnAttr}>${esc(opts.rn ? Labels.get(opts.rn, opts.title) : opts.title)}</h2>
          <div class="hd-actions"></div>
        </div><div class="view-bd"></div>`;
      const bd = v.querySelector('.view-bd');
      const hd = v.querySelector('.hd-actions');
      layer.appendChild(v);
      requestAnimationFrame(() => v.classList.add('open'));
      v.querySelector('.view-back').onclick = () => View.close();
      const ctx = { root: bd, head: hd, view: v, close: () => View.close(v) };
      if (opts.actions) opts.actions.forEach((a) => {
        const b = el('button', { class: 'view-back', title: a.title || '' }, a.icon || a.text);
        b.onclick = () => a.onClick(ctx); hd.appendChild(b);
      });
      try { opts.build(ctx); } catch (e) { console.error(e); bd.innerHTML = `<div class="empty"><p>模块加载失败：${esc(e.message)}</p></div>`; }
      // 每个二级视图底部：无法完美解答时，提供「细化指令并咨询 AI」入口
      try {
        if (window.AIHelper && window.AIHelper.footerFor) {
          const foot = window.AIHelper.footerFor(opts.rn || '', opts.title || '');
          if (foot) bd.appendChild(foot);
        }
      } catch (e) { console.warn('AIHelper footer:', e); }
      View.stack.push(v);
      history.pushState({ v: View.stack.length }, '');
      return ctx;
    },
    close(v) {
      const top = v || View.stack[View.stack.length - 1];
      if (!top) return;
      top.classList.remove('open'); top.classList.add('closing');
      View.stack = View.stack.filter((x) => x !== top);
      setTimeout(() => top.remove(), 560);
      if (history.state && history.state.v) history.back();
    },
    closeAll() { while (View.stack.length) View.close(); }
  };
  window.addEventListener('popstate', () => {
    const top = View.stack[View.stack.length - 1];
    if (top) { top.classList.remove('open'); top.classList.add('closing'); setTimeout(() => top.remove(), 560); View.stack.pop(); }
  });

  /* ---------------- IndexedDB（照片/大对象） ---------------- */
  const DB = (function () {
    let dbp = null;
    const NAME = 'fw-db', VER = 1;
    const STORES = ['photos', 'albums', 'kv'];
    function open() {
      if (dbp) return dbp;
      dbp = new Promise((res, rej) => {
        const r = indexedDB.open(NAME, VER);
        r.onupgradeneeded = () => {
          const d = r.result;
          STORES.forEach((s) => { if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' }); });
        };
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      return dbp;
    }
    function tx(store, mode) { return open().then((d) => d.transaction(store, mode).objectStore(store)); }
    const wrap = (req) => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });
    return {
      put: (s, v) => tx(s, 'readwrite').then((o) => wrap(o.put(v))),
      get: (s, k) => tx(s, 'readonly').then((o) => wrap(o.get(k))),
      all: (s) => tx(s, 'readonly').then((o) => wrap(o.getAll())),
      del: (s, k) => tx(s, 'readwrite').then((o) => wrap(o.delete(k))),
      clear: (s) => tx(s, 'readwrite').then((o) => wrap(o.clear())),
      count: (s) => tx(s, 'readonly').then((o) => wrap(o.count()))
    };
  })();

  /* ---------------- 文件 / 相册 ---------------- */
  const Files = {
    pick(multiple, accept) {
      return new Promise((res) => {
        const inp = $('#filePicker');
        inp.value = '';
        inp.multiple = !!multiple;
        inp.accept = accept || 'image/*';
        inp.onchange = () => res(Array.from(inp.files || []));
        inp.oncancel = () => res([]);
        inp.click();
      });
    },
    /* 读取 JPEG/HEIC EXIF 中的拍摄时间，失败回落 lastModified */
    exifDate(file) {
      return new Promise((res) => {
        const slice = file.slice(0, 262144);
        const fr = new FileReader();
        fr.onload = () => {
          try {
            const dv = new DataView(fr.result);
            if (dv.byteLength < 4 || dv.getUint16(0) !== 0xFFD8) return res(null);
            let off = 2;
            while (off + 4 < dv.byteLength) {
              const mk = dv.getUint16(off);
              if ((mk & 0xFF00) !== 0xFF00) break;
              const size = dv.getUint16(off + 2);
              if (mk >= 0xFFE0 && mk <= 0xFFEF && off + 4 + 6 < dv.byteLength) {
                if (dv.getUint32(off + 4) === 0x45786966 && dv.getUint16(off + 8) === 0) {
                  const tiff = off + 10;
                  const le = dv.getUint16(tiff) === 0x4949;
                  const num = (p) => dv.getUint16(p, le);
                  const long = (p) => dv.getUint32(p, le);
                  if (num(tiff + 2) !== 0x002A) return res(null);
                  const ifd0 = tiff + long(tiff + 4);
                  const n0 = num(ifd0);
                  let exifPtr = 0;
                  for (let i = 0; i < n0; i++) {
                    const e = ifd0 + 2 + i * 12;
                    if (num(e) === 0x8769) exifPtr = tiff + long(e + 8);
                  }
                  if (exifPtr) {
                    const n1 = num(exifPtr);
                    for (let i = 0; i < n1; i++) {
                      const e = exifPtr + 2 + i * 12;
                      const tag = num(e);
                      if (tag === 0x9003 || tag === 0x9004 || tag === 0x0132) {
                        const cnt = long(e + 4), vo = long(e + 8);
                        if (cnt >= 19 && vo + 19 <= dv.byteLength - tiff + tiff) {
                          let s = '';
                          for (let j = 0; j < 19; j++) s += String.fromCharCode(dv.getUint8(tiff + vo + j));
                          const m = s.match(/(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
                          if (m) return res(new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]));
                        }
                      }
                    }
                  }
                }
              }
              if (size < 2) break;
              off += 2 + size;
            }
          } catch (e) { /* ignore */ }
          res(null);
        };
        fr.onerror = () => res(null);
        fr.readAsArrayBuffer(slice);
      });
    },
    async shotDate(file) {
      const d = await Files.exifDate(file);
      const dt = d && !isNaN(d) && d.getFullYear() > 1990 ? d : new Date(file.lastModified || Date.now());
      return dt;
    },
    toImage(file) {
      return new Promise((res, rej) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => res(img);
        img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('图片解码失败')); };
        img.src = url;
      });
    },
    /* 生成缩略图 dataURL，避免 IndexedDB 存原图过大 */
    thumb(file, max) {
      return new Promise((res) => {
        const maxS = max || 480;
        Files.toImage(file).then((img) => {
          const r = Math.min(1, maxS / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          const d = c.toDataURL('image/jpeg', .82);
          URL.revokeObjectURL(img.src);
          res(d);
        }).catch(() => res(''));
      });
    }
  };

  /* ---------------- 语音输入 ---------------- */
  const Voice = {
    supported() { return !!(window.SpeechRecognition || window.webkitSpeechRecognition); },
    listen(cb) {
      if (!Voice.supported()) { toast('当前浏览器不支持语音识别，请手动输入'); return null; }
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      const r = new SR();
      r.lang = 'zh-CN'; r.continuous = false; r.interimResults = true; r.maxAlternatives = 1;
      let final = '';
      r.onresult = (e) => {
        let itr = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const t = e.results[i][0].transcript;
          if (e.results[i].isFinal) final += t; else itr += t;
        }
        cb && cb(itr || final, true, final);
      };
      r.onerror = (e) => { cb && cb('', false, '', e.error); };
      r.onend = () => { cb && cb(final, false, final); };
      r.start();
      return { stop: () => { try { r.stop(); } catch (e) { } }, rec: r };
    }
  };

  /* ---------------- 本地加密（财务数据） ---------------- */
  const Secure = (function () {
    const K = 'fw.secret';
    async function key() {
      if (!window.crypto || !crypto.subtle) return null;
      let raw = localStorage.getItem(K);
      if (!raw) {
        const a = new Uint8Array(32); crypto.getRandomValues(a);
        raw = Array.from(a).map((b) => b.toString(16).padStart(2, '0')).join('');
        localStorage.setItem(K, raw);
      }
      const bytes = new Uint8Array(raw.match(/.{2}/g).map((h) => parseInt(h, 16)));
      return crypto.subtle.importKey('raw', bytes, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
    }
    return {
      available() { return !!(window.crypto && crypto.subtle && location.protocol !== 'file:'); },
      async encrypt(str) {
        const k = await key(); if (!k) return { plain: str };
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(str));
        return { iv: Array.from(iv), data: Array.from(new Uint8Array(data)) };
      },
      async decrypt(obj) {
        if (!obj || obj.plain != null) return obj && obj.plain;
        const k = await key(); if (!k) return null;
        try {
          const p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(obj.iv) }, k, new Uint8Array(obj.data));
          return new TextDecoder().decode(p);
        } catch (e) { return null; }
      }
    };
  })();

  /* ---------------- 日期工具 ---------------- */
  const D = {
    parse(s) { const d = new Date(s); return isNaN(d) ? null : d; },
    fmt(d, style) {
      d = d instanceof Date ? d : D.parse(d); if (!d) return '';
      const p = (n) => String(n).padStart(2, '0');
      if (style === 'cn') return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
      if (style === 'md') return `${d.getMonth() + 1}/${d.getDate()}`;
      if (style === 'time') return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    },
    today() { return D.fmt(new Date()); },
    monthKey(d) { d = d instanceof Date ? d : D.parse(d) || new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; },
    days(a, b) { const x = (a instanceof Date ? a : D.parse(a)), y = (b instanceof Date ? b : D.parse(b)); return Math.round((y - x) / 86400000); },
    ageText(days) {
      if (days < 0) return '—';
      if (days < 31) return days + ' 天';
      const m = Math.floor(days / 30.4375), d2 = Math.round(days - m * 30.4375);
      if (m < 24) return `${m} 个月${d2 > 0 ? ' ' + d2 + ' 天' : ''}`;
      const y = Math.floor(m / 12), rm = m % 12;
      return `${y} 岁${rm ? ' ' + rm + ' 个月' : ''}`;
    },
    stageOf(days) {
      const m = days / 30.4375;
      if (m < 3) return '0-3个月'; if (m < 6) return '3-6个月'; if (m < 12) return '6-12个月';
      if (m < 24) return '1-2岁'; if (m < 36) return '2-3岁'; if (m < 72) return '3-6岁';
      return '学龄期';
    }
  };

  /* ---------------- 图标 ---------------- */
  const ICON_PATH = {
    daughter: '<path d="M12 21s-7-4.35-7-10a4 4 0 017-2.65A4 4 0 0119 11c0 5.65-7 10-7 10z"/><circle cx="12" cy="7.5" r="3.2"/>',
    mother: '<path d="M12 3.2l2.6 5.4 5.9.8-4.3 4.1 1.1 5.9-5.3-3-5.3 3 1.1-5.9L3.5 9.4l5.9-.8z"/>',
    bingo: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><path d="M17.25 13.5v7.5M13.5 17.25h7.5"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/>',
    cam: '<path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"/><circle cx="12" cy="13" r="4"/>',
    heart: '<path d="M20.8 5.6a5 5 0 00-7.1 0L12 7.3l-1.7-1.7a5 5 0 10-7.1 7.1L12 21l8.8-8.3a5 5 0 000-7.1z"/>',
    users: '<path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13A4 4 0 010 0"/>',
    leaf: '<path d="M11 20A7 7 0 019.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
    wallet: '<path d="M21 12V7H5a2 2 0 010-4h14v4"/><path d="M3 5v14a2 2 0 002 2h16v-5"/><path d="M18 12a2 2 0 000 4h4v-4z"/>',
    pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/>',
    spark: '<path d="M12 3v3M12 18v3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M3 12h3M18 12h3M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/><circle cx="12" cy="12" r="3.2"/>',
    doc: '<path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
    star: '<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/>'
  };
  const Icons = {
    svg(name, cls) {
      return `<svg class="${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICON_PATH[name] || ''}</svg>`;
    },
    back: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    chev: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
    plus: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    share: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v13"/></svg>',
    down: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a1 1 0 01-1 1H4a1 1 0 01-1-1v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/></svg>',
    cam: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"/><circle cx="12" cy="13" r="4"/></svg>',
    mic: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v4"/></svg>',
    chart: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/></svg>',
    doc: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
    heart: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 5.6a5 5 0 00-7.1 0L12 7.3l-1.7-1.7a5 5 0 10-7.1 7.1L12 21l8.8-8.3a5 5 0 000-7.1z"/></svg>',
    wallet: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12V7H5a2 2 0 010-4h14v4"/><path d="M3 5v14a2 2 0 002 2h16v-5"/><path d="M18 12a2 2 0 000 4h4v-4z"/></svg>',
    star: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/></svg>',
    pen: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>',
    users: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13A4 4 0 010 0"/></svg>',
    leaf: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 019.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>',
    spark: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v3M12 18v3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M3 12h3M18 12h3M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/><circle cx="12" cy="12" r="3.2"/></svg>'
  };

  /* ---------------- 长按重命名（事件委托） ---------------- */
  let lp = { timer: null, x: 0, y: 0, fired: false, node: null };
  function lpStart(e) {
    const t = e.target.closest && e.target.closest('[data-rn]');
    if (!t) return;
    const p = e.touches ? e.touches[0] : e;
    lp.node = t; lp.x = p.clientX; lp.y = p.clientY; lp.fired = false;
    clearTimeout(lp.timer);
    lp.timer = setTimeout(() => {
      lp.fired = true;
      Haptics.tap();
      const key = t.dataset.rn;
      const cur = t.textContent.trim();
      Modal.prompt('重命名', cur, '输入新名称').then((v) => {
        if (v == null) return;
        if (!v) { Labels.reset(key); toast('已恢复默认名称'); return; }
        Labels.set(key, v); Haptics.ok(); toast('已重命名为「' + v + '」');
      });
    }, 560);
  }
  function lpMove(e) {
    if (!lp.timer) return;
    const p = e.touches ? e.touches[0] : e;
    if (Math.abs(p.clientX - lp.x) > 10 || Math.abs(p.clientY - lp.y) > 10) clearTimeout(lp.timer);
  }
  function lpEnd() { clearTimeout(lp.timer); if (lp.fired) { lp.fired = false; } }
  document.addEventListener('touchstart', lpStart, { passive: true });
  document.addEventListener('touchmove', lpMove, { passive: true });
  document.addEventListener('touchend', lpEnd);
  document.addEventListener('touchcancel', lpEnd);
  document.addEventListener('mousedown', lpStart);
  document.addEventListener('mousemove', lpMove);
  document.addEventListener('mouseup', lpEnd);
  document.addEventListener('contextmenu', (e) => { if (e.target.closest && e.target.closest('[data-rn]')) e.preventDefault(); });
  document.addEventListener('click', (e) => {
    if (lp.fired) { e.stopPropagation(); e.preventDefault(); lp.fired = false; }
  }, true);

  /* ---------------- 工具 ---------------- */
  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = el('a', { href: url, download: name });
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000);
  }
  const money = (n) => (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ---------------- 导出 ---------------- */
  window.Core = {
    $, $$, el, node, frag, esc, uid, clamp, round, sleep, money, download,
    Store, Labels, bus, Haptics, toast, Modal, Sheet, View, DB, Files, Voice, Secure, D, Icons
  };
  // 便捷全局
  Object.assign(window, { $, $$, el, node, esc, uid, toast, Store, Labels, View, Sheet, Modal, DB, Files, Voice, Secure, D, Icons, bus, money, clamp, round, sleep, download: download, Haptics });
})();
