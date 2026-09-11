/* ============================================================
   mother-joy.js · 快乐妈妈（心情 · 今日奇迹 · 月度回顾 · 针对性建议）
   理论依据（PERMA / 自我关怀 / CBT / 正念 / 依恋 / 自我决定论）
   仅作为建议生成的内部参考，不在界面展开理论长文（build() 保留为内部数据库）。
   ============================================================ */
(function () {
  /* ---------- 心情标签（多元，含效价 val 与颜色） ---------- */
  const MOODS = [
    { id: 'exhausted', n: '疲惫不堪', v: 1, c: '#8C8C8C' },
    { id: 'down', n: '低落沮丧', v: 1, c: '#6B7A8F' },
    { id: 'lonely', n: '孤单无助', v: 1, c: '#7E6BA8' },
    { id: 'anxious', n: '焦虑不安', v: 2, c: '#C97B84' },
    { id: 'irritable', n: '烦躁易怒', v: 2, c: '#D9695F' },
    { id: 'overwhelm', n: '压力过载', v: 2, c: '#B5643C' },
    { id: 'plain', n: '平淡', v: 3, c: '#A8B5A2' },
    { id: 'calm', n: '平静安稳', v: 3, c: '#7FB5C9' },
    { id: 'relaxed', n: '轻松自在', v: 4, c: '#9FD3B0' },
    { id: 'content', n: '满足踏实', v: 4, c: '#8FBF9F' },
    { id: 'supported', n: '被理解支持', v: 4, c: '#8FB8D9' },
    { id: 'happy', n: '开心愉快', v: 5, c: '#5BB98C' },
    { id: 'joy', n: '幸福甜蜜', v: 5, c: '#F2A65A' },
    { id: 'grateful', n: '心怀感恩', v: 5, c: '#E8B04B' },
    { id: 'achieved', n: '有成就感', v: 5, c: '#C9A227' }
  ];

  /* 兼容旧数据：旧记录只存 v(1-5)，新记录存 m(id)+v */
  const moodOf = (m) => {
    if (!m) return null;
    if (m.m) return MOODS.find((x) => x.id === m.m) || null;
    return MOODS[(m.v || 3) - 1] || null;
  };
  const moodValence = (m) => { const x = moodOf(m); return x ? x.v : (m && m.v ? m.v : 3); };
  const moodColor = (m) => { const x = moodOf(m); return x ? x.c : 'var(--chip)'; };

  const mood = {
    all: () => Store.get('m.mood', []),
    add: (mid) => {
      const a = mood.all();
      const x = MOODS.find((m) => m.id === mid);
      a.push({ id: uid(), date: D.today(), m: mid, v: x ? x.v : 3, note: '' });
      Store.set('m.mood', a.slice(-180));
    }
  };

  const miracle = {
    all: () => Store.get('m.miracle', []),
    add: (text) => {
      const a = miracle.all();
      a.push({ id: uid(), date: D.today(), text: text });
      Store.set('m.miracle', a.slice(-180));
    },
    del: (id) => Store.set('m.miracle', miracle.all().filter((x) => x.id !== id))
  };

  function profile() {
    const p = MotherProfile.get();
    return p ? MotherProfile.analyze(p.a) : null;
  }

  function monthInfo() {
    const now = new Date();
    const y = now.getFullYear(), m = now.getMonth() + 1;
    const dim = new Date(y, m, 0).getDate();
    const days = [];
    for (let d = 1; d <= dim; d++) days.push(y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0'));
    return { y, m, dim, days, today: D.today() };
  }

  /* ---------- 现状：宝宝阶段 + 身体状态（用于个性化建议） ---------- */
  function stageText() {
    const p = Store.get('d.profile', null);
    if (!p || !p.birth) return '';
    const mo = Math.floor(D.days(p.birth, D.today()) / 30.4);
    if (mo < 3) return '宝宝约 ' + mo + ' 个月（新生儿期，睡眠最碎片化）';
    if (mo < 6) return '宝宝约 ' + mo + ' 个月（翻身/学坐期）';
    if (mo < 12) return '宝宝约 ' + mo + ' 个月（爬行/学站期）';
    return '宝宝约 ' + mo + ' 个月（学步/语言发展期）';
  }
  function physioText() {
    try {
      const a = (window.MotherHealth && MotherHealth.assess) ? MotherHealth.assess() : null;
      if (!a) return '';
      const bad = (a.items || []).filter((i) => /偏低|需关注|偏高|重度|中度/.test(i.t || ''));
      if (bad.length) return '身体状态：' + bad.map((i) => i.k + '（' + i.t + '）').join('、');
      return '身体状态：各项指标大体平稳';
    } catch (e) { return ''; }
  }

  /* ---------- 按心情给建议（参考理论，不展开理论） ---------- */
  function moodAdvice(mid) {
    const m = MOODS.find((x) => x.id === mid) || MOODS[7];
    const v = m.v;
    const groups = [];
    if (v <= 2) {
      groups.push({
        t: '① 先把身体稳住', items: [
          '先确认今天吃过东西、喝过水——低血糖和缺水会显著放大情绪波动。',
          '做 4 轮 4-7-8 呼吸（吸 4 秒、屏 7 秒、呼 8 秒），先把生理唤醒降下来再处理事情。',
          '争取 20 分钟独处：请家人接手，去阳台或洗手间待一会儿也有效。'
        ]
      });
      groups.push({
        t: '② 把今天的期待降到最低', items: [
          '任务清单只留 1 件必做，其余标记为"可以明天做"。',
          '用"够好"代替"完美"：孩子今天安全、被回应过，就是达标的一天。',
          '给情绪命名——"我现在感到___，是因为___"。命名本身就能降低情绪强度。'
        ]
      });
      groups.push({
        t: '③ 找一个人，提出具体请求', items: [
          '说具体的、可执行的请求（"今晚你负责 21:00-24:00 哄睡，我要连续睡 3 小时"），而不是"我好累"。',
          '若低落或焦虑持续超过两周并影响日常功能，建议做一次 EPDS 筛查并就诊——这是有效处理，不是软弱。'
        ]
      });
    } else if (v === 3) {
      groups.push({
        t: '① 给平静加一点料', items: [
          '安排一件"微小但确定"的愉悦：喜欢的饮品、10 分钟阳光、一首老歌。',
          '找一件能让你投入 15 分钟、忘记时间的小事——投入感是幸福感的重要来源。'
        ]
      });
      groups.push({
        t: '② 维持，而不是加码', items: [
          '平稳期适合"低剂量持续"：每周 1-2 小时属于自己的时间，比偶尔一次大放松更有效。',
          '写下一件"今天还不错"的小事（记进今日奇迹），累积会改变你对这段时间的整体印象。'
        ]
      });
    } else {
      groups.push({
        t: '① 把好事放大', items: [
          '写下这个好心情的来源（人 / 事 / 身体状态），下次想复现时就知道该做什么。',
          '与宝宝或家人分享这份状态——积极情绪会传染，对亲密关系是正向存款。'
        ]
      });
      groups.push({
        t: '② 趁状态好，做关键的事', items: [
          '需要沟通的难题（分工、回归工作）安排在状态好的时候谈，成功率更高。',
          '给自己设一个可见的小目标（90 天读完一本书 / 上一门课），用完成度而非完美度评估自己。'
        ]
      });
    }
    const st = stageText(), ph = physioText();
    const ctx = [];
    if (st) ctx.push(st + '：此阶段的情绪波动多与睡眠碎片化、身体恢复叠加有关，先照顾自己再谈效率。');
    if (ph) ctx.push(ph + '：身体负担会直接拉低情绪基线，优先处理身体项，情绪常随之改善。');
    if (ctx.length) groups.push({ t: '③ 结合你现在的状况', items: ctx });
    groups.push({
      t: '④ 如果今天只做一件事', items: [
        v <= 2 ? '请家人接手 30 分钟，你去睡或安静待着——这是当下性价比最高的一步。'
          : v === 3 ? '写下 1 件"今天还不错"的小事，记进今日奇迹。'
            : '把这份好心情写下来，并告诉一个你在乎的人。'
      ]
    });
    const refs = KB.refList(['perma', 'selfCompassion', 'cbt', 'mindfulness', 'sdt', 'attachment', 'stress']);
    return { m, v, groups, refs };
  }

  function openMoodAdvice(ids) {
    const a = moodAdvice(ids && ids[0]);
    const b = el('div', { class: 'stack' });
    b.innerHTML = `<div class="note ok"><b>${esc(a.m.n)}</b>
      <p class="tiny muted" style="margin:6px 0 0;line-height:1.7">下面是结合你当前阶段与身体状态的建议，挑一条今天就做。</p></div>
      ${a.groups.map((g) => `<div class="card" style="margin-bottom:8px"><b style="font-size:13.5px">${esc(g.t)}</b>
        <ul style="margin:8px 0 0;padding-left:20px">${g.items.map((x) => `<li style="font-size:13.5px;line-height:1.85">${esc(x)}</li>`).join('')}</ul></div>`).join('')}
      <p class="p-refs">参考：${a.refs.map((r) => esc(r.n)).join('；')}</p>`;
    Sheet.open({ title: '给此刻的你', body: b });
  }

  /* ---------- 月度一句话总结 ---------- */
  function monthSummary(moods, miracleDays) {
    const total = moods.length;
    if (!total) {
      return {
        txt: '这个月还没有心情记录。从今天开始，哪怕只记一笔「平静」，也是照顾自己的开始。',
        enc: '开始记录本身就是一种自我关怀——你值得被自己看见。'
      };
    }
    let lo = 0, mid = 0, hi = 0; const loWords = [];
    moods.forEach((m) => {
      const v = moodValence(m);
      if (v <= 2) { lo++; const x = moodOf(m); if (x) loWords.push(x.n); }
      else if (v === 3) mid++;
      else hi++;
    });
    const rh = hi / total, rl = lo / total;
    let txt;
    if (rh >= 0.6) txt = '这个月妈妈大部分时间都很开心';
    else if (rh >= 0.35) txt = '这个月妈妈有相当多开心的时刻';
    else if (rl >= 0.5) txt = '这个月妈妈过得有些辛苦，情绪起伏比较大';
    else txt = '这个月妈妈的心情整体比较平稳';
    if (lo > 0 && rh < 0.6) {
      const w = Array.from(new Set(loWords)).slice(0, 2).join('、');
      txt += '，偶有' + (w || '低落');
    }
    if (mid > 0 && total >= 3) txt += '，另有 ' + mid + ' 天是平静的';
    if (miracleDays) txt += '，有 ' + miracleDays + ' 天记录了小奇迹';
    txt += '。';
    let enc;
    if (rl >= 0.5) enc = '辛苦了。低落不是你的问题，而是身体在提醒你需要被照顾——这周请为自己安排一件确定的小事，并且真的去做。';
    else if (rh >= 0.6) enc = '这样的状态很珍贵！把让你开心的事记下来，它们会成为困难时刻的储备能量。继续呀 ☀️';
    else if (miracleDays) enc = '那些小奇迹说明你一直在认真生活。保持记录，你会越来越清楚地看到自己的光亮。';
    else enc = '平稳也是很好的结果。试着每天找一件"今天还不错"的小事记进奇迹栏，积少成多，会改变你看这个月的眼光。';
    return { txt, enc };
  }

  /* ---------- 心情记录 ---------- */
  function moodCard(root, onChange) {
    const box = el('div', { class: 'card' });
    const today = D.today();
    const has = mood.all().some((m) => m.date === today);
    box.innerHTML = `<div class="row"><b style="font-size:15px">今天的心情</b><span class="spacer"></span>
      <span class="tiny muted">${has ? '今日已记 · 可多选' : '可多选'}</span></div>
      <div class="chips wrap" id="mv" style="margin-top:10px">
        ${MOODS.map((m) => `<button class="chip" data-m="${m.id}"><i class="ck-dot" style="background:${m.c}"></i>${esc(m.n)}</button>`).join('')}
      </div>
      <button class="btn primary block" id="mvOk" style="margin-top:10px">记录心情</button>`;
    root.appendChild(box);
    const sel = new Set();
    box.querySelectorAll('#mv .chip').forEach((b) => b.onclick = () => {
      const id = b.dataset.m;
      if (sel.has(id)) { sel.delete(id); b.classList.remove('on'); }
      else { sel.add(id); b.classList.add('on'); }
      Haptics.tap();
    });
    box.querySelector('#mvOk').onclick = () => {
      if (!sel.size) { toast('先选一个心情标签'); return; }
      const ids = [...sel];
      ids.forEach((id) => mood.add(id));
      Haptics.ok();
      toast('已记录 ' + ids.length + ' 个心情');
      sel.clear();
      box.querySelectorAll('#mv .chip').forEach((b) => b.classList.remove('on'));
      onChange && onChange();
      setTimeout(() => openMoodAdvice(ids), 220);
    };
  }

  /* ---------- 今日奇迹 ---------- */
  function miracleCard(root, onChange) {
    const box = el('div', { class: 'card' });
    const list = miracle.all().slice().reverse().slice(0, 8);
    box.innerHTML = `<div class="row"><b style="font-size:15px">✦ 今日奇迹</b><span class="spacer"></span>
      <span class="tiny muted">记下今天的小确幸</span></div>
      <textarea class="textarea" id="mrT" style="height:64px;margin-top:10px;font-size:13px" placeholder="今天发生的一件好事，哪怕很小：宝宝第一次笑出声 / 睡了一个连续的觉 / 喝到一杯热的…"></textarea>
      <button class="btn primary block" id="mrOk" style="margin-top:8px">记下这个奇迹</button>
      ${list.length ? `<div class="sec" style="margin:12px 0 6px"><h3>最近的奇迹</h3><span class="sub">${list.length} 条</span></div>
        ${list.map((x) => `<div class="mr-item"><span class="mr-d">${esc(D.fmt(x.date, 'md'))}</span><span class="mr-t">${esc(x.text)}</span><button class="it-x" data-del="${x.id}">×</button></div>`).join('')}` : ''}`;
    root.appendChild(box);
    box.querySelector('#mrOk').onclick = () => {
      const t = (box.querySelector('#mrT').value || '').trim();
      if (!t) { toast('先写下一件好事'); return; }
      miracle.add(t); Haptics.ok(); toast('已记下 ✦'); onChange && onChange();
    };
    box.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => { miracle.del(b.dataset.del); onChange && onChange(); });
  }

  /* ---------- 月度心情日历（块状图）+ 一句话总结 ---------- */
  function monthGridCard(root) {
    const mi = monthInfo();
    const moods = mood.all().filter((m) => mi.days.indexOf(m.date) >= 0);
    const byDate = {};
    moods.forEach((m) => { if (!byDate[m.date] || moodValence(m) > moodValence(byDate[m.date])) byDate[m.date] = m; });
    const mirMonth = miracle.all().filter((x) => mi.days.indexOf(x.date) >= 0);
    const mirByDate = {};
    mirMonth.forEach((x) => { mirByDate[x.date] = (mirByDate[x.date] || 0) + 1; });
    const mc = Object.keys(mirByDate).length;
    const s = monthSummary(moods, mc);

    const c = el('div', { class: 'card' });
    c.innerHTML = `<div class="row"><b style="font-size:14px">${mi.m} 月心情日历</b><span class="spacer"></span>
      <span class="tiny muted">记录 ${moods.length} 天 · 奇迹 ${mc} 天</span></div>
      <div class="ck-grid" id="mmg"></div>
      <div class="mood-legend" style="margin-top:10px">${MOODS.map((m) => `<span><i style="background:${m.c}"></i>${esc(m.n)}</span>`).join('')}</div>
      <div class="tiny muted" style="margin-top:6px">格子颜色 = 当天心情；<b>✦</b> = 当天记录了今日奇迹。点格子看当天详情。</div>`;
    const g = c.querySelector('#mmg');
    ['日', '一', '二', '三', '四', '五', '六'].forEach((w) => g.appendChild(el('div', { class: 'ck-wk' }, w)));
    const firstDow = new Date(mi.y, mi.m - 1, 1).getDay();
    for (let i = 0; i < firstDow; i++) g.appendChild(el('div', { class: 'ck-cell empty' }));
    mi.days.forEach((d) => {
      const m = byDate[d];
      const star = !!mirByDate[d];
      const cell = el('div', { class: 'ck-cell' + (m ? ' on' : '') + (d === mi.today ? ' today' : '') + (star ? ' star' : '') });
      if (m) cell.style.background = moodColor(m);
      cell.innerHTML = `<span class="ck-d">${parseInt(d.slice(-2), 10)}</span>`;
      if (m || star) {
        cell.title = D.fmt(d, 'md') + (m ? '：' + ((moodOf(m) || {}).n || '') : '') + (star ? ' ✦奇迹' : '');
        cell.onclick = () => {
          const b = el('div', { class: 'stack' });
          const dayM = mood.all().filter((x) => x.date === d);
          const dayR = mirMonth.filter((x) => x.date === d);
          b.innerHTML = `<p class="tiny muted">${esc(D.fmt(d, 'cn'))}</p>
            ${dayM.length ? `<div class="card"><b style="font-size:13.5px">心情</b><div class="tiny" style="margin-top:6px">${dayM.map((x) => esc((moodOf(x) || {}).n || '')).join('、')}</div></div>` : ''}
            ${dayR.length ? `<div class="card"><b style="font-size:13.5px">今日奇迹 ✦</b>${dayR.map((x) => `<div style="font-size:13px;line-height:1.8;margin-top:4px">${esc(x.text)}</div>`).join('')}</div>` : ''}
            ${!dayM.length && !dayR.length ? '<div class="note">这天没有记录。</div>' : ''}`;
          Sheet.open({ title: D.fmt(d, 'md'), body: b });
        };
      }
      g.appendChild(cell);
    });
    root.appendChild(c);

    const sBox = el('div', { class: 'card' });
    sBox.innerHTML = `<b style="font-size:14px">${mi.m} 月小结</b>
      <p style="font-size:14px;line-height:1.9;margin:8px 0 0">${esc(s.txt)}</p>
      <div class="note ok" style="margin-top:10px">🌱 ${esc(s.enc)}</div>`;
    root.appendChild(sBox);
  }

  /* ---------- 内部数据库：心理支持体系（不直接渲染，供建议生成参考） ---------- */
  function build(prof) {
    const a = prof ? prof.a : {};
    const support = a.support == null ? 2 : a.support;
    return {
      title: '快乐妈妈 · 心理支持框架（内部参考）',
      sections: [
        {
          title: '一、总纲：三层同心圆 × PERMA', html: `<p>三层：自我（自主性/胜任感/关系联结）、亲密（情感账户与爱的语言）、外围（角色轮动与可预期边界）。PERMA：积极情绪、投入、关系、意义、成就。</p>`
        },
        {
          title: '二、宝宝需求与个人需求', html: `<p>依恋理论：照护者的稳定状态是婴儿安全依恋的前提；关键是"大致敏感 + 及时修复"，而非时刻完美。自我关怀替代自我审判。</p>`
        },
        {
          title: '三、家庭关系维护', html: `<p>戈特曼四骑士：批评、蔑视、防御、筑墙；解药是温和开场、修复尝试、接受影响、持续存款。${support <= 1 ? '支持网络偏薄，需优先补强。' : '支持网络较好，继续维护。'}</p>`
        },
        {
          title: '四、阶段性恢复', html: `<p>0-6 周生存期（睡够为唯一 KPI）；6 周-6 月重建期（温和运动与社会连接）；6-12 月整合期（身份连续性与分工）；1 年后稳定期（可持续结构）。</p>`
        }
      ],
      refs: KB.refList(['sdt', 'perma', 'attachment', 'selfCompassion', 'cbt', 'mindfulness', 'gottman', 'chapman', 'stress'])
    };
  }

  /* ---------- 模块 ---------- */
  App.register('mother', {
    id: 'joy', rn: 'm.joy', title: '快乐妈妈', icon: 'leaf',
    desc: '心情记录 · 今日奇迹 · 月度心情日历 · 针对性建议',
    open(ctx) {
      const draw = () => {
        ctx.root.innerHTML = '';
        const wrap = el('div', { class: 'stack' });
        ctx.root.appendChild(wrap);

        const prof = profile();
        if (!prof) {
          const n = el('div', { class: 'note warn' });
          n.innerHTML = `尚未完成「个人背景设定」，部分建议为通用版本。完成设定后可获得更贴合你的分析。`;
          wrap.appendChild(n);
          const b = el('button', { class: 'btn primary block' }, '去完成背景设定');
          b.onclick = () => MotherGate.open();
          wrap.appendChild(b);
        }

        moodCard(wrap, draw);
        miracleCard(wrap, draw);
        monthGridCard(wrap);

        const last = mood.all()[mood.all().length - 1];
        if (last) {
          const lastId = last.m || (MOODS[(last.v || 3) - 1] || MOODS[7]).id;
          const b = el('button', { class: 'btn ghost block', style: 'margin-top:12px' }, '💛 再看一次「给此刻的我」的建议');
          b.onclick = () => openMoodAdvice([lastId]);
          wrap.appendChild(b);
        }

        const refs = KB.refList(['perma', 'selfCompassion', 'cbt', 'mindfulness', 'sdt', 'attachment', 'stress']);
        const r = el('div', { class: 'refs' });
        r.innerHTML = `<h4>建议参考来源</h4><ol>${refs.map((x) => `<li>${esc(x.n)}　<a href="${esc(x.u)}" target="_blank">${esc(x.u)}</a></li>`).join('')}</ol>`;
        wrap.appendChild(r);
      };
      draw();
    }
  });

  window.MotherJoy = { build, mood, miracle, MOODS, moodAdvice };
})();
