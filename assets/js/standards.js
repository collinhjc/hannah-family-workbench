/* ============================================================
   standards.js · 生长标准计算
   WHO Child Growth Standards（0-5岁，中国 WS/T 423-2013 采用）
   CDC 2000 Growth Charts LMS（>5岁对照 / 参考）
   LMS 法：Z = [ (X/M)^L - 1 ] / (L·S)   （L→0 时：Z = ln(X/M)/S）
   ============================================================ */
window.Std = (function () {
  const WHO = window.WHO_LMS || {};
  const CDC = window.CDC_LMS || {};

  const WHO_KEY = { weight: 'wfa', height: 'lhfa', head: 'hcfa', bmi: 'bfa' };
  const WHO_UNIT = { weight: 'kg', height: 'cm', head: 'cm', bmi: 'kg/m²' };
  // 5 岁以上改用 CDC 指标（月龄）
  const CDC_KEY_OLD = { weight: 'wtage', height: 'statage', bmi: 'bmiagerev' };
  const CDC_KEY_INF = { weight: 'wtageinf', height: 'lenageinf', head: 'hcageinf' };

  function bsearch(arr, x) {
    let lo = 0, hi = arr.length - 1;
    if (x <= arr[0][0]) return 0;
    if (x >= arr[hi][0]) return hi - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (arr[m][0] <= x) lo = m; else hi = m; }
    return lo;
  }
  function interp(arr, x) {
    if (!arr || !arr.length) return null;
    const i = bsearch(arr, x);
    const a = arr[i], b = arr[Math.min(i + 1, arr.length - 1)];
    const t = b[0] === a[0] ? 0 : (x - a[0]) / (b[0] - a[0]);
    return { L: a[1] + (b[1] - a[1]) * t, M: a[2] + (b[2] - a[2]) * t, S: a[3] + (b[3] - a[3]) * t };
  }

  /* ---------- LMS 查询 ---------- */
  function lms(kind, sex, ageDays) {
    const s = sex === 'f' || sex === 2 || sex === '女' ? 'f' : 'm';
    const k = WHO_KEY[kind];
    if (!k) return null;
    const arr = WHO[k + '_' + s];
    if (arr && ageDays >= 0 && ageDays <= 1856) {
      const v = interp(arr, ageDays);
      if (v) { v.source = 'WHO'; v.sourceName = 'WHO Child Growth Standards (2006)'; v.url = 'https://www.who.int/tools/child-growth-standards'; return v; }
    }
    // 超出 WHO 范围 → CDC
    const months = ageDays / 30.4375;
    const table = CDC[months < 36 ? CDC_KEY_INF[kind] : CDC_KEY_OLD[kind]];
    if (table) {
      const sexN = s === 'f' ? 2 : 1;
      const rows = table[sexN] || table[String(sexN)];
      const v = interp(rows, months);
      if (v) { v.source = 'CDC'; v.sourceName = 'CDC 2000 Growth Charts'; v.url = 'https://www.cdc.gov/growthcharts/percentile_data_files.htm'; return v; }
    }
    return null;
  }

  /* ---------- Z / 百分位 ---------- */
  function zOf(x, L, M, S) {
    if (!isFinite(x) || !isFinite(M) || M <= 0) return null;
    if (Math.abs(L) < 1e-7) return Math.log(x / M) / S;
    return (Math.pow(x / M, L) - 1) / (L * S);
  }
  function valOf(z, L, M, S) {
    if (Math.abs(L) < 1e-7) return M * Math.exp(S * z);
    return M * Math.pow(1 + L * S * z, 1 / L);
  }
  function erf(x) {
    const s = x < 0 ? -1 : 1; x = Math.abs(x);
    const a1 = .254829592, a2 = -.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = .3275911;
    const t = 1 / (1 + p * x);
    const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
    return s * y;
  }
  function normCdf(z) { return 0.5 * (1 + erf(z / Math.SQRT2)); }
  function pctOf(z) { return Math.round(normCdf(z) * 10000) / 100; }
  function pctText(p) {
    if (p < 1) return 'P<1';
    if (p > 99) return 'P>99';
    return 'P' + (Math.round(p * 10) / 10);
  }

  function bandOf(z) {
    const B = window.KB.Z_BANDS;
    for (const b of B) if (z >= b.min && z < b.max) return b;
    return B[B.length - 1];
  }

  /* ---------- 综合评估 ---------- */
  function evaluate(kind, sex, ageDays, value) {
    const v = lms(kind, sex, ageDays);
    if (!v || !isFinite(value)) return null;
    const z = zOf(value, v.L, v.M, v.S);
    if (z == null || !isFinite(z)) return null;
    const p = pctOf(z);
    return {
      kind, z: Math.round(z * 100) / 100, pct: p, pctText: pctText(p),
      band: bandOf(z),
      median: Math.round(v.M * 100) / 100,
      p3: Math.round(valOf(-1.881, v.L, v.M, v.S) * 100) / 100,
      p15: Math.round(valOf(-1.036, v.L, v.M, v.S) * 100) / 100,
      p50: Math.round(v.M * 100) / 100,
      p85: Math.round(valOf(1.036, v.L, v.M, v.S) * 100) / 100,
      p97: Math.round(valOf(1.881, v.L, v.M, v.S) * 100) / 100,
      unit: WHO_UNIT[kind] || '',
      source: v.source, sourceName: v.sourceName, url: v.url
    };
  }

  /* ---------- 曲线数据（供图表） ---------- */
  function curve(kind, sex, z, fromDay, toDay, step) {
    const s = sex === 'f' || sex === 2 ? 'f' : 'm';
    const out = [];
    const st = step || 7;
    for (let d = fromDay; d <= toDay; d += st) {
      const v = lms(kind, sex, d);
      if (v) out.push([d, Math.round(valOf(z, v.L, v.M, v.S) * 1000) / 1000]);
    }
    void s;
    return out;
  }

  /* ---------- 生长速度参考（WHO 中位值增量，kg/月、cm/月） ---------- */
  function velocity(kind, sex, ageDays, spanDays) {
    const a = lms(kind, sex, ageDays), b = lms(kind, sex, ageDays + (spanDays || 30));
    if (!a || !b) return null;
    return Math.round((b.M - a.M) * 100) / 100;
  }

  /* ---------- 成人（母亲）BMI 与判定（中国标准） ---------- */
  function adultBMI(h, w) {
    if (!h || !w) return null;
    const b = w / Math.pow(h / 100, 2);
    let t = '正常';
    if (b < 18.5) t = '偏瘦'; else if (b < 24) t = '正常'; else if (b < 28) t = '超重'; else t = '肥胖';
    return { bmi: Math.round(b * 10) / 10, tag: t, note: '依据《中国成人超重和肥胖症预防控制指南》：18.5–23.9 正常，24–27.9 超重，≥28 肥胖。' };
  }

  return { lms, zOf, valOf, pctOf, pctText, normCdf, evaluate, curve, velocity, adultBMI, bandOf, WHO_UNIT };
})();
