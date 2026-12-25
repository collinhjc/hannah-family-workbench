/* ============================================================
   charts.js · 轻量 Canvas 图表（零依赖 / 离线可用 / 主题感知）
   ============================================================ */
(function () {
  'use strict';
  const css = (k) => getComputedStyle(document.documentElement).getPropertyValue(k).trim() || '#999';
  function setup(cv, h) {
    const w = cv.clientWidth || 320;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    cv.style.height = h + 'px';
    const c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    return { c, w, h };
  }
  const maxOf = (arrs) => {
    let m = 0; arrs.forEach((a) => a.forEach((v) => { if (v > m) m = v; }));
    return m > 0 ? m : 1;
  };
  const nice = (v) => {
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
  };
  function grid(c, w, h, pad, top, M, fmt) {
    c.strokeStyle = css('--hairline'); c.lineWidth = 1;
    c.fillStyle = css('--fg3'); c.font = '10px -apple-system,sans-serif'; c.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const y = top + (h - top - pad.b) * i / 4;
      c.beginPath(); c.moveTo(pad.l, y + .5); c.lineTo(w - pad.r, y + .5); c.stroke();
      c.fillText(fmt ? fmt(M * (4 - i) / 4) : String(Math.round(M * (4 - i) / 4)), pad.l - 5, y + 3);
    }
  }
  function xlabels(c, labels, w, h, pad) {
    const inner = w - pad.l - pad.r;
    const step = inner / Math.max(1, labels.length);
    const skip = Math.max(1, Math.ceil(labels.length / 7));
    c.fillStyle = css('--fg3'); c.font = '10px -apple-system,sans-serif'; c.textAlign = 'center';
    labels.forEach((t, i) => {
      if (i % skip !== 0 && i !== labels.length - 1) return;
      c.fillText(String(t), pad.l + step * (i + .5), h - 5);
    });
  }

  /* 分组柱状图 */
  function bars(cv, o) {
    const { c, w, h } = setup(cv, o.h || 190);
    const labels = o.labels || [], series = o.series || [];
    const pad = { l: 42, r: 10, t: 10, b: 22 };
    const M = nice(maxOf(series.map((s) => s.data || [])) * 1.08);
    const innerH = h - pad.t - pad.b, innerW = w - pad.l - pad.r;
    grid(c, w, h, pad, pad.t, M, o.fmt);
    const step = innerW / Math.max(1, labels.length);
    const gn = series.length || 1;
    const bw = Math.max(3, Math.min(15, step / (gn + 1.6)));
    series.forEach((s, si) => {
      (s.data || []).forEach((v, i) => {
        const bh = (v / M) * innerH;
        const x = pad.l + step * (i + .5) - (gn * bw + (gn - 1) * 3) / 2 + si * (bw + 3);
        const y = pad.t + innerH - bh;
        c.fillStyle = s.color || css('--accent');
        c.globalAlpha = .88;
        const r = Math.min(3, bw / 2);
        c.beginPath();
        if (c.roundRect) c.roundRect(x, y, bw, Math.max(1, bh), [r, r, 0, 0]);
        else c.rect(x, y, bw, Math.max(1, bh));
        c.fill(); c.globalAlpha = 1;
      });
    });
    xlabels(c, labels, w, h, pad);
  }

  /* 折线（带面积） */
  function line(cv, o) {
    const { c, w, h } = setup(cv, o.h || 190);
    const labels = o.labels || [], series = o.series || [];
    const pad = { l: 42, r: 12, t: 12, b: 22 };
    const M = nice(maxOf(series.map((s) => s.data || [])) * 1.08);
    const innerH = h - pad.t - pad.b, innerW = w - pad.l - pad.r;
    grid(c, w, h, pad, pad.t, M, o.fmt);
    const step = labels.length > 1 ? innerW / (labels.length - 1) : innerW;
    const X = (i) => pad.l + (labels.length > 1 ? step * i : innerW / 2);
    const Y = (v) => pad.t + innerH - (v / M) * innerH;
    series.forEach((s) => {
      const data = s.data || [], col = s.color || css('--accent');
      if (data.length > 1) {
        const g = c.createLinearGradient(0, pad.t, 0, pad.t + innerH);
        g.addColorStop(0, col + '38'); g.addColorStop(1, col + '02');
        c.beginPath(); c.moveTo(X(0), Y(data[0]));
        data.forEach((v, i) => { if (i) c.lineTo(X(i), Y(v)); });
        c.lineTo(X(data.length - 1), pad.t + innerH); c.lineTo(X(0), pad.t + innerH); c.closePath();
        c.fillStyle = g; c.fill();
      }
      c.beginPath(); c.strokeStyle = col; c.lineWidth = 2; c.lineJoin = 'round'; c.lineCap = 'round';
      data.forEach((v, i) => { i ? c.lineTo(X(i), Y(v)) : c.moveTo(X(i), Y(v)); });
      c.stroke();
      if (data.length <= 32) {
        c.fillStyle = col;
        data.forEach((v, i) => { c.beginPath(); c.arc(X(i), Y(v), 2.4, 0, Math.PI * 2); c.fill(); });
      }
    });
    xlabels(c, labels, w, h, pad);
  }

  /* 环形图 */
  function donut(cv, o) {
    const { c, w, h } = setup(cv, o.h || 200);
    const items = (o.items || []).filter((x) => x.value > 0);
    const total = items.reduce((s, x) => s + x.value, 0);
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 8, r = R * .62;
    if (!total) {
      c.fillStyle = css('--fg3'); c.font = '12px -apple-system,sans-serif'; c.textAlign = 'center';
      c.fillText('暂无数据', cx, cy); return;
    }
    let a = -Math.PI / 2;
    items.forEach((it) => {
      const ang = (it.value / total) * Math.PI * 2;
      c.beginPath(); c.arc(cx, cy, R, a, a + ang); c.arc(cx, cy, r, a + ang, a, true); c.closePath();
      c.fillStyle = it.color || css('--accent'); c.fill();
      a += ang;
    });
    c.textAlign = 'center';
    c.fillStyle = css('--fg'); c.font = '700 17px -apple-system,sans-serif';
    c.fillText(o.center || '', cx, cy + 1);
    c.fillStyle = css('--fg3'); c.font = '11px -apple-system,sans-serif';
    c.fillText(o.sub || '', cx, cy + 18);
  }

  window.FinCharts = { bars, line, donut };
})();
