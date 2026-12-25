/* 财务管家「长期使用可靠性」专项测试：写入校验/回滚、配额满、损坏保护、备份导出 */
const fs = require('fs'), vm = require('vm'), webcrypto = require('crypto').webcrypto;
const BASE = 'D:/workbuddy/Hannah app/finance/';

function mkEl() {
  return {
    innerHTML: '', textContent: '', value: '', style: {}, dataset: {}, files: [],
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    clientWidth: 340, width: 0, height: 0,
    setAttribute() {}, getAttribute() { return null; }, appendChild() {}, remove() {},
    addEventListener() {}, removeEventListener() {}, scrollIntoView() {}, click() {}, focus() {},
    querySelector() { return mkEl(); }, querySelectorAll() { return []; },
    closest() { return mkEl(); }, contains() { return false; },
    getContext() { const noop = () => {}; return new Proxy({ createLinearGradient: () => ({ addColorStop: noop }), measureText: () => ({ width: 10 }) }, { get: (t, k) => (k in t ? t[k] : noop), set: () => true }); }
  };
}
const mem = new Map();
let BLOCK_WRITE = false;
const localStorage = {
  getItem: (k) => mem.has(k) ? mem.get(k) : null,
  setItem: (k, v) => { if (BLOCK_WRITE) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } mem.set(k, String(v)); },
  removeItem: (k) => mem.delete(k),
  get length() { return mem.size; }
};
const lsProxy = new Proxy(localStorage, {
  ownKeys: () => Array.from(mem.keys()),
  getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true })
});
const TABS = ['home', 'query', 'stats', 'add', 'set'].map((p) => { const e = mkEl(); e.dataset.p = p; return e; });
const sandbox = {
  console, setTimeout, clearTimeout, requestAnimationFrame: (f) => f(),
  Blob: class { constructor(a, o) { this.a = a; this.type = (o && o.type) || ''; } },
  File: class { constructor(a, n, o) { this.a = a; this.name = n; this.type = (o && o.type) || ''; } },
  URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} },
  TextEncoder, TextDecoder, crypto: webcrypto, localStorage: lsProxy,
  navigator: { vibrate() {}, clipboard: { writeText: async () => {} } },
  location: { protocol: 'https:', reload() {} },
  getComputedStyle: () => ({ getPropertyValue: () => '#999999' }),
  devicePixelRatio: 2, scrollY: 0,
  addEventListener() {}, removeEventListener() {}, scrollTo() {},
  document: {
    querySelector: () => mkEl(),
    querySelectorAll: (s, r) => (r ? [] : (String(s).indexOf('#tabbar') === 0 ? TABS : [])),
    createElement: () => mkEl(), addEventListener() {}, documentElement: mkEl(), body: mkEl()
  }
};
sandbox.window = sandbox; sandbox.self = sandbox;
vm.createContext(sandbox);

const pad = (n) => String(n).padStart(2, '0');
const rows = Array.from({ length: 12 }, (_, i) => ({
  id: 'r' + i, type: i % 4 === 0 ? 'in' : 'out', cat: i % 4 === 0 ? 'salary' : 'food',
  sub: '测试', amount: 10 + i, date: '2026-12-' + pad((i % 28) + 1),
  account: '微信', member: '', tags: [], note: '', ts: Date.now() - i * 1000
}));
mem.set('fin.rec', JSON.stringify({ plain: JSON.stringify(rows) }));

['cats.js', 'charts.js'].forEach((f) => vm.runInContext(fs.readFileSync(BASE + f, 'utf8'), sandbox, { filename: f }));
let src = fs.readFileSync(BASE + 'app.js', 'utf8');
const needle = '  boot();\n})();';
if (src.indexOf(needle) < 0) { console.log('FAIL: cannot expose internals (boot tail changed)'); process.exit(1); }
src = src.replace(needle, `  window.__T = { saveRecs, loadRecs, Store, statusBanner, backupState, exportJson, copyBackup,
    get RECS(){return RECS}, set RECS(v){RECS=v}, get DATA_LOCK(){return DATA_LOCK}, get DATA_ALERT(){return DATA_ALERT} };\n  boot();\n})();`);
