/* build-growth.mjs
 * 构建权威生长标准离线数据：
 *  - WHO Child Growth Standards (0-5岁，L/M/S 扩展表)  —— 中国《WS/T 423-2013》5岁以下采用
 *  - CDC 2000 Growth Charts LMS (0-36月 & 2-20岁)      —— 作为对照参考
 * 产物：assets/js/data/growth-who.js / growth-cdc.js
 * 运行：node _tools/build-growth.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = path.resolve(process.cwd());
const CACHE = path.join(ROOT, '_tools', 'cache');
const OUT = path.join(ROOT, 'assets', 'js', 'data');
fs.mkdirSync(CACHE, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

/* ---------- 极简 XLSX 读取（zip + sheet xml） ---------- */
function readZipEntries(buf) {
  let eocd = -1;
  const min = Math.max(0, buf.length - 66000);
  for (let i = buf.length - 22; i >= min; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('EOCD not found');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const entries = {};
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const method = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const cmtLen = buf.readUInt16LE(p + 32);
    const lho = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    entries[name] = { method, compSize, lho };
    p += 46 + nameLen + extraLen + cmtLen;
  }
  return entries;
}
function readZipEntry(buf, e) {
  const nameLen = buf.readUInt16LE(e.lho + 26);
  const extraLen = buf.readUInt16LE(e.lho + 28);
  const start = e.lho + 30 + nameLen + extraLen;
  const raw = buf.subarray(start, start + e.compSize);
  return e.method === 0 ? raw : zlib.inflateRawSync(raw);
}
function colOf(ref) { return ref.replace(/[0-9]/g, ''); }
function parseSharedStrings(xml) {
  const out = [];
  const re = /<si>([\s\S]*?)<\/si>/g;
  let m;
  while ((m = re.exec(xml))) {
    let s = '';
    const t = m[1].match(/<t[^>]*>([\s\S]*?)<\/t>/g) || [];
    for (const x of t) s += x.replace(/<[^>]+>/g, '');
    out.push(s);
  }
  return out;
}
function parseSheet(xml, shared) {
  const rows = [];
  const rowRe = /<row[^>]*>([\s\S]*?)<\/row>|<row[^>]*\/>/g;
  let rm;
  while ((rm = rowRe.exec(xml))) {
    const body = rm[1] || '';
    const cells = {};
    const cRe = /<c([^>]*)>([\s\S]*?)<\/c>|<c([^>]*)\/>/g;
    let cm;
    while ((cm = cRe.exec(body))) {
      const attrs = cm[1] || cm[3] || '';
      const inner = cm[2] || '';
      const r = (attrs.match(/r="([A-Z]+[0-9]+)"/) || [])[1];
      if (!r) continue;
      const t = (attrs.match(/t="([a-z]+)"/) || [])[1];
      const v = (inner.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
      if (v === undefined) continue;
      let val;
      if (t === 's') val = shared[parseInt(v, 10)];
      else if (t === 'str') val = v;
      else val = parseFloat(v);
      cells[colOf(r)] = val;
    }
    rows.push(cells);
  }
  return rows;
}
async function loadXlsx(url, cacheName) {
  const fp = path.join(CACHE, cacheName);
  let buf;
  if (fs.existsSync(fp)) buf = fs.readFileSync(fp);
  else {
    const r = await fetch(url, { redirect: 'follow' });
    if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url);
    buf = Buffer.from(await r.arrayBuffer());
    fs.writeFileSync(fp, buf);
  }
  const entries = readZipEntries(buf);
  const ssName = Object.keys(entries).find((n) => n === 'xl/sharedStrings.xml');
  const shared = ssName ? parseSharedStrings(readZipEntry(buf, entries[ssName]).toString('utf8')) : [];
  const sheetName = Object.keys(entries).find((n) => /^xl\/worksheets\/sheet1\.xml$/.test(n))
    || Object.keys(entries).find((n) => /^xl\/worksheets\/.*\.xml$/.test(n));
  if (!sheetName) throw new Error('sheet not found in ' + cacheName);
  return parseSheet(readZipEntry(buf, entries[sheetName]).toString('utf8'), shared);
}
async function loadCsv(url, cacheName) {
  const fp = path.join(CACHE, cacheName);
  let txt;
  if (fs.existsSync(fp)) txt = fs.readFileSync(fp, 'utf8');
  else {
    const r = await fetch(url, { redirect: 'follow' });
    if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url);
    txt = await r.text();
    fs.writeFileSync(fp, txt);
  }
  return txt.trim().split(/\r?\n/).map((l) => l.split(',').map((s) => s.trim()));
}

