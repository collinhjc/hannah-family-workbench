/* ============================================================
   aihelper.js · 跨板块共用的「AI 指令辅助 + 外部跳转」
   作用：当本工作台无法完美解答时，依据当前栏目的数据与用户所选标签，
   自动整理好一段精确指令，并提供国内/国外主流 AI App 的打开入口，
   让用户在外部 App 打开后即可直接继续对话。
   ============================================================ */
window.AIHelper = (function () {
  'use strict';

  /* 国内 / 国外主流 AI（均为官方首页，打开后由用户自行提问） */
  const APPS = [
    { n: '豆包', u: 'https://www.doubao.com/', region: '国内' },
    { n: '文心一言', u: 'https://yiyan.baidu.com/', region: '国内' },
    { n: 'Kimi', u: 'https://kimi.moonshot.cn/', region: '国内' },
    { n: '通义千问', u: 'https://tongyi.aliyun.com/', region: '国内' },
    { n: '智谱清言', u: 'https://chatglm.cn/', region: '国内' },
    { n: 'ChatGPT', u: 'https://chat.openai.com/', region: '国外' },
    { n: 'Claude', u: 'https://claude.ai/', region: '国外' },
    { n: 'Gemini', u: 'https://gemini.google.com/', region: '国外' }
  ];

  /* 各板块默认标签（用户在面板里可增删） */
  const TAGS = {
    daughter: ['身高体重', '喂养与辅食', '睡眠作息', '大运动发展', '语言发展', '疫苗与体检', '疾病护理', '情绪与行为', '早教启蒙', '入园适应'],
    future: ['认知发展', '语言与符号', '逻辑与因果', '空间与建构', '身体与动觉', '音乐与美术', '社交与共情', '性格特质', '学业规划', '兴趣培养'],
    mother: ['产后恢复', '体重与体脂', '腹直肌分离', '盆底肌康复', '睡眠与精力', '情绪管理', '伴侣关系', '家庭分工', '职业规划', '中医调养'],
    health: ['体重管理', '体脂率', '运动方案', '饮食搭配', '盆底康复', '腹直肌恢复', '睡眠改善', '精力提升', '西医指标', '中医体质'],
    joy: ['情绪调节', '自我关怀', '伴侣沟通', '家庭和睦', '角色平衡', '职业追求', '压力应对', '正念练习'],
    couple: ['育儿分歧', '沟通不畅', '亲密关系', '财务压力', '长辈相处', '分工协调', '冲突修复']
  };

  /* 组装指令文本 */
  function compose(o) {
    o = o || {};
    const board = o.board || '家庭工作台';
    const ctx = (o.context || '').trim();
    const tags = (o.tags || []).filter(Boolean);
    const q = (o.question || '').trim();
    const lines = [];
    lines.push('我是家长，正在使用「' + board + '」记录家庭与宝宝的成长数据，需要更专业/个性化的建议。');
    if (ctx) lines.push('\n【我已记录的数据背景】\n' + ctx);
    if (q) lines.push('\n【我的具体问题】\n' + q);
    lines.push('\n【我希望重点获得的建议方向】\n' + (tags.length ? tags.map((t) => '· ' + t).join('\n') : '· 整体评估与下一步建议'));
    lines.push('\n请结合上述信息，给出具体、可执行、分步骤的建议，并尽量说明依据（如权威指南或研究）。若涉及用药或诊断，请提醒以面诊医生意见为准。');
    return lines.join('\n');
  }

  /* 复制指令（尽力兼容，失败则弹窗展示） */
  function copyPrompt(text) {
    const done = () => toast('指令已复制，去 AI App 粘贴即可继续提问');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, () => fallback(text));
    } else fallback(text);
  }
  function fallback(text) {
    const layer = $('#modalLayer');
    const mask = el('div', { class: 'modal-mask on' });
    const mb = el('div', { class: 'modal on' });
    mb.innerHTML = `<h3>指令已为你整理好</h3>
      <p class="tiny muted" style="line-height:1.7;margin:0 0 8px">复制下面的指令，粘贴到任意 AI App 中即可精确继续提问：</p>
      <textarea class="textarea" id="cp" style="height:200px;font-size:12px;line-height:1.6">${esc(text)}</textarea>
      <div class="modal-act"><button class="btn primary" data-a="ok">复制</button></div>`;
    layer.appendChild(mask); layer.appendChild(mb);
    const ta = mb.querySelector('#cp');
    const close = () => { mask.remove(); mb.remove(); };
    mask.onclick = close;
    mb.querySelector('[data-a=ok]').onclick = () => { try { ta.select(); document.execCommand('copy'); } catch (e) { } toast('已复制'); close(); };
    setTimeout(() => { ta.focus(); ta.select(); }, 340);
  }

  /* 打开辅助面板 */
  function open(o) {
    o = o || {};
    const board = o.board || '家庭工作台';
    const defTags = (o.tags && o.tags.length ? o.tags : (TAGS[o.boardKey] || TAGS.mother)).slice();
    const sel = new Set(defTags);
    const body = el('div', { class: 'stack' });
    body.innerHTML = `
      <div class="note">本工作台给出的是基于内置知识库与权威标准的科普参考；如需更个性化的连续对话，可把下面的「指令」直接带去专业 AI App 继续问。</div>
      ${o.context ? `<div class="card" style="margin-bottom:10px"><b style="font-size:13.5px">当前数据背景</b><p class="tiny muted" style="margin:6px 0 0;line-height:1.7;white-space:pre-wrap">${esc(o.context)}</p></div>` : ''}
      <div class="field"><label>选择你想咨询的方向（点选，可多选）</label>
        <div class="chips" id="tg">${defTags.map((t) => `<button class="chip on" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      </div>
      <div class="field"><label>自动整理的指令（可手动修改）</label>
        <textarea class="textarea" id="pr" style="height:170px;font-size:12px;line-height:1.6"></textarea>
      </div>
      <button class="btn primary block" id="copy">复制指令</button>
      <div class="sec" style="margin-top:14px"><h3>打开 AI App 继续咨询</h3><span class="sub">国内 / 国外</span></div>
      <div id="apps"></div>`;
    const s = Sheet.open({ title: o.title || '进一步咨询 AI 助手', body });
    const ta = body.querySelector('#pr');
    const refreshPrompt = () => { ta.value = compose({ board, context: o.context, tags: [...sel], question: o.question }); };
    body.querySelectorAll('#tg .chip').forEach((b) => b.onclick = () => {
      if (sel.has(b.dataset.t)) { sel.delete(b.dataset.t); b.classList.remove('on'); }
      else { sel.add(b.dataset.t); b.classList.add('on'); }
      refreshPrompt();
    });
    refreshPrompt();
    body.querySelector('#copy').onclick = () => copyPrompt(ta.value);

    // App 入口（分组）
    const appsBox = body.querySelector('#apps');
    ['国内', '国外'].forEach((region) => {
      const g = el('div'); g.style.margin = '8px 0 4px';
      g.innerHTML = `<div class="tiny muted" style="margin:6px 0">${region}</div>`;
      const wrap = el('div', { class: 'chips' });
      APPS.filter((a) => a.region === region).forEach((a) => {
        const b = el('button', { class: 'chip app' }, esc(a.n) + ' ↗');
        b.onclick = () => {
          copyPrompt(ta.value);
          try { window.open(a.u, '_blank', 'noopener'); } catch (e) { location.href = a.u; }
          toast('已复制指令并打开 ' + a.n);
        };
        wrap.appendChild(b);
      });
      g.appendChild(wrap); appsBox.appendChild(g);
    });
    return s;
  }

  /* 便捷：根据当前数据生成各板块 context 片段 */
  function ctxDaughter() {
    const p = Store.get('d.profile', null);
    const recs = Store.get('d.records', []);
    if (!p) return '尚未建立宝宝档案。';
    const days = D.days(p.birth, D.today());
    const last = recs[recs.length - 1];
    const parts = [];
    parts.push(`${p.sex === 'f' ? '女' : '男'}宝，出生 ${D.fmt(p.birth, 'cn')}，当前 ${D.ageText(days)}`);
    if (last) {
      if (last.h) parts.push('身高 ' + last.h + 'cm');
      if (last.w) parts.push('体重 ' + last.w + 'kg');
      if (last.hc) parts.push('头围 ' + last.hc + 'cm');
      if (last.sleep) parts.push('近期睡眠 ' + last.sleep + 'h/日');
    }
    return parts.join('；') + '。';
  }
  function ctxMother() {
    const m = MotherProfile && MotherProfile.get ? MotherProfile.get() : null;
    const h = Store.get('m.health', []);
    const b = Store.get('m.body', {});
    const parts = [];
    if (m && m.a) {
      parts.push('产后阶段：' + (KB.MOTHER_QUIZ.find((q) => q.id === 'postpartum') ? '' : '') + (['孕晚期/临产', '0-3个月', '3-6个月', '6-12个月', '1-3岁', '3岁以上'][m.a.postpartum] || ''));
      if (m.summary) parts.push(m.summary);
    }
    if (b) { if (b.height) parts.push('身高 ' + b.height + 'cm'); if (b.pre) parts.push('孕前体重 ' + b.pre + 'kg'); }
    if (h.length) {
      const last = h[h.length - 1];
      if (last.w) parts.push('最近体重 ' + last.w + 'kg');
      if (last.fat) parts.push('体脂 ' + last.fat + '%');
      if (last.pelvic != null) parts.push('盆底自评 ' + last.pelvic + '/5');
    }
    return parts.join('；') + '。';
  }

  function safeCtx(fn) { try { return fn ? fn() : ''; } catch (e) { return ''; } }

  /* 通用底部入口：每个二级视图末尾附「细化指令并咨询 AI」 */
  function footerFor(rn) {
    rn = rn || '';
    let board = '家庭工作台', boardKey = 'health', context = '';
    if (rn.indexOf('d.') === 0) { board = '女儿成长'; boardKey = 'daughter'; context = safeCtx(ctxDaughter); }
    else if (rn.indexOf('m.') === 0) { board = '母亲身心'; boardKey = 'health'; context = safeCtx(ctxMother); }
    else if (rn.indexOf('b.') === 0) { board = '家庭'; boardKey = 'family'; context = ''; }
    const btn = el('button', { class: 'btn block aihelp-foot', id: 'aihelpFoot' }, '🌐 无法完美解答时 · 细化指令并咨询 AI');
    btn.onclick = () => open({ board, boardKey, context, title: '进一步咨询 AI 助手' });
    return btn;
  }

  return { open, compose, footerFor, APPS, TAGS, ctxDaughter, ctxMother };
})();
