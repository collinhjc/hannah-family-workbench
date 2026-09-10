/* test.mjs · 无浏览器环境下的核心逻辑自检 */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const root = path.resolve(process.cwd());
const ctx = {
  console, TextEncoder, TextDecoder, Blob, URL, URLSearchParams,
  performance: { now: () => Date.now() },
  setTimeout, clearTimeout, setInterval, clearInterval,
  Math, Date, JSON, Object, Array, String, Number, Boolean, Error, Promise, RegExp, isFinite, parseFloat, parseInt
};
ctx.window = ctx;
ctx.globalThis = ctx;
vm.createContext(ctx);
const run = (p) => vm.runInContext(fs.readFileSync(path.join(root, p), 'utf8'), ctx, { filename: p });

let pass = 0, fail = 0;
const ok = (c, m, extra) => { c ? (pass++, console.log('  ✓', m, extra != null ? '→ ' + extra : '')) : (fail++, console.log('  ✗ FAIL', m, extra != null ? '→ ' + extra : '')); };

console.log('— 加载数据与计算模块 —');
run('assets/js/data/growth-who.js');
run('assets/js/data/growth-cdc.js');
run('assets/js/knowledge.js');
run('assets/js/standards.js');

console.log('\n— 1. WHO 生长标准计算 —');
{
  // 女婴 1 岁：中位体重 8.94kg
  const e = ctx.Std.evaluate('weight', 'f', 365, 8.94);
  ok(e && Math.abs(e.z) < 0.15, '1岁女孩 8.94kg 应接近 P50', e && `Z=${e.z} ${e.pctText} 中位=${e.median}`);
  const e2 = ctx.Std.evaluate('weight', 'f', 365, 7.0);
  ok(e2 && e2.z < -1.5, '7.0kg 应明显低于中位', e2 && `Z=${e2.z} ${e2.pctText} ${e2.band.t}`);
  const e3 = ctx.Std.evaluate('height', 'f', 730, 86.4);
  ok(e3 && Math.abs(e3.z) < 0.2, '2岁女孩 86.4cm 应接近 P50', e3 && `Z=${e3.z} ${e3.pctText}`);
  const e4 = ctx.Std.evaluate('head', 'f', 0, 33.9);
  ok(e4 && Math.abs(e4.z) < 0.3, '新生儿头围 33.9cm 接近中位', e4 && `Z=${e4.z}`);
  // 百分位换算
  ok(Math.abs(ctx.Std.pctOf(-1.881) - 3) < 0.1, 'Z=-1.881 对应 P3', ctx.Std.pctOf(-1.881));
  ok(Math.abs(ctx.Std.pctOf(1.881) - 97) < 0.1, 'Z=+1.881 对应 P97', ctx.Std.pctOf(1.881));
  ok(Math.abs(ctx.Std.pctOf(0) - 50) < 0.01, 'Z=0 对应 P50', ctx.Std.pctOf(0));
  // 逆运算
  const v = ctx.Std.valOf(1.881, ctx.Std.lms('weight', 'f', 365).L, ctx.Std.lms('weight', 'f', 365).M, ctx.Std.lms('weight', 'f', 365).S);
  ok(Math.abs(ctx.Std.zOf(v, ctx.Std.lms('weight', 'f', 365).L, ctx.Std.lms('weight', 'f', 365).M, ctx.Std.lms('weight', 'f', 365).S) - 1.881) < 0.01, 'LMS 正逆运算自洽');
  // 超 5 岁回落 CDC
  const e5 = ctx.Std.evaluate('weight', 'f', 365 * 8, 26);
  ok(e5 && e5.source === 'CDC', '8岁应使用 CDC 标准', e5 && e5.source);
  // 曲线点数
  const cv = ctx.Std.curve('weight', 'f', 0, 0, 730, 7);
  ok(cv.length > 100 && cv.every((p) => p[1] > 0), '生长曲线数据完整', cv.length + ' 点');
  // 成人 BMI
  const b = ctx.Std.adultBMI(165, 60);
  ok(b && b.bmi > 21.9 && b.bmi < 22.1 && b.tag === '正常', '成人 BMI 计算', `${b.bmi} ${b.tag}`);
}

