/* ============================================================
   mother-health.js · 健康妈妈（中西结合评估 + 运动匹配 + 打卡）
   西医依据：ACOG、Mayo Clinic；中医依据：九种体质、气血经络学说
   ============================================================ */
(function () {
  const K = {
    body: () => Store.get('m.body', { pre: null, height: null }),
    setBody: (v) => Store.set('m.body', v),
    recs: () => Store.get('m.health', []),
    setRecs: (v) => Store.set('m.health', v),
    tcm: () => Store.get('m.tcm', []),
    setTcm: (v) => Store.set('m.tcm', v),
    tasks: () => Store.get('m.tasks', []),
    setTasks: (v) => Store.set('m.tasks', v),
    log: () => Store.get('m.log', {}),
    setLog: (v) => Store.set('m.log', v),
    west: () => Store.get('m.west', {}),
    setWest: (v) => Store.set('m.west', v)
  };

  const TCM_LINES = [
    { k: '气虚质', s: '容易乏力、说话没力气、稍微活动就出汗、容易感冒' },
    { k: '阳虚质', s: '怕冷、手脚冰凉、喜欢热饮、吃凉的就腹泻' },
    { k: '阴虚质', s: '手心脚心发热、口干咽燥、失眠多梦、容易便秘' },
    { k: '痰湿质', s: '身体沉重、容易困倦、舌苔厚腻、体重难降' },
    { k: '湿热质', s: '面部油腻、口苦口臭、容易长痘、小便偏黄' },
    { k: '血瘀质', s: '面色晦暗、容易有瘀青、痛经、皮肤干燥' },
    { k: '气郁质', s: '情绪低落或焦虑、胸闷叹气、乳房胀痛、睡眠浅' },
    { k: '特禀质', s: '容易过敏、起疹子、打喷嚏、有哮喘或过敏史' }
  ];

  /* ---------- 体脂率估算（Deurenberg 1991，BMI 法） ---------- */
  function calcBodyFat(age, h, w, sex) {
    if (!h || !w || h < 100 || w < 30 || !age) return null;
    const bmi = w / Math.pow(h / 100, 2);
    const s = sex === 'm' ? 1 : 0; // Deurenberg: BF% = 1.20·BMI + 0.23·age − 10.8·sex − 5.4
    const bf = 1.20 * bmi + 0.23 * age - 10.8 * s - 5.4;
    return Math.round(bf * 10) / 10;
  }

  /* ---------- 表单 ---------- */
  function formCard(root, onChange) {
    const b = K.body();
    const sex0 = b.sex || 'f';
    const c = el('div', { class: 'card' });
    c.innerHTML = `
      <div class="row" style="margin-bottom:10px"><b style="font-size:15px">记录一次身体状态</b></div>
      <div class="field"><label>日期</label><input class="input" type="date" id="hDate" value="${D.today()}"></div>
      <div class="field-2">
        <div class="field"><label>体重(kg)</label><input class="input" type="number" step="0.1" id="hW" inputmode="decimal"></div>
        <div class="field"><label>年龄(岁)</label><input class="input" type="number" step="1" id="hAge" value="${b.age != null ? b.age : ''}" inputmode="numeric"></div>
      </div>
      <div class="field-2">
        <div class="field"><label>身高(cm)</label><input class="input" type="number" step="0.1" id="hH" value="${b.height != null ? b.height : ''}" inputmode="decimal"></div>
        <div class="field"><label>性别</label>
          <div class="chips" id="hSex" style="margin-top:6px">
            <button class="chip${sex0 === 'f' ? ' on' : ''}" data-s="f">女</button>
            <button class="chip${sex0 === 'm' ? ' on' : ''}" data-s="m">男</button>
          </div></div>
      </div>
      <div class="note" id="bfPrev" style="margin:2px 0 10px">填写体重 / 身高 / 年龄后，自动估算体脂率。</div>
      <div class="field-2">
        <div class="field"><label>腹直肌分离（指宽）</label><input class="input" type="number" step="0.5" id="hD" placeholder="如 2" inputmode="decimal"></div>
        <div class="field"><label>盆底肌自评(0-5)</label><input class="input" type="number" min="0" max="5" id="hP" placeholder="5=无不适"></div>
      </div>
      <div class="field-2">
        <div class="field"><label>睡眠质量(1-5)</label><input class="input" type="number" min="1" max="5" id="hS"></div>
        <div class="field"><label>精力水平(1-5)</label><input class="input" type="number" min="1" max="5" id="hE"></div>
      </div>
      <div class="field"><label>症状备注（漏尿、腰背痛、伤口、恶露、月经…）</label>
        <textarea class="textarea" id="hN" placeholder="咳嗽时轻微漏尿；久站后腰酸"></textarea></div>
      <button class="btn primary block" id="hSave">保存</button>`;
    root.appendChild(c);
    let curSex = sex0;
    c.querySelectorAll('#hSex .chip').forEach((x) => x.onclick = () => {
      c.querySelectorAll('#hSex .chip').forEach((y) => y.classList.remove('on'));
      x.classList.add('on'); curSex = x.dataset.s; previewBF();
    });
    const previewBF = () => {
      const w = parseFloat(c.querySelector('#hW').value), h = parseFloat(c.querySelector('#hH').value), age = parseFloat(c.querySelector('#hAge').value);
      const prev = c.querySelector('#bfPrev');
      const bf = calcBodyFat(age, h, w, curSex);
      if (bf == null) { prev.className = 'note'; prev.textContent = '填写体重 / 身高 / 年龄后，自动估算体脂率。'; return; }
      const tag = bf < 21 ? '偏低' : bf <= 33 ? '健康区间（ACE 女性产后约 21–33%）' : bf <= 39 ? '偏高' : '过高';
      const cls = (bf < 21 || bf > 39) ? 'warn' : 'ok';
      prev.className = 'note ' + cls;
      prev.innerHTML = `预计体脂率 ≈ <b>${bf}%</b>（${tag}）。保存时自动记录该值。`;
    };
    ['#hW', '#hH', '#hAge'].forEach((s) => c.querySelector(s).addEventListener('input', previewBF));
    previewBF();
    c.querySelector('#hSave').onclick = () => {
      const w = parseFloat(c.querySelector('#hW').value) || null;
      const h = parseFloat(c.querySelector('#hH').value) || null;
      const age = parseFloat(c.querySelector('#hAge').value) || null;
      const fat = (w && h && age) ? calcBodyFat(age, h, w, curSex) : null;
      const r = {
        id: uid(), date: c.querySelector('#hDate').value || D.today(),
        w, fat, dr: parseFloat(c.querySelector('#hD').value) || null,
        pelvic: parseFloat(c.querySelector('#hP').value) || null,
        sleep: parseFloat(c.querySelector('#hS').value) || null,
        energy: parseFloat(c.querySelector('#hE').value) || null,
        note: c.querySelector('#hN').value.trim()
      };
      if (!r.w && !r.fat && !r.dr && r.pelvic == null && !r.sleep && !r.energy && !r.note) { toast('请至少填写一项'); return; }
      const l = K.recs(); l.push(r); l.sort((a, b) => (a.date < b.date ? -1 : 1));
      K.setRecs(l);
      const bb = K.body(); K.setBody(Object.assign({}, bb, { age: age != null ? age : bb.age, height: h != null ? h : bb.height, sex: curSex }));
      Haptics.ok(); toast('已保存' + (fat != null ? ' · 体脂 ' + fat + '%' : '')); onChange && onChange();
    };
  }

  /* ---------- 中医体质自测 ---------- */
  function tcmCard(root) {
    const cur = K.tcm();
    const c = el('div', { class: 'card' });
    c.innerHTML = `<b style="font-size:14.5px">中医体质自测</b>
      <p class="tiny muted" style="margin:6px 0 10px;line-height:1.7">勾选近一个月符合的描述（可多选）。依据《中医体质分类与判定》九种体质框架简化，不能替代中医师面诊。</p>
      <div class="chips" id="tc">
        ${TCM_LINES.map((t) => `<button class="chip${cur.indexOf(t.k) >= 0 ? ' on' : ''}" data-k="${esc(t.k)}">${esc(t.s)}</button>`).join('')}
      </div>`;
    root.appendChild(c);
    c.querySelectorAll('#tc .chip').forEach((b) => b.onclick = () => {
      b.classList.toggle('on');
      const sel = [];
      c.querySelectorAll('#tc .chip.on').forEach((x) => sel.push(x.dataset.k));
      K.setTcm(sel);
    });
  }

  /* ---------- 评估 ---------- */
  function assess() {
    const recs = K.recs(), body = K.body(), tcm = K.tcm();
    const last = recs[recs.length - 1];
    const out = { items: [], tabs: [], advice: [], warn: [] };
    if (!last) return null;

    // BMI
    if (last.w && body.height) {
      const b = Std.adultBMI(body.height, last.w);
      out.items.push({ k: 'BMI', v: b.bmi, t: b.tag, d: b.note, s: '《中国成人超重和肥胖症预防控制指南》' });
    }
    // 体重滞留
    if (last.w && body.pre) {
      const d = Math.round((last.w - body.pre) * 10) / 10;
      out.items.push({
        k: '产后体重滞留', v: (d >= 0 ? '+' : '') + d + ' kg', t: d > 5 ? '偏高' : d > 2 ? '轻度' : '良好',
        d: d > 5 ? 'ACOG 建议以每周 0.5 kg 的温和速度通过饮食与运动调整，避免极端节食（影响乳汁与恢复）。'
          : '处于常见范围，保持均衡膳食与规律运动即可。', s: 'ACOG 产后保健'
      });
    }
    // 腹直肌分离
    if (last.dr != null) {
      const t = last.dr < 2 ? '正常' : last.dr < 3 ? '轻度' : last.dr < 4 ? '中度' : '重度';
      out.items.push({
        k: '腹直肌分离', v: last.dr + ' 指', t,
        d: last.dr < 2 ? '多数产后 6-12 个月自然恢复，可进行腹横肌训练。'
          : '建议避免卷腹、仰卧起坐、平板支撑与双足同时抬高等增加腹压的动作；以腹横肌呼吸、桥式、猫牛式、站立收腹为主。中重度或伴随腰背痛、腹部膨隆时建议咨询康复科。',
        s: 'ACOG / 产后康复共识'
      });
      if (last.dr >= 3) out.warn.push('腹直肌分离达 ' + last.dr + ' 指，建议到产后康复门诊评估');
    }
    // 盆底
    if (last.pelvic != null) {
      const t = last.pelvic >= 4 ? '良好' : last.pelvic >= 3 ? '轻度不适' : '需关注';
      out.items.push({
        k: '盆底功能', v: last.pelvic + '/5', t,
        d: last.pelvic >= 4 ? '继续保持凯格尔训练（每日 3 组 × 10 次，收缩 5 秒放松 5 秒）。'
          : '建议每日凯格尔训练，避免提重物与长时间憋尿；若漏尿持续 3 个月无改善，建议到妇科/康复科做盆底评估。',
        s: 'ACOG / Mayo Clinic'
      });
      if (last.pelvic <= 2) out.warn.push('盆底不适评分较低，建议优先安排盆底康复');
    }
    // 睡眠与精力
    [['sleep', '睡眠质量'], ['energy', '精力水平']].forEach(([key, label]) => {
      if (last[key] == null) return;
      out.items.push({
        k: label, v: last[key] + '/5', t: last[key] >= 4 ? '良好' : last[key] >= 3 ? '一般' : '偏低',
        d: last[key] >= 4 ? '保持当前作息节奏。'
          : '睡眠不足会放大情绪波动并延缓身体恢复。建议与家人协商夜间轮班，争取连续 4-5 小时睡眠；白天与宝宝同步补眠。',
        s: 'Mayo Clinic 产后恢复'
      });
    });
    // 中医体质
    out.tcm = tcm.length ? tcm : ['平和质'];
    return out;
  }

  function exercisePlan(a) {
    const list = [];
    const last = K.recs()[K.recs().length - 1] || {};
    const dr = last.dr || 0;
    const tcm = a.tcm || [];
    const is = (k) => tcm.indexOf(k) >= 0;

    // 通用核心（避开禁忌）
    list.push({ type: '瑜伽', n: '腹式呼吸 + 腹横肌协同', g: '核心与盆底重建的基础动作', c: '仰卧屈膝，吸气腹部 360° 扩张，呼气轻收盆底与下腹，10 分钟/日', v: KB.VIDEO.yoga });
    list.push({ type: '瑜伽', n: KB.YOGA[1].n, g: KB.YOGA[1].g, c: KB.YOGA[1].c, v: KB.VIDEO.yoga });
    list.push({ type: '瑜伽', n: KB.YOGA[0].n, g: KB.YOGA[0].g, c: KB.YOGA[0].c, v: KB.VIDEO.yoga });
    if (dr < 3) list.push({ type: '瑜伽', n: KB.YOGA[2].n + ' / ' + KB.YOGA[3].n, g: '舒缓下背与盆腔', c: KB.YOGA[2].c + '；' + KB.YOGA[3].c, v: KB.VIDEO.yoga });

    // 八段锦按体质匹配
    let forms = ['第一式 两手托天理三焦', '第三式 调理脾胃须单举', '第八式 背后七颠百病消'];
    if (is('气虚质') || is('阳虚质')) forms = ['第一式 两手托天理三焦', '第三式 调理脾胃须单举', '第六式 两手攀足固肾腰', '第八式 背后七颠百病消'];
    else if (is('阴虚质')) forms = ['第六式 两手攀足固肾腰', '第五式 摇头摆尾去心火', '第八式 背后七颠百病消'];
    else if (is('痰湿质') || is('湿热质')) forms = ['第三式 调理脾胃须单举', '第二式 左右开弓似射雕', '第七式 攒拳怒目增气力'];
    else if (is('气郁质')) forms = ['第二式 左右开弓似射雕', '第四式 五劳七伤往后瞧', '第五式 摇头摆尾去心火'];
    else if (is('血瘀质')) forms = ['第七式 攒拳怒目增气力', '第一式 两手托天理三焦'];
    forms.forEach((f) => {
      const o = KB.BADUANJIN.find((x) => x.n.indexOf(f.slice(0, 5)) >= 0);
      if (o) list.push({ type: '八段锦', n: o.n, g: o.g, c: o.c, v: KB.VIDEO.baduanjin_v });
    });

    // 有氧
    const energy = last.energy || 3;
    list.push({
      type: '有氧', n: energy >= 4 ? '快走 / 慢跑 30 分钟' : '温和快走 15-20 分钟',
      g: '改善心肺与情绪', c: energy >= 4 ? '每周 4-5 次，心率控制在（220-年龄）×60%-70%' : '每周 3-5 次，以"能说话不能唱歌"的强度为准',
      v: KB.VIDEO.yoga_en
    });
    return list;
  }

  /* ---------- 打卡 ---------- */
  function checkinCard(root) {
    const box = el('div');
    const draw = () => {
      const tasks = K.tasks(), log = K.log();
      const today = D.today();
      box.innerHTML = `<div class="sec"><h3>打卡</h3><span class="sub">坚持度报告</span></div>`;
      if (!tasks.length) {
        box.innerHTML += `<div class="empty"><p>还没有打卡项目<br>点击下方按钮添加，例如"凯格尔训练""八段锦 15 分钟"</p></div>`;
      } else {
        const list = el('div', { class: 'list' });
        tasks.forEach((t) => {
          const done = (log[t.id] || []).indexOf(today) >= 0;
          const total = (log[t.id] || []).length;
          // 近 30 天应完成次数
          const need = t.freq === 'daily' ? 30 : Math.round(30 / 7);
          const rate = Math.min(100, Math.round(total / Math.max(1, need) * 100));
          const it = el('div', { class: 'item' });
          it.innerHTML = `<div class="it-main">
              <div class="it-t">${esc(t.name)} <span class="tiny muted">· ${t.freq === 'daily' ? '每日' : '每周'}</span></div>
              <div class="it-s">累计 ${total} 次 · 近 30 天完成度 ${rate}%</div>
              <div class="bar" style="margin-top:6px"><i style="width:${rate}%"></i></div>
            </div>
            <button class="btn sm ${done ? '' : 'primary'}" data-ck="${t.id}">${done ? '今日已打' : '打卡'}</button>
            <button class="it-x" data-del="${t.id}">×</button>`;
          it.querySelector('[data-ck]').onclick = () => {
            const l = K.log(); const arr = (l[t.id] || []).slice();
            const i = arr.indexOf(today);
            if (i >= 0) arr.splice(i, 1); else { arr.push(today); Haptics.ok(); toast('打卡成功'); }
            l[t.id] = arr; K.setLog(l); draw();
          };
          it.querySelector('[data-del]').onclick = async () => {
            if (await Modal.confirm('删除打卡项目「' + t.name + '」？', '确认', '删除')) {
              K.setTasks(tasks.filter((x) => x.id !== t.id)); draw();
            }
          };
          list.appendChild(it);
        });
        box.appendChild(list);
      }
      const add = el('button', { class: 'btn ghost block', style: 'margin-top:12px' }, '+ 添加打卡项目');
      add.onclick = async () => {
        const name = await Modal.prompt('打卡项目名称', '', '如：凯格尔训练 10 分钟');
        if (!name) return;
        const freq = await new Promise((res) => {
          const b = el('div', { class: 'stack' });
          b.innerHTML = `<div class="chips" id="fr"><button class="chip on" data-f="daily">每日</button><button class="chip" data-f="weekly">每周</button></div>
            <button class="btn primary block" id="ok">确定</button>`;
          const s = Sheet.open({ title: '打卡频率', body: b });
          let f = 'daily';
          b.querySelectorAll('#fr .chip').forEach((x) => x.onclick = () => { b.querySelectorAll('#fr .chip').forEach((y) => y.classList.remove('on')); x.classList.add('on'); f = x.dataset.f; });
          b.querySelector('#ok').onclick = () => { s.close(); res(f); };
        });
        const t = K.tasks(); t.push({ id: uid(), name, freq }); K.setTasks(t); draw();
      };
      box.appendChild(add);
    };
    draw();
    root.appendChild(box);
  }

  /* ---------- 模块主页 ---------- */
  function home(ctx) {
    const wrap = el('div', { class: 'stack' });
    ctx.root.appendChild(wrap);
    const redraw = () => { ctx.root.innerHTML = ''; home(ctx); };

    // 基础信息
    const b = K.body();
    const info = el('div', { class: 'card' });
    info.innerHTML = `<div class="row"><div style="flex:1">
        <b style="font-size:15px">基础身体信息</b>
        <div class="tiny muted" style="margin-top:4px">孕前体重 ${b.pre ? b.pre + ' kg' : '未填'} · 身高 ${b.height ? b.height + ' cm' : '未填'}</div>
      </div><button class="btn sm ghost" id="eb">${b.pre || b.height ? '修改' : '填写'}</button></div>`;
    wrap.appendChild(info);
    info.querySelector('#eb').onclick = () => {
      const body = el('div', { class: 'stack' });
      body.innerHTML = `<div class="field"><label>身高(cm)</label><input class="input" type="number" id="bh" value="${b.height || ''}"></div>
        <div class="field"><label>孕前体重(kg)</label><input class="input" type="number" step="0.1" id="bp" value="${b.pre || ''}"></div>
        <button class="btn primary block" id="ok">保存</button>`;
      const s = Sheet.open({ title: '基础身体信息', body });
      body.querySelector('#ok').onclick = () => {
        K.setBody({ height: parseFloat(body.querySelector('#bh').value) || null, pre: parseFloat(body.querySelector('#bp').value) || null });
        s.close(); redraw();
      };
    };

    const seg = el('div', { class: 'seg' });
    seg.innerHTML = `<button class="on" data-v="rec">记录</button><button data-v="ass">评估与方案</button><button data-v="ck">打卡</button>`;
    wrap.appendChild(seg);
    const pan = el('div', { style: 'margin-top:12px' });
    wrap.appendChild(pan);

    const show = (v) => {
      seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.v === v));
      pan.innerHTML = '';
      if (v === 'rec') { formCard(pan, redraw); tcmCard(pan); historyList(pan, redraw); }
      if (v === 'ass') assessView(pan);
      if (v === 'ck') checkinCard(pan);
    };
    seg.querySelectorAll('button').forEach((x) => x.onclick = () => { Haptics.tap(); show(x.dataset.v); });
    show('rec');
  }

  function historyList(root, onChange) {
    const list = K.recs().slice().reverse();
    if (!list.length) return;
    const box = el('div');
    box.innerHTML = `<div class="sec"><h3>历史记录</h3></div><div class="list"></div>`;
    const ul = box.querySelector('.list');
    list.forEach((r) => {
      const tags = [];
      if (r.w) tags.push(r.w + 'kg');
      if (r.fat) tags.push('体脂 ' + r.fat + '%');
      if (r.dr != null) tags.push('腹直肌 ' + r.dr + '指');
      if (r.pelvic != null) tags.push('盆底 ' + r.pelvic + '/5');
      if (r.sleep) tags.push('睡 ' + r.sleep + '/5');
      const it = el('div', { class: 'item' });
      it.innerHTML = `<div class="it-main"><div class="it-t">${esc(D.fmt(r.date, 'cn'))}</div>
        <div class="it-s ellip">${esc(tags.join(' · ') || r.note || '—')}</div></div>
        <button class="it-x">×</button>`;
      it.querySelector('.it-x').onclick = async () => {
        if (await Modal.confirm('删除这条记录？', '确认', '删除')) { K.setRecs(K.recs().filter((x) => x.id !== r.id)); onChange && onChange(); }
      };
      ul.appendChild(it);
    });
    root.appendChild(box);
  }

  /* ---------- 体重 / 体脂变化趋势 ---------- */
  function trendCard(root) {
    const recs = K.recs().filter((r) => (r.w || r.fat));
    if (recs.length < 2) return;
    const box = el('div');
    box.innerHTML = `<div class="sec"><h3>体重 / 体脂变化趋势</h3><span class="sub">近 ${recs.length} 次记录</span></div>`;
    if (recs.some((r) => r.w)) {
      const card = el('div', { class: 'card' });
      card.innerHTML = `<b style="font-size:13.5px">体重(kg)</b><div class="chart-box" id="tw" style="margin-top:8px"></div>`;
      box.appendChild(card);
    }
    if (recs.some((r) => r.fat)) {
      const card = el('div', { class: 'card' });
      card.innerHTML = `<b style="font-size:13.5px">体脂率(%)</b><div class="chart-box" id="tf" style="margin-top:8px"></div>`;
      box.appendChild(card);
    }
    root.appendChild(box);
    const labels = recs.map((r) => D.fmt(r.date, 'md'));
    if (recs.some((r) => r.w)) Charts.line(box.querySelector('#tw'), { labels, series: [{ data: recs.map((r) => r.w) }], h: 170 });
    if (recs.some((r) => r.fat)) Charts.line(box.querySelector('#tf'), { labels, series: [{ data: recs.map((r) => r.fat), color: '#E0913B' }], h: 170 });
  }

  /* ---------- 西医体质自测（代谢—自主神经—恢复力） ---------- */
  const WEST_Q = [
    { id: 'energy', q: '日常精力与运动耐受？', opts: [{ v: 0, t: '容易累、动一动就喘' }, { v: 1, t: '一般，能应付日常' }, { v: 2, t: '精力充沛、恢复快' }] },
    { id: 'recover', q: '轻微活动后的恢复（出汗/心率/喘息）？', opts: [{ v: 0, t: '很久才平复' }, { v: 1, t: '中等' }, { v: 2, t: '很快平复' }] },
    { id: 'stress', q: '情绪压力下身体反应（心慌/胃不适/头痛）？', opts: [{ v: 0, t: '明显且频繁' }, { v: 1, t: '偶尔' }, { v: 2, t: '很少' }] },
    { id: 'bodyfat', q: '腰腹围度 / 体重变化（尤其产后）？', opts: [{ v: 0, t: '易堆积难减' }, { v: 1, t: '有波动但不大' }, { v: 2, t: '稳定' }] },
    { id: 'sleep', q: '睡眠对精力的恢复作用？', opts: [{ v: 0, t: '睡了也累' }, { v: 1, t: '部分恢复' }, { v: 2, t: '睡好就满血' }] }
  ];
  function westAnalyze(a) {
    const s = (a.energy || 0) + (a.recover || 0) + (a.stress || 0) + (a.bodyfat || 0) + (a.sleep || 0);
    let type, d;
    if (s <= 3) { type = '恢复力偏弱 · 偏耗竭型'; d = '综合得分偏低，提示自主神经调节与恢复力不足，常见于长期睡眠不足、持续高压的产后阶段。优先补睡眠与减压，运动时降低强度、增加恢复日。'; }
    else if (s <= 6) { type = '基本平衡型'; d = '大多数指标处于中间水平，维持规律作息与每周 3-5 次中等强度运动即可，注意捕捉疲劳信号。'; }
    else { type = '自主神经与代谢偏活跃型'; d = '恢复力强，但交感神经偏亢者易在压力下耗竭，建议保留放松 / 正念训练作为缓冲。'; }
    return { s, type, d, raw: s };
  }
  function westCard(root) {
    const c = el('div', { class: 'card' });
    c.innerHTML = `<b style="font-size:14.5px">西医体质自测</b>
      <p class="tiny muted" style="margin:6px 0 10px;line-height:1.7">从「精力 / 恢复 / 压力反应 / 体成分 / 睡眠」五维评估生理基线（代谢—自主神经—恢复力），属自筛参考，不作诊断。</p>
      <div id="wlist"></div>
      <button class="btn ghost block" id="wOk" style="margin-top:10px">${Object.keys(K.west()).length ? '已测 · 重测' : '开始自测'}</button>`;
    root.appendChild(c);
    const drawList = () => {
      const w = K.west();
      const list = c.querySelector('#wlist');
      list.innerHTML = WEST_Q.map((q) => `
        <div class="field" style="margin-bottom:8px"><label style="font-size:13px">${esc(q.q)}</label>
          <div class="chips" data-id="${q.id}">
            ${q.opts.map((o, j) => `<button class="chip mini${w[q.id] === j ? ' on' : ''}" data-j="${j}">${esc(o.t)}</button>`).join('')}
          </div></div>`).join('');
      list.querySelectorAll('.chips').forEach((ch) => ch.querySelectorAll('.chip').forEach((b) => b.onclick = () => {
        ch.querySelectorAll('.chip').forEach((x) => x.classList.remove('on')); b.classList.add('on');
        const ww = K.west(); ww[ch.dataset.id] = parseInt(b.dataset.j, 10); K.setWest(ww);
      }));
    };
    drawList();
    c.querySelector('#wOk').onclick = () => {
      const w = K.west();
      if (!WEST_Q.every((q) => w[q.id] != null)) { toast('请先完成全部 5 项'); drawList(); return; }
      const r = westAnalyze(w);
      const box = el('div', { class: 'stack' });
      box.innerHTML = `<div class="note ok"><b>西医体质倾向：${esc(r.type)}</b><p class="tiny muted" style="margin:6px 0 0;line-height:1.7">${esc(r.d)}</p></div>
        <p class="tiny muted" style="line-height:1.7">参考依据：自主神经平衡与恢复力（心率变异性 HRV、交感神经张力）、代谢健康指标（腰围、BMI、空腹血糖）的公共卫生框架；阈值以临床检查为准。</p>`;
      Sheet.open({ title: '西医体质自测结果', body: box });
    };
  }

  /* ---------- 中西医结合综合建议 ---------- */
  function combinedAdvice(a, west, prof) {
    const tcm = a.tcm || [];
    const items = a.items || [];
    const get = (k) => items.find((x) => x.k === k);
    const bmi = get('BMI'), dr = get('腹直肌分离'), pel = get('盆底功能');
    const work = prof ? (prof.a.work == null ? 0 : prof.a.work) : 0;
    const last = K.recs()[K.recs().length - 1] || {};
    const diet = [], life = [], workT = [], ex = [];
    diet.push('总原则：优质蛋白（鱼禽蛋豆制品）+ 足量蔬果 + 全谷杂豆，控糖控油；哺乳期保证汤水与钙。');
    if (tcm.indexOf('痰湿质') >= 0) diet.push('痰湿质：少甜腻厚味，多用薏米、赤小豆、冬瓜、山药等健脾祛湿。');
    if (tcm.indexOf('阳虚质') >= 0) diet.push('阳虚质：温阳食材（姜、桂圆、羊肉适量），避生冷，餐后喝温水。');
    if (tcm.indexOf('阴虚质') >= 0) diet.push('阴虚质：滋阴润燥（银耳、百合、梨、桑葚），忌辛辣燥热。');
    if (tcm.indexOf('气虚质') >= 0) diet.push('气虚质：黄芪山药大枣小米粥，循序渐进补气。');
    if (bmi && /偏高|超/.test(bmi.t || '')) diet.push('BMI 偏高：减少精制碳水与添加糖，提高膳食纤维与优质蛋白比例。');
    life.push('睡眠优先：争取连续 4-5 小时睡眠，与家人协商夜间轮班；白天与宝宝同步补眠。');
    if (last.sleep != null && last.sleep <= 2) life.push('你的睡眠质量偏低，先把"睡够"设为唯一 KPI，其他事务降级。');
    life.push('4-7-8 呼吸（吸 4、屏 7、呼 8）用于情绪过载时生理调节；每日 10 分钟正念可显著降低知觉压力。');
    const wTxt = ['暂时全职带娃', '休假中、计划回归', '已恢复工作'][work];
    workT.push('你当前：' + wTxt + '。采用"角色轮动"而非每日平衡：以周为单位分配主责。');
    if (work === 2) workT.push('回归职场：与雇主明确核心在线时间，形成可预期边界；回家后 15 分钟全身心陪伴优于 2 小时心不在焉。');
    if (work === 0) workT.push('全职带娃：保留一项与育儿无关的角色活动（每周 1-2 小时），是心理免疫系统备份；保留回归的选项权。');
    workT.push('每天留 1 件"属于自己"的小事，并以清单让隐形劳动被看见、便于分配。');
    ex.push('盆底优先：凯格尔每日 3 组 ×10 次，配合腹式呼吸重建腹横肌。');
    if (dr && dr.v != null && parseInt(dr.v) >= 2) ex.push('腹直肌分离 ' + dr.v + ' 指：避免卷腹 / 平板 / 双足抬腿，以桥式、猫牛式、站立收腹为主。');
    if (pel && pel.v != null && parseInt(pel.v) <= 2) ex.push('盆底自评偏低：避免提重物与久憋尿，持续凯格尔，必要时到康复科评估。');
    if (west && west.raw <= 3) ex.push('西医评估恢复力偏弱：降低运动强度、增加恢复日，先从散步 + 拉伸开始，勿急于高强度。');
    ex.push('有氧：精力 ≥4 时快走 / 慢跑 30 分钟（每周 4-5 次），否则温和快走 15-20 分钟（每周 3-5 次）。八段锦 / 瑜伽按体质匹配（见上）。');
    return { diet, life, workT, ex };
  }

  function assessView(root) {
    const a = assess();
    if (!a) { root.innerHTML = `<div class="empty"><p>请先记录一次身体状态</p></div>`; return; }
    const last = K.recs()[K.recs().length - 1];
    const plan = exercisePlan(a);
    const tcmAdv = a.tcm.map((k) => KB.TCM.find((t) => t.k === k)).filter(Boolean);

    // 西医体质结果
    const w = K.west();
    const wDone = WEST_Q.every((q) => w[q.id] != null);
    let westHtml = '';
    if (wDone) {
      const wr = westAnalyze(w);
      westHtml = `<div class="sec"><h3>西医体质倾向</h3><span class="sub">代谢—自主神经—恢复力</span></div>
        <div class="card" style="margin-bottom:10px">
          <b style="font-size:14px">${esc(wr.type)}</b>
          <div class="tiny muted" style="margin:6px 0 0;line-height:1.8">${esc(wr.d)}</div>
          <div class="tiny muted" style="margin-top:6px">自筛参考，不作诊断；以临床检查（BMI、腰围、空腹血糖、HRV 等）为准。</div>
        </div>`;
    } else {
      westHtml = `<div class="sec"><h3>西医体质自测</h3><span class="sub">尚未完成</span></div>
        <div class="card" style="margin-bottom:10px"><p class="tiny muted" style="line-height:1.7">在「记录」页完成西医体质自测后，这里会给出与中医体质对应的综合建议。</p>
        <button class="btn ghost block" id="goWest">去「记录」页自测</button></div>`;
    }
    // 中西医结合综合建议
    const profData = (window.MotherProfile && MotherProfile.get) ? MotherProfile.analyze((MotherProfile.get() || {}).a || {}) : null;
    const adv = combinedAdvice(a, wDone ? westAnalyze(w) : null, profData);
    const advHtml = `<div class="sec"><h3>中西医结合综合建议</h3><span class="sub">饮食 · 生活 · 工作 · 运动</span></div>
      <div class="card" style="margin-bottom:10px"><b style="font-size:14px">🍱 饮食搭配</b><ul style="margin:8px 0 0;padding-left:20px">${adv.diet.map((x) => `<li style="font-size:13.5px;line-height:1.85">${esc(x)}</li>`).join('')}</ul></div>
      <div class="card" style="margin-bottom:10px"><b style="font-size:14px">🌿 生活节奏</b><ul style="margin:8px 0 0;padding-left:20px">${adv.life.map((x) => `<li style="font-size:13.5px;line-height:1.85">${esc(x)}</li>`).join('')}</ul></div>
      <div class="card" style="margin-bottom:10px"><b style="font-size:14px">💼 工作时间</b><ul style="margin:8px 0 0;padding-left:20px">${adv.workT.map((x) => `<li style="font-size:13.5px;line-height:1.85">${esc(x)}</li>`).join('')}</ul></div>
      <div class="card" style="margin-bottom:10px"><b style="font-size:14px">🏃 运动建议</b><ul style="margin:8px 0 0;padding-left:20px">${adv.ex.map((x) => `<li style="font-size:13.5px;line-height:1.85">${esc(x)}</li>`).join('')}</ul></div>`;

    const box = el('div', { class: 'stack' });
    box.innerHTML = `
      ${a.warn.length ? `<div class="note warn">⚠ ${esc(a.warn.join('；'))}</div>` : ''}
      <div class="sec"><h3>身体综合状态评估</h3><span class="sub">${esc(D.fmt(last.date, 'cn'))}</span></div>
      ${a.items.map((i) => `<div class="card" style="margin-bottom:10px">
        <div class="row"><b style="font-size:14px">${esc(i.k)}</b><span class="spacer"></span>
          <span class="badge ${i.t === '良好' || i.t === '正常' ? 'ok' : i.t === '偏高' || i.t === '轻度' || i.t === '一般' ? 'warn' : 'danger'}">${esc(i.t)}</span></div>
        <div style="font-size:20px;font-weight:700;margin:6px 0">${esc(i.v)}</div>
        <div class="tiny muted" style="line-height:1.8">${esc(i.d)}<br><span style="opacity:.8">依据：${esc(i.s)}</span></div>
      </div>`).join('')}

      <div class="sec"><h3>中医体质辨识</h3><span class="sub">九种体质框架</span></div>
      ${tcmAdv.map((t) => `<div class="card" style="margin-bottom:10px">
        <b style="font-size:14px">${esc(t.k)}</b>
        <div class="tiny muted" style="margin:6px 0 8px;line-height:1.8">表现：${esc(t.t)}</div>
        <div style="font-size:13.5px;line-height:1.85;color:var(--fg-2)">${esc(t.adv)}</div>
      </div>`).join('')}
      <p class="tiny muted" style="line-height:1.7">中医体质判定为自测简化版，用于生活方式调养参考；如有明确不适请就诊中医科，由医师四诊合参后辨证施治。</p>

      <div class="sec"><h3>为你匹配的恢复运动</h3><span class="sub">西方瑜伽 + 八段锦</span></div>
      ${plan.map((p) => `<div class="card" style="margin-bottom:10px">
        <div class="row"><span class="badge">${esc(p.type)}</span><b style="font-size:14px;margin-left:8px">${esc(p.n)}</b></div>
        <div class="tiny muted" style="margin:6px 0">${esc(p.g)}</div>
        <div style="font-size:13.5px;line-height:1.85;color:var(--fg-2)">做法：${esc(p.c)}</div>
        <a href="${esc(p.v)}" target="_blank" rel="noopener" class="tiny" style="display:inline-block;margin-top:8px;color:var(--accent)">参考视频（官方/公开教学）→</a>
      </div>`).join('')}

      <div class="refs"><h4>参考来源</h4><ol>
        ${KB.refList(['acog_postpartum', 'acog_exercise', 'mayo', 'tcm_constitution', 'tcm_qixue', 'baduanjin', 'yoga'])
        .map((r) => `<li>${esc(r.n)}　<a href="${esc(r.u)}" target="_blank">${esc(r.u)}</a></li>`).join('')}
      </ol></div>
      <button class="btn primary block" id="pdf">导出评估报告 PDF</button>`;
    root.appendChild(box);
    box.querySelector('#pdf').onclick = () => {
      Exp.pdf(Exp.reportHtml({
        title: '产后身体综合评估报告',
        subtitle: D.fmt(new Date(), 'cn'),
        meta: [`记录日期：${D.fmt(last.date, 'cn')}`, `体质：${a.tcm.join('、')}`],
        sections: [
          {
            title: '一、身体状态评估', html: `<table><tr><th>指标</th><th>结果</th><th>评价</th><th>建议</th></tr>
            ${a.items.map((i) => `<tr><td>${esc(i.k)}</td><td>${esc(i.v)}</td><td>${esc(i.t)}</td><td>${esc(i.d)}</td></tr>`).join('')}</table>`
          },
          {
            title: '二、中医体质辨识', html: tcmAdv.map((t) => `<h3>${esc(t.k)}</h3><p>表现：${esc(t.t)}</p><p>${esc(t.adv)}</p>`).join('')
          },
          {
            title: '三、个体化运动方案', html: plan.map((p) => `<h3>[${esc(p.type)}] ${esc(p.n)}</h3><p>${esc(p.g)}。做法：${esc(p.c)}。参考：${esc(p.v)}</p>`).join('')
          }
        ],
        refs: KB.refList(['acog_postpartum', 'acog_exercise', 'mayo', 'tcm_constitution', 'baduanjin'])
      }), { title: '产后身体综合评估报告' });
    };
    const gw = box.querySelector('#goWest'); if (gw) gw.onclick = () => { if (switchToRec) switchToRec('rec'); };
  }

  App.register('mother', {
    id: 'health', rn: 'm.health', title: '健康妈妈', icon: 'heart',
    desc: '产后身体数据 · 中西结合评估 · 瑜伽与八段锦方案 · 打卡坚持度',
    open: home
  });

  window.MotherHealth = { assess, exercisePlan, K };
})();
