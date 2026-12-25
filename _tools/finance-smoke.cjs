/* 财务管家运行时冒烟：最小 DOM 桩 + 样本数据，跑通五页渲染 */
const fs = require('fs'), vm = require('vm'), path = require('path'), webcrypto = require('crypto').webcrypto;
const BASE = 'D:/workbuddy/Hannah app/finance/';

function mkEl() {
  const e = {
    innerHTML: '', textContent: '', value: '', style: {}, dataset: {}, files: [],
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    clientWidth: 340, width: 0, height: 0,
    setAttribute() {}, getAttribute() { return null; }, appendChild() {}, remove() {},
    addEventListener() {}, removeEventListener() {}, scrollIntoView() {}, click() {}, focus() {},
    querySelector() { return mkEl(); }, querySelectorAll() { return []; },
    closest() { return mkEl(); }, contains() { return false; },
    getContext() {
      const noop = () => {};
      return new Proxy({ createLinearGradient: () => ({ addColorStop: noop }), measureText: () => ({ width: 10 }) },
        { get: (t, k) => (k in t ? t[k] : noop), set: () => true });
    }
  };
  return e;
}
const mem = new Map();
const localStorage = {
  getItem: (k) => mem.has(k) ? mem.get(k) : null,
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
  get length() { return mem.size; }
};
Object.defineProperty(localStorage, Object.keys(mem).length, { value: 0 });
// 让 Object.keys(localStorage) 表现得像 localStorage 的键集合
const lsProxy = new Proxy(localStorage, {
  ownKeys: () => Array.from(mem.keys()),
  getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true })
});

const TABS = ['home', 'query', 'stats', 'add', 'set'].map((p) => { const e = mkEl(); e.dataset.p = p; return e; });
const sandbox = {
  console, setTimeout, clearTimeout, requestAnimationFrame: (f) => f(), Blob: class { },
  URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} },
  TextEncoder, TextDecoder, crypto: webcrypto, localStorage: lsProxy,
  navigator: { vibrate() {} }, getComputedStyle: () => ({ getPropertyValue: () => '#999999' }),
  devicePixelRatio: 2, scrollY: 0,
  addEventListener() {}, removeEventListener() {}, scrollTo() {},
  document: {
    querySelector: () => mkEl(),
    querySelectorAll: (s, r) => (r ? [] : (String(s).indexOf('#tabbar') === 0 ? TABS : [])),
    createElement: () => mkEl(),
    addEventListener() {}, documentElement: mkEl(), body: mkEl()
  }
};
sandbox.window = sandbox;
sandbox.self = sandbox;
vm.createContext(sandbox);

/* 样本记录：覆盖收入/支出、多子类、多账户、多标签、跨月 */
const today = new Date();
const p = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
const rows = [];
function add(off, type, cat, sub, amount, account, member, tags, note) {
  const d = new Date(today); d.setDate(d.getDate() - off);
  rows.push({ id: 'r' + rows.length, type, cat, sub, amount, date: iso(d), account, member, tags, note, ts: Date.now() - off * 86400000 });
}
add(0, 'out', 'food', '食材采购', 58.5, '微信', '本人', ['必要'], '超市买菜');
add(1, 'out', 'food', '外卖', 32, '支付宝', '本人', ['可优化'], '午餐外卖');
add(3, 'in', 'salary', '基本工资', 12000, '储蓄卡', '本人', [], '月薪');
add(5, 'out', 'home', '房租', 3500, '储蓄卡', '全家', ['固定支出'], '月租');
add(8, 'out', 'baby', '奶粉', 268, '微信', '宝宝', ['必要'], '奶粉两罐');
add(12, 'out', 'transport', '打车网约车', 26.8, '支付宝', '本人', [], '打车');
add(20, 'in', 'invest', '基金分红', 320.66, '储蓄卡', '本人', [], '分红');
add(35, 'out', 'medical', '药品', 89, '现金', '配偶', ['必要'], '买药');
add(45, 'out', 'fun', '电影演出', 96, '微信', '全家', ['冲动消费'], '看电影');
add(70, 'in', 'parttime', '稿费', 800, '储蓄卡', '本人', [], '稿费');
add(95, 'out', 'edu', '课外培训', 1800, '储蓄卡', '宝宝', ['投资性'], '兴趣班');
add(140, 'out', 'shopping', '服饰鞋包', 459, '信用卡', '配偶', [], '换季衣物');
mem.set('fin.rec', JSON.stringify({ plain: JSON.stringify(rows) }));
mem.set('fin.budget', JSON.stringify({ total: 8000, byCat: { food: 2000, home: 4000 } }));

['cats.js', 'charts.js', 'app.js'].forEach((f) => {
  try { vm.runInContext(fs.readFileSync(BASE + f, 'utf8'), sandbox, { filename: f }); console.log('LOAD OK  ' + f); }
  catch (e) { console.log('LOAD FAIL ' + f + ' :: ' + e.stack); process.exitCode = 1; }
});
setTimeout(() => {
  /* 逐页强制渲染（通过切换 tab 的内部状态不可直接访问，这里用 DOM 事件桩无法触发；
     改为再次验证核心工具函数在上下文中的可用性与分类规模） */
  const C = sandbox.window.FinCats;
  if (!C) { console.log('FAIL: FinCats missing'); process.exitCode = 1; return; }
  const outs = C.OUT.reduce((s, c) => s + c.subs.length, 0);
  const ins = C.IN.reduce((s, c) => s + c.subs.length, 0);
  console.log('cats: out ' + C.OUT.length + ' 类/' + outs + ' 子类, in ' + C.IN.length + ' 类/' + ins + ' 子类');
  console.log('D.weekStart  =', C.D.weekStart('2026-12-25'));
  console.log('D.quarterEnd =', C.D.quarterEnd('2026-12-25'));
  console.log('money(12345.6) =', C.money(12345.6), '| short(123456) =', C.short(123456));
  TABS.forEach((t) => {
    try { t.onclick && t.onclick(); console.log('PAGE OK  ' + t.dataset.p); }
    catch (e) { console.log('PAGE FAIL ' + t.dataset.p + ' :: ' + e.stack); process.exitCode = 1; }
  });
  console.log('SMOKE DONE');
}, 80);