console.log('\n— 2. 知识库完整性 —');
{
  const KB = ctx.KB;
  ok(KB.VACCINES.length === 14, '疫苗程序条目', KB.VACCINES.length);
  ok(KB.MILESTONES.length >= 10, '发育里程碑条目', KB.MILESTONES.length);
  ok(KB.TCM.length === 9, '中医体质 9 种', KB.TCM.length);
  ok(KB.BADUANJIN.length === 8, '八段锦 8 式', KB.BADUANJIN.length);
  ok(Object.keys(KB.PROSE).length === 10, '散文文风 10 种', Object.keys(KB.PROSE).length);
  ok(KB.COUPLE.length >= 6, '夫妻场景数', KB.COUPLE.length);
  ok(KB.MOTHER_QUIZ.length === 8, '背景设定问卷 8 题', KB.MOTHER_QUIZ.length);
  const ids = Object.keys(KB.REF);
  ok(ids.length >= 20, '参考来源条目', ids.length);
  const badUrl = ids.filter((k) => !/^https?:\/\//.test(KB.REF[k].u));
  ok(badUrl.length === 0, '所有来源链接为 http(s)', badUrl.join(',') || '全部合规');
  // 场景理论的引用完整性
  const missing = [];
  KB.COUPLE.forEach((c) => (c.theory || []).forEach((t) => { if (!KB.THEORY[t] && !KB.PHILO[t]) missing.push(c.n + '/' + t); }));
  ok(missing.length === 0, '场景理论引用均存在', missing.join(',') || 'ok');
}

console.log('\n— 3. 散文生成（10 种文风） —');
{
  ctx.App = { register() { } };
  ctx.Store = { get: (k, d) => d, set() { } };
  ctx.DB = { all: async () => [] };
  ctx.D = { fmt: (d, s) => String(d), parse: (x) => new Date(x), monthKey: () => '', days: () => 0, today: () => '' };
  run('assets/js/modules/bingo-essay.js');
  const mats = {
    photos: [{ day: '2026-01-01', topic: '第一次走路' }, { day: '2026-01-05', topic: '户外活动' }],
    notes: [{ date: '2026-01-02', text: '她第一次自己吃完一碗饭' }],
    moods: [{ date: '2026-01-03', text: '今天阳光很好' }],
    raw: '楼下那棵树开花了'
  };
  const keys = Object.keys(ctx.KB.PROSE);
  let allOk = true;
  keys.forEach((k) => {
    const r = ctx.BingoEssay.generate(k, mats, { from: '2026-01-01', to: '2026-01-31', topic: '第一次走路' });
    const len = r.text.replace(/\s/g, '').length;
    const good = r.title && len > 80 && len < 900 && r.text.split('\n\n').length >= 3;
    if (!good) { allOk = false; console.log('    !', k, '标题=' + r.title, '字数=' + len, '段数=' + r.text.split('\n\n').length); }
  });
  ok(allOk, '10 种文风均产出 3 段以上成稿', keys.length + ' 种');
  const demo = ctx.BingoEssay.generate('luxun', mats, { from: '', to: '', topic: '生活' });
  console.log('\n【鲁迅风格示例】\n' + demo.title + '\n' + demo.text + '\n');
}

console.log('\n— 4. 财务建议引擎 —');
{
  const store = {};
  ctx.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => store[k] = v, removeItem: (k) => delete store[k] };
  ctx.Store = {
    get: (k, d) => { try { const v = store['fw.' + k]; return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: (k, v) => store['fw.' + k] = JSON.stringify(v), del: (k) => delete store['fw.' + k]
  };
  ctx.D = {
    fmt: (d, s) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d)),
    monthKey: (d) => { const x = d instanceof Date ? d : new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; },
    days: () => 0, today: () => new Date().toISOString().slice(0, 10), parse: (x) => new Date(x)
  };
  ctx.uid = () => Math.random().toString(36).slice(2);
  ctx.money = (n) => (Math.round(n * 100) / 100).toFixed(2);
  ctx.Secure = { available: () => false, encrypt: async () => null, decrypt: async () => null };
  ctx.Modal = { confirm: async () => false, prompt: async () => '' };
  ctx.toast = () => { };
  ctx.Icons = { mic: '', chev: '' };
  ctx.Voice = { supported: () => false };
  ctx.el = () => ({ innerHTML: '', appendChild() { }, querySelector: () => null, querySelectorAll: () => [] });
  ctx.Charts = { pie() { }, bars() { } };
  ctx.Exp = { pdf() { } };
  ctx.Music = { STYLES: [] };
  ctx.VideoMaker = { SUB_STYLES: [], CLIPS: [], SIZES: [] };
  run('assets/js/modules/bingo-finance.js');
  const now = new Date();
  const mk = (type, cat, amount, date) => ({ id: Math.random(), type, cat, amount, date, note: '' });
  const recs = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 15).toISOString().slice(0, 10);
    recs.push(mk('in', '工资收入', 20000, d));
    recs.push(mk('out', '餐饮', 2300, d));
    recs.push(mk('out', '居住', 5000, d));
    recs.push(mk('out', '教育', 1200, d));
  }
  const adv = ctx.BingoFinance.advice(recs, ctx.D.monthKey(now), 'month');
  ok(adv.length >= 4, '建议条目生成', adv.length + ' 条');
  ok(adv.some((a) => a.t.indexOf('环比') >= 0), '包含环比分析');
  ok(adv.some((a) => a.t.indexOf('短期') >= 0 && /\d/.test(a.d)), '短期建议含量化数字');
  ok(adv.some((a) => a.t.indexOf('中期') >= 0), '包含 6 个月中期规划');
  ok(adv.some((a) => a.t.indexOf('长期') >= 0), '包含 1 年长期目标');
  console.log('\n【财务建议示例】');
  adv.forEach((a) => console.log('  · ' + a.t + '：' + a.d.replace(/\s+/g, ' ').slice(0, 110) + '…'));

  const v = ctx.BingoFinance.parseVoice('今天买菜花了58块');
  ok(v && v.amount === 58 && v.cat === '餐饮', '语音解析：买菜→餐饮', JSON.stringify(v));
  const v2 = ctx.BingoFinance.parseVoice('这个月发工资12000');
  ok(v2 && v2.type === 'in' && v2.cat === '工资收入', '语音解析：发工资→收入', JSON.stringify(v2));
}

