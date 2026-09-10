/* ============================================================
   charts.js · 轻量 Canvas 图表（无外部依赖，适配深色/浅色主题）
   ============================================================ */
window.Charts = (function () {
  function cv(name, def) {
    const v = getComputedStyle(document.body).getPropertyValue(name).trim();
    return v || def;
  }
  const PAL = () => ['--c1', '--c2', '--c3', '--c4', '--c5', '--c6'].map((n, i) => cv(n, ['#888'][i] || '#999'));

  function mkCanvas(box, h) {
    const c = document.createElement('canvas');
    const w = Math.max(260, (box.clientWidth || 320) - 12);
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = w * dpr; c.height = h * dpr;
    c.style.height = h + 'px';
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    return { c, x, w, h };
  }
  function clearBox(box) { box.innerHTML = ''; }

  /* ---------- 生长曲线（WHO/CDC 百分位带 + 宝宝实测点） ---------- */
  function growth(box, opts) {
    clearBox(box);
    const o = Object.assign({ kind: 'weight', sex: 'f', points: [], h: 210, from: 0, to: 730 }, opts);
    const { c, x, w, h } = mkCanvas(box, o.h);
    box.appendChild(c);
    const pad = { l: 40, r: 12, t: 14, b: 26 };
    const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
    const fg = cv('--fg-3', '#999'), acc = cv('--accent', '#f70'), grid = cv('--hairline', '#eee');

    // 计算范围
    const curves = { p97: [], p85: [], p50: [], p15: [], p3: [] };
    const zs = { p97: 1.881, p85: 1.036, p50: 0, p15: -1.036, p3: -1.881 };
    for (const k in curves) curves[k] = Std.curve(o.kind, o.sex, zs[k], o.from, o.to, Math.max(2, Math.round((o.to - o.from) / 120)));
    const vals = [].concat(curves.p3.map(p => p[1]), curves.p97.map(p => p[1]), o.points.map(p => p[1]));
    let mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
    const gap = (mx - mn) * .12 || 1; mn -= gap; mx += gap;
    const X = (d) => pad.l + (d - o.from) / (o.to - o.from) * iw;
    const Y = (v) => pad.t + ih - (v - mn) / (mx - mn) * ih;

    // 网格 + Y 轴
    x.font = '9px -apple-system,system-ui,sans-serif';
    x.textAlign = 'right'; x.textBaseline = 'middle';
    for (let i = 0; i <= 4; i++) {
      const v = mn + (mx - mn) * i / 4, y = Y(v);
      x.strokeStyle = grid; x.lineWidth = 1;
      x.beginPath(); x.moveTo(pad.l, y); x.lineTo(w - pad.r, y); x.stroke();
      x.fillStyle = fg; x.fillText(v.toFixed(o.kind === 'weight' ? 1 : 0), pad.l - 5, y);
    }
    // X 轴（月龄）
    x.textAlign = 'center'; x.textBaseline = 'top';
    const mFrom = o.from / 30.4375, mTo = o.to / 30.4375;
    const stepM = Math.max(1, Math.round((mTo - mFrom) / 5));
    for (let m = Math.ceil(mFrom); m <= mTo; m += stepM) {
      const px = X(m * 30.4375);
      x.fillStyle = fg; x.fillText(m + '月', px, pad.t + ih + 6);
    }

    // 百分位带
    const band = (a, b, alpha) => {
      x.beginPath();
      a.forEach((p, i) => { const px = X(p[0]), py = Y(p[1]); i ? x.lineTo(px, py) : x.moveTo(px, py); });
      for (let i = b.length - 1; i >= 0; i--) { const p = b[i]; x.lineTo(X(p[0]), Y(p[1])); }
      x.closePath();
      x.globalAlpha = alpha; x.fillStyle = acc; x.fill(); x.globalAlpha = 1;
    };
    band(curves.p3, curves.p97, .1);
    band(curves.p15, curves.p85, .18);

    const line = (pts, color, width, dash) => {
      x.beginPath(); x.setLineDash(dash || []);
      pts.forEach((p, i) => { const px = X(p[0]), py = Y(p[1]); i ? x.lineTo(px, py) : x.moveTo(px, py); });
      x.strokeStyle = color; x.lineWidth = width || 1.4; x.stroke(); x.setLineDash([]);
    };
    line(curves.p3, fg, 1, [3, 3]);
    line(curves.p97, fg, 1, [3, 3]);
    line(curves.p50, acc, 2);

    // 实测点
    const pts = o.points.slice().sort((a, b) => a[0] - b[0]);
    x.beginPath();
    pts.forEach((p, i) => { const px = X(p[0]), py = Y(p[1]); i ? x.lineTo(px, py) : x.moveTo(px, py); });
    x.strokeStyle = cv('--fg', '#333'); x.lineWidth = 2; x.globalAlpha = .55; x.stroke(); x.globalAlpha = 1;
    pts.forEach((p) => {
      const px = X(p[0]), py = Y(p[1]);
      x.beginPath(); x.arc(px, py, 4.2, 0, 7); x.fillStyle = '#fff'; x.fill();
      x.lineWidth = 2.4; x.strokeStyle = cv('--accent', '#f70'); x.stroke();
    });
    return c;
  }

  /* ---------- 折线（多序列） ---------- */
  function line(box, opts) {
    clearBox(box);
    const o = Object.assign({ labels: [], series: [], h: 190, unit: '' }, opts);
    const { c, x, w, h } = mkCanvas(box, o.h); box.appendChild(c);
    const pad = { l: 42, r: 12, t: 14, b: 26 }, iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
    const all = [];
    o.series.forEach(s => s.data.forEach(v => { if (v != null) all.push(v); }));
    let mn = Math.min.apply(null, all.length ? all : [0]), mx = Math.max.apply(null, all.length ? all : [1]);
    if (mn > 0) mn = 0;
    const gap = (mx - mn) * .1 || 1; mx += gap;
    const n = o.labels.length;
    const X = (i) => pad.l + (n <= 1 ? iw / 2 : i / (n - 1) * iw);
    const Y = (v) => pad.t + ih - (v - mn) / (mx - mn || 1) * ih;
    const fg = cv('--fg-3', '#999'), grid = cv('--hairline', '#eee');
    x.font = '9px -apple-system,system-ui,sans-serif';
    for (let i = 0; i <= 4; i++) {
      const v = mn + (mx - mn) * i / 4, y = Y(v);
      x.strokeStyle = grid; x.beginPath(); x.moveTo(pad.l, y); x.lineTo(w - pad.r, y); x.stroke();
      x.fillStyle = fg; x.textAlign = 'right'; x.textBaseline = 'middle';
      x.fillText(Math.round(v).toString(), pad.l - 5, y);
    }
    x.textAlign = 'center'; x.textBaseline = 'top';
    o.labels.forEach((l, i) => { if (n > 8 && i % Math.ceil(n / 6)) return; x.fillStyle = fg; x.fillText(l, X(i), pad.t + ih + 6); });
    const cols = PAL();
    o.series.forEach((s, si) => {
      const col = s.color || cols[si % cols.length];
      x.beginPath();
      s.data.forEach((v, i) => { if (v == null) return; const px = X(i), py = Y(v); v != null && (i ? x.lineTo(px, py) : x.moveTo(px, py)); });
      x.strokeStyle = col; x.lineWidth = 2.2; x.lineJoin = 'round'; x.stroke();
      s.data.forEach((v, i) => {
        if (v == null) return;
        x.beginPath(); x.arc(X(i), Y(v), 3.2, 0, 7); x.fillStyle = col; x.fill();
        x.lineWidth = 1.6; x.strokeStyle = '#fff'; x.stroke();
      });
    });
    return c;
  }

  /* ---------- 柱状（可双序列对比） ---------- */
  function bars(box, opts) {
    clearBox(box);
    const o = Object.assign({ labels: [], series: [], h: 190 }, opts);
    const { c, x, w, h } = mkCanvas(box, o.h); box.appendChild(c);
    const pad = { l: 44, r: 10, t: 16, b: 26 }, iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
    const all = [];
    o.series.forEach(s => s.data.forEach(v => all.push(Math.abs(v))));
    const mx = Math.max.apply(null, all.concat([1])) * 1.12;
    const n = o.labels.length, g = n ? iw / n : iw;
    const cols = PAL();
    const fg = cv('--fg-3', '#999'), grid = cv('--hairline', '#eee');
    x.font = '9px -apple-system,system-ui,sans-serif';
    for (let i = 0; i <= 4; i++) {
      const v = mx * i / 4, y = pad.t + ih - v / mx * ih;
      x.strokeStyle = grid; x.beginPath(); x.moveTo(pad.l, y); x.lineTo(w - pad.r, y); x.stroke();
      x.fillStyle = fg; x.textAlign = 'right'; x.textBaseline = 'middle';
      x.fillText(v >= 1000 ? (v / 1000).toFixed(1) + 'k' : Math.round(v).toString(), pad.l - 5, y);
    }
    const k = o.series.length || 1, bw = Math.min(22, (g - 8) / k);
    o.series.forEach((s, si) => {
      s.data.forEach((v, i) => {
        const col = s.color || cols[si % cols.length];
        const cx = pad.l + g * i + g / 2 + (si - (k - 1) / 2) * (bw + 2);
        const bh = Math.abs(v) / mx * ih;
        const y0 = pad.t + ih - bh;
        const r = Math.min(4, bw / 2);
        x.fillStyle = col;
        x.beginPath();
        if (x.roundRect) x.roundRect(cx - bw / 2, y0, bw, bh, [r, r, 0, 0]);
        else x.rect(cx - bw / 2, y0, bw, bh);
        x.fill();
      });
    });
    x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'top';
    o.labels.forEach((l, i) => x.fillText(l, pad.l + g * i + g / 2, pad.t + ih + 6));
    return c;
  }

  /* ---------- 环形饼图 ---------- */
  function pie(box, opts) {
    clearBox(box);
    const o = Object.assign({ items: [], h: 200 }, opts);
    const { c, x, w, h } = mkCanvas(box, o.h); box.appendChild(c);
    const cols = PAL();
    const total = o.items.reduce((s, i) => s + i.value, 0) || 1;
    const cx = w / 2, cy = h / 2 - 6, R = Math.min(w, h) / 2 - 26, r = R * .58;
    let a0 = -Math.PI / 2;
    o.items.forEach((it, i) => {
      const a1 = a0 + it.value / total * Math.PI * 2;
      x.beginPath(); x.arc(cx, cy, R, a0, a1); x.arc(cx, cy, r, a1, a0, true); x.closePath();
      x.fillStyle = it.color || cols[i % cols.length]; x.fill();
      x.strokeStyle = '#fff'; x.lineWidth = 1.4; x.stroke();
      a0 = a1;
    });
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = cv('--fg', '#333'); x.font = '600 15px -apple-system,system-ui,sans-serif';
    x.fillText(o.center || '', cx, cy - 6);
    x.fillStyle = cv('--fg-3', '#999'); x.font = '10px -apple-system,system-ui,sans-serif';
    x.fillText(o.sub || '', cx, cy + 12);
    // 图例
    x.textAlign = 'left'; x.textBaseline = 'middle';
    const per = Math.max(1, Math.ceil(o.items.length / 2));
    o.items.forEach((it, i) => {
      const col = i % per, row = Math.floor(i / per);
      const lx = 8 + col * (w / 2), ly = h - 16 + row * 14 - (Math.ceil(o.items.length / per) - 1) * 7;
      x.fillStyle = it.color || cols[i % cols.length];
      x.beginPath(); x.arc(lx + 4, ly, 4, 0, 7); x.fill();
      x.fillStyle = cv('--fg-2', '#666'); x.font = '9.5px -apple-system,system-ui,sans-serif';
      const t = it.label + '  ' + Math.round(it.value / total * 100) + '%';
      x.fillText(t.length > 12 ? t.slice(0, 11) + '…' : t, lx + 12, ly);
    });
    return c;
  }

  /* ---------- 雷达图（多维倾向） ---------- */
  function radar(box, opts) {
    clearBox(box);
    const o = Object.assign({ axes: [], series: [], h: 230 }, opts);
    const { c, x, w, h } = mkCanvas(box, o.h); box.appendChild(c);
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 34;
    const n = o.axes.length, A = (i) => -Math.PI / 2 + i / n * Math.PI * 2;
    const fg = cv('--fg-3', '#999'), grid = cv('--hairline', '#eee');
    for (let ring = 1; ring <= 4; ring++) {
      x.beginPath();
      for (let i = 0; i <= n; i++) {
        const a = A(i % n), rr = R * ring / 4;
        const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
        i ? x.lineTo(px, py) : x.moveTo(px, py);
      }
      x.closePath(); x.strokeStyle = grid; x.lineWidth = 1; x.stroke();
    }
    x.font = '9.5px -apple-system,system-ui,sans-serif';
    o.axes.forEach((ax, i) => {
      const a = A(i);
      x.strokeStyle = grid; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); x.stroke();
      x.fillStyle = cv('--fg-2', '#666');
      x.textAlign = Math.abs(Math.cos(a)) < .2 ? 'center' : (Math.cos(a) > 0 ? 'left' : 'right');
      x.textBaseline = Math.abs(Math.cos(a)) < .2 ? (Math.sin(a) > 0 ? 'top' : 'bottom') : 'middle';
      x.fillText(ax, cx + Math.cos(a) * (R + 12), cy + Math.sin(a) * (R + 12));
    });
    const cols = PAL();
    o.series.forEach((s, si) => {
      const col = s.color || cols[si % cols.length];
      x.beginPath();
      s.data.forEach((v, i) => {
        const a = A(i), rr = R * Math.max(0, Math.min(1, v / 100));
        const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
        i ? x.lineTo(px, py) : x.moveTo(px, py);
      });
      x.closePath();
      x.fillStyle = col; x.globalAlpha = .18; x.fill(); x.globalAlpha = 1;
      x.strokeStyle = col; x.lineWidth = 2; x.stroke();
      s.data.forEach((v, i) => {
        const a = A(i), rr = R * Math.max(0, Math.min(1, v / 100));
        x.beginPath(); x.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 3, 0, 7);
        x.fillStyle = col; x.fill();
      });
    });
    void fg;
    return c;
  }

  function legend(items) {
    const cols = PAL();
    return `<div class="legend">${items.map((t, i) =>
      `<span><i style="background:${items[i].color || cols[i % cols.length]}"></i>${esc(t.text || t)}</span>`).join('')}</div>`;
  }

  return { growth, line, bars, pie, radar, legend, PAL };
})();