vm.runInContext(src, sandbox, { filename: 'app.js' });

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('PASS  ' + name + (extra ? '  ' + extra : '')); } else { fail++; console.log('FAIL  ' + name + (extra ? '  ' + extra : '')); } };
const T = () => sandbox.window.__T;

(async () => {
  await new Promise((r) => setTimeout(r, 60));
  const t = T();
  ok('内部探针可用', !!t);
  ok('正常加载 12 笔', t.RECS.length === 12, 'got ' + t.RECS.length);
  ok('初始未锁数据', t.DATA_LOCK === false);

  // 1) 正常写入 + 写后回读校验
  await t.saveRecs();
  const encrypted = JSON.parse(mem.get('fin.rec'));
  ok('写入后为加密载荷', encrypted.plain == null && Array.isArray(encrypted.data));
  ok('密钥已落盘', !!mem.get('fin.secret'));
  await t.loadRecs();
  ok('加密数据可完整读回', t.RECS.length === 12, 'got ' + t.RECS.length);

  // 2) 配额满：必须抛友好错误、回滚内存、fin.rec 保持上一次正确值
  const good = mem.get('fin.rec');
  t.RECS.push({ id: 'overflow', type: 'out', cat: 'food', sub: '', amount: 1, date: '2026-12-25', account: '', member: '', tags: [], note: '', ts: Date.now() });
  BLOCK_WRITE = true;
  let msg = '';
  try { await t.saveRecs(); } catch (e) { msg = e.message; }
  BLOCK_WRITE = false;
  ok('配额满抛出友好提示', /存储空间已满/.test(msg), msg);
  ok('配额满时内存已回滚', t.RECS.length === 12, 'got ' + t.RECS.length);
  ok('配额满时旧数据未被破坏', mem.get('fin.rec') === good);

  // 3) 数据损坏：锁定 + 保留原始副本 + 禁止覆盖
  const corrupt = JSON.stringify({ iv: Array.from({ length: 12 }, (_, i) => i), data: [1, 2, 3] });
  mem.set('fin.rec', corrupt);
  await t.loadRecs();
  ok('损坏时进入保护锁', t.DATA_LOCK === true);
  ok('损坏时保留原始副本', mem.get('fin.rec.corrupt') === corrupt);
  ok('损坏时有明确提示', /数据读取异常/.test(t.DATA_ALERT));
  let msg2 = '';
  try { await t.saveRecs(); } catch (e) { msg2 = e.message; }
  ok('保护锁阻止覆盖写入', /保护状态/.test(msg2), msg2);
  ok('原始损坏数据仍在', mem.get('fin.rec') === corrupt);
  ok('总览出现数据保护提示', /数据保护中/.test(t.statusBanner()));

  // 4) 备份提醒：恢复正常数据后，从未备份时应出现
  mem.delete('fin.rec.corrupt');
  mem.set('fin.rec', JSON.stringify({ plain: JSON.stringify(rows) }));
  mem.delete('fin.lastBackup');
  await t.loadRecs();
  ok('可从损坏状态恢复正常', t.RECS.length === 12 && t.DATA_LOCK === false);
  ok('未备份时出现提醒条', /建议备份/.test(t.statusBanner()));

  // 5) 导出三通道中的下载/复制路径可完成，并写入 lastBackup
  await t.exportJson();
  ok('导出后记录备份时间', !!mem.get('fin.lastBackup'), mem.get('fin.lastBackup') || '');
  mem.delete('fin.lastBackup');
  await t.copyBackup();
  ok('复制备份后记录备份时间', !!mem.get('fin.lastBackup'));

  console.log('\nRESULT: ' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log('TEST CRASH :: ' + e.stack); process.exitCode = 1; });