console.log('\n— 5. DOCX 打包（零依赖 ZIP） —');
{
  ctx.document = { createElement: () => ({ style: {}, setAttribute() { }, click() { }, remove() { } }), body: { appendChild() { } } };
  ctx.Blob = Blob;
  run('assets/js/exporters.js');
  const blocks = [{ t: 'h1', s: '测试标题' }, { t: 'p', s: '这是一段中文正文，用于验证 DOCX 导出。' }];
  const blob = ctx.Exp.docx('测试', blocks, null);
  const buf = Buffer.from(await blob.arrayBuffer());
  ok(buf.slice(0, 2).toString() === 'PK', 'DOCX 文件头为 PK(zip)');
  ok(buf.indexOf(Buffer.from('word/document.xml')) > 0, '包含 document.xml');
  ok(buf.indexOf(Buffer.from('[Content_Types].xml')) > 0, '包含 Content_Types');
  // 校验 CRC：定位第一个 local header
  let off = 0, crcOk = true;
  while (off < buf.length - 4) {
    if (buf.readUInt32LE(off) !== 0x04034b50) break;
    const csize = buf.readUInt32LE(off + 18);
    const nlen = buf.readUInt16LE(off + 26);
    const elen = buf.readUInt16LE(off + 28);
    const name = buf.slice(off + 30, off + 30 + nlen).toString();
    const data = buf.slice(off + 30 + nlen + elen, off + 30 + nlen + elen + csize);
    const crc = buf.readUInt32LE(off + 14);
    const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
    let c = 0xFFFFFFFF; for (let i = 0; i < data.length; i++) c = CRC[(c ^ data[i]) & 0xFF] ^ (c >>> 8);
    if (((c ^ 0xFFFFFFFF) >>> 0) !== crc) { crcOk = false; console.log('    CRC 不符：', name); }
    off += 30 + nlen + elen + csize;
  }
  ok(crcOk, '所有 ZIP 条目 CRC32 校验通过');
}

console.log(`\n结果：通过 ${pass} 项，失败 ${fail} 项`);
process.exit(fail ? 1 : 0);