/* ---------- WHO ---------- */
const WHO_BASE = 'https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/';
// [key, 目录, 文件名前缀, 输出指标名]
const WHO_SPEC = [
  ['lhfa', 'length-height-for-age', 'lhfa'],   // 身长/身高-for-age
  ['wfa', 'weight-for-age', 'wfa'],            // 体重-for-age
  ['hcfa', 'head-circumference-for-age', 'hcfa'], // 头围-for-age
  ['bfa', 'body-mass-index-for-age', 'bfa'],   // BMI-for-age
];
const DIRS = ['expanded-tables', 'expandable-tables'];

async function tryWho(dir0, prefix, sex) {
  const name = `${prefix}-${sex}-zscore-expanded-tables.xlsx`;
  for (const d of [dir0, ...DIRS.filter((x) => x !== dir0)]) {
    try {
      const rows = await loadXlsx(`${WHO_BASE}${prefix === 'bfa' ? 'body-mass-index-for-age' : WHO_SPEC.find((s) => s[0] === prefix)[1]}/${d}/${name}`, name);
      return rows;
    } catch (e) { /* next */ }
  }
  return null;
}

function extractLMS(rows) {
  // 找到表头行：包含 Day/Month 以及 L M S
  let hi = -1, hdr = null;
  for (let i = 0; i < Math.min(rows.length, 40); i++) {
    const vals = Object.values(rows[i]).map((v) => String(v).trim().toUpperCase());
    if (vals.includes('L') && vals.includes('M') && vals.includes('S')) { hi = i; hdr = rows[i]; break; }
  }
  if (hi < 0) return null;
  const colOf_ = (target) => {
    for (const k of Object.keys(hdr)) if (String(hdr[k]).trim().toUpperCase() === target) return k;
    return null;
  };
  const cL = colOf_('L'), cM = colOf_('M'), cS = colOf_('S');
  const cDay = colOf_('DAY') || colOf_('DAY/S') || colOf_('AGE');
  const cMonth = colOf_('MONTH');
  if (!cL || !cM || !cS || (!cDay && !cMonth)) return null;
  const out = [];
  for (let i = hi + 1; i < rows.length; i++) {
    const r = rows[i];
    const L = parseFloat(r[cL]), M = parseFloat(r[cM]), S = parseFloat(r[cS]);
    if (!isFinite(L) || !isFinite(M) || !isFinite(S)) continue;
    let age;
    if (cDay && r[cDay] !== undefined) age = parseFloat(r[cDay]);
    else age = parseFloat(r[cMonth]) * 30.4375;
    if (!isFinite(age)) continue;
    out.push([age, L, M, S]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}

function resample(data, step, maxAge) {
  const out = [];
  let i = 0;
  const A = (x) => data[i][0], Lv = (x) => data[i][1], Mv = (x) => data[i][2], Sv = (x) => data[i][3];
  for (let age = 0; age <= maxAge; age += step) {
    while (i < data.length - 2 && data[i + 1][0] < age) i++;
    const a0 = data[i][0], a1 = data[Math.min(i + 1, data.length - 1)][0];
    const t = a1 === a0 ? 0 : (age - a0) / (a1 - a0);
    const k = Math.min(i + 1, data.length - 1);
    out.push([
      age,
      +(data[i][1] + (data[k][1] - data[i][1]) * t).toFixed(5),
      +(data[i][2] + (data[k][2] - data[i][2]) * t).toFixed(4),
      +(data[i][3] + (data[k][3] - data[i][3]) * t).toFixed(5),
    ]);
  }
  return out;
}

/* ---------- 主流程 ---------- */
const whoOut = {};
for (const [key, dir, prefix] of WHO_SPEC) {
  for (const sex of ['boys', 'girls']) {
    let rows = null;
    for (const d of DIRS) {
      const name = `${prefix}-${sex}-zscore-expanded-tables.xlsx`;
      try {
        rows = await loadXlsx(`${WHO_BASE}${dir}/${d}/${name}`, name);
        break;
      } catch (e) { rows = null; }
    }
    if (!rows) { console.warn('  缺失:', key, sex); continue; }
    const lms = extractLMS(rows);
    if (!lms || !lms.length) { console.warn('  解析失败:', key, sex); continue; }
    const maxAge = key === 'hcfa' ? 1856 : 1856;
    whoOut[`${key}_${sex === 'boys' ? 'm' : 'f'}`] = resample(lms, 2, maxAge);
    console.log(`  WHO ${key}-${sex}: ${lms.length} 源行 -> ${whoOut[`${key}_${sex === 'boys' ? 'm' : 'f'}`].length} 采样点`);
  }
}

const whoJs = `/* 自动生成，请勿手改。来源：WHO Child Growth Standards (2006) 扩展表
 * https://www.who.int/tools/child-growth-standards
 * 结构：[ageDays, L, M, S]，步长 2 天，线性插值使用
 */
window.WHO_LMS = ${JSON.stringify(whoOut)};
window.WHO_META = { source: 'WHO Child Growth Standards (2006)', url: 'https://www.who.int/tools/child-growth-standards', unit: { wfa: 'kg', lhfa: 'cm', hcfa: 'cm', bfa: 'kg/m2' }, range: '0-1856 days (0-5y)' };
`;
fs.writeFileSync(path.join(OUT, 'growth-who.js'), whoJs, 'utf8');
console.log('growth-who.js', (whoJs.length / 1024).toFixed(1), 'KB');

/* ---------- CDC ---------- */
const CDC_BASE = 'https://www.cdc.gov/growthcharts/data/zscore/';
const CDC_FILES = ['wtageinf', 'lenageinf', 'hcageinf', 'wtage', 'statage', 'bmiagerev'];
const cdcOut = {};
for (const f of CDC_FILES) {
  try {
    const rows = await loadCsv(CDC_BASE + f + '.csv', f + '.csv');
    const head = rows[0].map((s) => s.toUpperCase());
    const iSex = head.indexOf('SEX');
    const iAge = head.findIndex((h) => /^AGEMOS$/.test(h));
    const iL = head.indexOf('L'), iM = head.indexOf('M'), iS = head.indexOf('S');
    const by = { 1: [], 2: [] };
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const s = parseInt(r[iSex], 10);
      if (!by[s]) continue;
      by[s].push([parseFloat(r[iAge]), parseFloat(r[iL]), parseFloat(r[iM]), parseFloat(r[iS])]);
    }
    cdcOut[f] = by;
    console.log(`  CDC ${f}: ${by[1].length}/${by[2].length} 行`);
  } catch (e) { console.warn('  CDC 缺失:', f, e.message); }
}
const cdcJs = `/* 自动生成，请勿手改。来源：CDC 2000 Growth Charts (LMS 参数)
 * https://www.cdc.gov/growthcharts/percentile_data_files.htm
 * cdcOut[指标][性别1男/2女] = [[ageMonths, L, M, S], ...]
 */
window.CDC_LMS = ${JSON.stringify(cdcOut)};
window.CDC_META = { source: 'CDC 2000 Growth Charts', url: 'https://www.cdc.gov/growthcharts/percentile_data_files.htm', unit: { wtageinf: 'kg', lenageinf: 'cm', hcageinf: 'cm', wtage: 'kg', statage: 'cm', bmiagerev: 'kg/m2' } };
`;
fs.writeFileSync(path.join(OUT, 'growth-cdc.js'), cdcJs, 'utf8');
console.log('growth-cdc.js', (cdcJs.length / 1024).toFixed(1), 'KB');
console.log('DONE');
