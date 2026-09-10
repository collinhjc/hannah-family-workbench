/**
 * 家庭工作台 · 端到端冒烟测试
 * 1) 本地静态服务器（IndexedDB 需要 http 源）
 * 2) 无头 Edge via CDP
 * 3) 捕获 console.error / pageerror / 失败请求
 * 4) 遍历三个栏目及全部二级模块入口
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const PORT = 8731;
const DBG = 9333;
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon'
};

function serve() {
  return new Promise((res) => {
    const s = http.createServer((req, rq) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p === '/') p = '/index.html';
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
        rq.writeHead(404); rq.end('nf'); return;
      }
      rq.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
      rq.end(fs.readFileSync(f));
    });
    s.listen(PORT, '127.0.0.1', () => res(s));
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const server = await serve();
  const userDir = path.join(os.tmpdir(), 'wb-edge-' + Date.now());
  const proc = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--remote-debugging-port=' + DBG, '--user-data-dir=' + userDir,
    '--mute-audio', 'about:blank'
  ], { stdio: 'ignore' });

  let target = null;
  for (let i = 0; i < 40 && !target; i++) {
    await sleep(400);
    try {
      const r = await fetch(`http://127.0.0.1:${DBG}/json/list`);
      const list = await r.json();
      target = list.find((t) => t.type === 'page');
    } catch (e) { /* wait */ }
  }
  if (!target) { console.log('FAIL: 无法连接浏览器'); proc.kill(); server.close(); process.exit(1); }

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });

  let id = 0; const pend = new Map(); const handlers = [];
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    else if (m.method) handlers.forEach((h) => h(m));
  });
  const send = (method, params = {}) => new Promise((r, j) => {
    const i = ++id;
    pend.set(i, (m) => (m.error ? j(new Error(method + ': ' + JSON.stringify(m.error))) : r(m.result)));
    ws.send(JSON.stringify({ id: i, method, params }));
  });

  const errors = [];
  await send('Runtime.enable'); await send('Log.enable');
  await send('Network.enable'); await send('Page.enable');
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      errors.push('EXCEPTION: ' + ((d.exception && d.exception.description) || d.text));
    } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      errors.push('CONSOLE: ' + (m.params.args || []).map((a) => a.value || a.description || '').join(' '));
    } else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') {
      errors.push('LOG: ' + m.params.entry.text);
    } else if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) {
      errors.push('HTTP' + m.params.response.status + ' ' + m.params.response.url);
    }
  });

  await send('Emulation.setUserAgentOverride', { userAgent: UA, platform: 'iPhone' });
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
  await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/index.html` });
  await sleep(2600);

  const ev = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) return 'ERR: ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
    return r.result.value;
  };

  console.log('=== 1. 启动 ===');
  console.log('  App:', await ev('typeof window.App'), '| Core:', await ev('typeof window.Core'));
  console.log('  模块注册表:', await ev('JSON.stringify({d:MODULES.daughter.length,m:MODULES.mother.length,b:MODULES.bingo.length})'));
  console.log('  splash 已隐藏:', await ev('document.getElementById("splash").hidden'));
  console.log('  主题:', await ev('document.body.dataset.theme'));
  console.log('  女儿页子节点:', await ev('document.querySelector(\'[data-page="daughter"]\').children.length'));

  console.log('\n=== 2. 栏目切换 ===');
  for (const tab of ['mother', 'bingo', 'daughter']) {
    await ev(`document.querySelector('.tab[data-tab="${tab}"]').click()`);
    await sleep(650);
    console.log(`  ${tab}: 卡片=${await ev(`document.querySelectorAll('[data-page="${tab}"] .feat').length`)} 主题=${await ev('document.body.dataset.theme')}`);
  }

  console.log('\n=== 3. 核心能力 ===');
  const rows = [
    ['WHO 指标表', 'Object.keys(window.WHO_LMS||{}).length'],
    ['CDC 指标表', 'Object.keys(window.CDC_LMS||{}).length'],
    ['知识库主键', 'Object.keys(window.KB||{}).length'],
    ['体重Z(女,365d,9.5kg)', 'JSON.stringify(Std.evaluate("weight","f",365,9.5))'],
    ['身长Z(女,365d,74cm)', 'JSON.stringify((function(){var r=Std.evaluate("height","f",365,74);return {z:r.z,pct:r.pctText,band:r.band,median:r.medium||r.median,src:r.source}})())'],
    ['头围Z(女,180d,43cm)', 'JSON.stringify((function(){var r=Std.evaluate("head","f",180,43);return {z:r.z,pct:r.pctText,band:r.band}})())'],
    ['超龄回落CDC(2200d,20kg)', 'JSON.stringify((function(){var r=Std.evaluate("weight","f",2200,20);return r?{z:r.z,src:r.source}:null})())'],
    ['曲线数据点', '(Std.curve("weight","f",0,0,730,25)||[]).length'],
    ['曲线P97末值(730d)', '(function(){var c=Std.curve("weight","f",1.881,0,730,25);return c.length?c[c.length-1][1]:null})()'],
    ['加密模块', 'typeof window.Secure'],
    ['加密可用', 'Secure.available()'],
    ['加密往返', '(async()=>{try{var e=await Secure.encrypt("abc123");var d=await Secure.decrypt(e);return d==="abc123"?"ok":"MISMATCH:"+d}catch(err){return "ERR:"+err.message}})()'],
    ['音乐风格', 'Object.keys(window.Music.STYLES||{}).length'],
    ['视频滤镜', 'Object.keys(window.VideoMaker.FILTERS||{}).length'],
    ['导出器', 'Object.keys(window.Exp||{}).join(",")']
  ];
  for (const [n, e] of rows) console.log('  ' + n + ':', await ev(e));

  console.log('\n=== 4. 数据写入（成长记录 / 财务） ===');
  console.log('  ' + await ev(`(function(){try{
    Store.set('d.records',[{id:'t1',date:'2026-01-01',weight:9.5,height:74,head:45},{id:'t2',date:'2026-06-01',weight:10.8,height:80,head:46.5}]);
    return 'd.records='+(Store.get('d.records',[])||[]).length+' 条';
  }catch(e){return 'ERR '+e.message}})()`));
  console.log('  ' + await ev(`(async()=>{try{
    await DB.put('photos',{id:'p1',day:'2026-07-02',topic:'公园',name:'a.jpg'});
    await DB.put('albums',{id:'a1',title:'夏日',photos:['p1']});
    return 'photos='+((await DB.all('photos'))||[]).length+' albums='+((await DB.all('albums'))||[]).length;
  }catch(e){return 'ERR '+e.message}})()`));
  console.log('  ' + await ev(`(async()=>{try{
    var rec=[{id:'f1',type:'expense',cat:'餐饮',amount:1280,date:'2026-09-02'},{id:'f2',type:'income',cat:'工资收入',amount:22000,date:'2026-09-05'}];
    Store.set('b.fin', Secure.available()? await Secure.encrypt(JSON.stringify(rec)) : {plain:rec});
    var raw=Store.get('b.fin',[]);
    var s = raw.plain!=null? raw.plain : await Secure.decrypt(raw);
    var list = JSON.parse(s);
    return '财务加密存储+解密= '+list.length+' 条, 密文非明文='+(typeof raw==='object'&&raw.iv!==undefined);
  }catch(e){return 'ERR '+e.message}})()`));

  console.log('\n=== 5. 散文 10 风格生成 ===');
  console.log('  ' + await ev(`(function(){try{
    var ks=['luxun','zhuziqing','mopa','gaook','hemingway','zhangailing','laoshe','bajin','xiaohong'];
    var m={photos:[{topic:'公园',day:'2026-07-02'},{topic:'海边',day:'2026-08-11'}],notes:[{text:'她第一次自己走路',date:'2026-07-02'},{text:'晚饭时她把碗推给我',date:'2026-08-11'}],moods:[{text:'安稳'}],raw:''};
    var out=[];for(var i=0;i<ks.length;i++){var r=BingoEssay.generate(ks[i],m,{from:'2026-01-01',to:'2026-09-01',topic:'夏天'});out.push(ks[i]+'='+r.text.length+'字');}
    return out.join(' | ');
  }catch(e){return 'ERR '+e.message+' @'+e.stack}})()`));
  console.log('  示例(朱自清)前80字: ' + await ev(`(function(){var m={photos:[{topic:'公园',day:'2026-07-02'}],notes:[{text:'她第一次自己走路',date:'2026-07-02'}],moods:[],raw:''};return BingoEssay.generate('zhuziqing',m,{from:'2026-01-01',to:'2026-09-01',topic:'夏天'}).text.slice(0,80).replace(/\\n/g,'/')})()`));

  console.log('\n=== 6. 模块入口逐一打开 ===');
  const entries = await ev(`JSON.stringify((function(){
    var r=[];['daughter','mother','bingo'].forEach(function(p){MODULES[p].forEach(function(m){r.push([p,m.rn,m.title])})});return r;})())`);
  for (const [page, rn, title] of JSON.parse(entries)) {
    const before = errors.length;
    const ok = await ev(`(function(){try{
      var m=(MODULES['${page}'].filter(function(x){return x.rn==='${rn}'}))[0];
      if(!m) return 'MISSING';
      if(m.gate && !m.gate()) return 'GATED';
      View.open({title:m.title,rn:m.rn,build:m.open,actions:m.actions});
      return 'ok';
    }catch(e){return 'ERR '+e.message}})()`);
    await sleep(420);
    const stat = await ev(`(function(){var b=document.querySelector('#viewLayer .view:last-child .view-bd');return b? (b.querySelectorAll('*').length+'节点/'+b.textContent.trim().length+'字') : 'NO-BODY'})()`);
    console.log(`  [${page}] ${title}: ${ok}, ${stat}, 新增错误=${errors.length - before}`);
    await ev(`View.closeAll()`);
    await sleep(240);
  }

  console.log('\n=== 8. 深度功能 ===');
  const deep = [
    ['设置档案(女,2025-03-01生)', `(function(){try{Store.set('d.profile',{name:'女儿',sex:'f',birth:'2025-03-01'});return JSON.stringify(Store.get('d.profile'))}catch(e){return 'ERR '+e.message}})()`],
    ['生长评估(18月龄)', `JSON.stringify((function(){var p=Store.get('d.profile');var b=new Date(p.birth);var days=Math.round((Date.now()-b)/864e5);var r=Std.evaluate('weight','f',days,10.5);return {ageDays:days,z:r.z,pct:r.pctText,band:r.band.t,src:r.source}})())`],
    ['折线图→dataURL', `(function(){try{var d=document.createElement('div');document.body.appendChild(d);Charts.line(d,{labels:['1月','2月','3月'],series:[{name:'体重',data:[3.2,4.1,4.9]}],h:200,unit:'kg'});var c=d.querySelector('canvas');return c?('ok '+c.width+'x'+c.height+' dataURL='+c.toDataURL().slice(0,22)):'no canvas'}catch(e){return 'ERR '+e.message}})()`],
    ['饼图→canvas', `(function(){try{var d=document.createElement('div');document.body.appendChild(d);Charts.pie(d,{items:[{n:'餐饮',v:3000},{n:'居住',v:6000}],h:200});return d.querySelector('canvas')?'ok':'no canvas'}catch(e){return 'ERR '+e.message}})()`],
    ['柱状图→canvas', `(function(){try{var d=document.createElement('div');document.body.appendChild(d);Charts.bars(d,{labels:['8月','9月'],series:[{name:'支出',data:[8000,9500]},{name:'收入',data:[22000,22000]}],h:200});return d.querySelector('canvas')?'ok':'no canvas'}catch(e){return 'ERR '+e.message}})()`],
    ['雷达图→canvas', `(function(){try{var d=document.createElement('div');document.body.appendChild(d);Charts.radar(d,{items:[{n:'认知',v:80},{n:'艺术',v:65},{n:'运动',v:70},{n:'社交',v:75}],h:220});return d.querySelector('canvas')?'ok':'no canvas'}catch(e){return 'ERR '+e.message}})()`],
    ['生长曲线图', `(function(){try{var d=document.createElement('div');document.body.appendChild(d);Charts.growth(d,{kind:'weight',sex:'f',records:[{date:'2025-06-01',weight:6},{date:'2026-01-01',weight:9.5},{date:'2026-06-01',weight:10.8}],birth:'2025-03-01'});return d.querySelector('canvas')?'ok':'no canvas'}catch(e){return 'ERR '+e.message}})()`],
    ['图表API', `Object.keys(window.Charts||{}).join(',')`],
    ['音乐合成(8秒)', `(async()=>{try{var b=await Music.build('warm',8);return b?('ok duration='+b.duration+'s sr='+b.sampleRate):'null'}catch(e){return 'ERR '+e.message}})()`],
    ['图表API', 'Object.keys(window.Charts||{}).join(",")'],
    ['PDF 打印管线', `(function(){try{Exp.reportHtml({title:'T',sections:[{title:'S',html:'<p>x</p>'}]});Exp.pdf('<h1>测试</h1>',{title:'t'});var r=document.getElementById('printRoot');return 'ok printRoot字符='+r.innerHTML.length}catch(e){return 'ERR '+e.message}})()`],
    ['DOCX 导出', `(function(){try{var b=Exp.docx('测试标题',['第一段。','第二段。']);return b?('ok '+b.size+'B'):'null'}catch(e){return 'ERR '+e.message}})()`],
    ['PNG 导出(canvas)', `(function(){try{var c=document.createElement('canvas');c.width=200;c.height=200;c.getContext('2d').fillRect(0,0,200,200);var r=Exp.png(c,'t');return 'ok(触发下载)'+(r===undefined?'':JSON.stringify(r).slice(0,40))}catch(e){return 'ERR '+e.message}})()`],
    ['报告HTML(含文献脚注)', `(function(){try{var h=Exp.reportHtml({title:'T',subtitle:'S',sections:[{title:'S',html:'<p>x</p>'}],refs:[{n:'WHO Child Growth Standards',u:'https://www.who.int/tools/child-growth-standards'}]});return 'ok '+h.length+'字符, 含WHO='+(h.indexOf('WHO')>=0)+', 含免责声明='+(h.indexOf('不构成医疗诊断')>=0)}catch(e){return 'ERR '+e.message}})()`],
    ['知识库权威来源', 'Object.keys(KB.REF||{}).length + " 条"'],
    ['疫苗程序月龄', 'Object.keys(KB.VACCINES||{}).length + " 项"'],
    ['发育里程碑', 'Object.keys(KB.MILESTONES||{}).length + " 项"'],
    ['夫妻场景', 'Object.keys(KB.COUPLE||{}).length + " 个"'],
    ['散文风格库', 'Object.keys(KB.PROSE||{}).length + " 种"'],
    ['分享能力(Web Share)', `'navigator.share='+(typeof navigator.share)+' navigator.canShare='+(typeof navigator.canShare)`]
  ];
  for (const [n, e] of deep) console.log('  ' + n + ':', await ev(e));

  console.log('\n=== 9. 视频合成（合成图 + 音乐 + 字幕）===');
  console.log('  ' + await ev(`(async()=>{try{
    function mk(color){var c=document.createElement('canvas');c.width=640;c.height=640;var x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,640,640);x.fillStyle='#fff';x.font='48px sans-serif';x.fillText('Hannah',220,330);return c.toDataURL('image/png');}
    var items=[{src:mk('#F6C6A8'),caption:'第1张 · 她笑了起来'},{src:mk('#F7E2B8'),caption:'第2张 · 阳光很好'},{src:mk('#C9D8C5'),caption:'第3张 · 草地上的午睡'}];
    var r=await VideoMaker.render({items:items,music:'warm',subStyle:'round',clip:'fast',filter:'warm',size:'square',title:'成长影集',onProgress:function(){}});
    return r?('ok '+Math.round(r.blob.size/1024)+'KB mime='+r.mime+' ext='+r.ext):'null';
  }catch(e){return 'ERR '+e.message}})()`));

  console.log('\n=== 10. 错误汇总 ===');
  if (!errors.length) console.log('  无 console / page 错误');
  else { console.log('  共 ' + errors.length + ' 条：'); errors.slice(0, 30).forEach((x) => console.log('   x ' + String(x).slice(0, 260))); }

  try { ws.close(); } catch (e) {}
  proc.kill(); server.close();
  setTimeout(() => process.exit(0), 400);
})().catch((e) => { console.error('RUNNER FAIL', e); process.exit(1); });
