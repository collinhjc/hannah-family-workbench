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
    setWest: (v) => Store.set('m.west', v),
    tcmSym: () => Store.get('m.tcmSym', []),
    setTcmSym: (v) => Store.set('m.tcmSym', v),
    westSym: () => Store.get('m.westSym', []),
    setWestSym: (v) => Store.set('m.westSym', v)
  };

  let switchToRec = null; // 由 home() 赋值，供「去自测」按钮跨 tab 跳转

  /* ---------- 中医体质：按体质分组，每条症状独立勾选 ----------
     原先「一个体质一行、多个症状挤在一起」会导致：同一行里有的符合、有的不符合，
     却只能整体点选，影响判断精度。现拆为逐条独立勾选。 */
  const TCM_GROUPS = [
    {
      k: '平和质', d: '阴阳气血调和，是健康的参照基线', items: [
        { id: 'p1', t: '精力充沛、不易疲劳' },
        { id: 'p2', t: '睡眠良好、入睡快且少醒' },
        { id: 'p3', t: '对环境变化的适应力强' },
        { id: 'p4', t: '性格随和开朗、情绪稳定' },
        { id: 'p5', t: '能耐受寒热、很少生病' },
        { id: 'p6', t: '面色红润、体态匀称' }
      ]
    },
    {
      k: '气虚质', d: '元气不足，以疲乏、气短、自汗为主要特征', items: [
        { id: 'q1', t: '容易疲乏、浑身没力气' },
        { id: 'q2', t: '说话声音低弱、懒得说话' },
        { id: 'q3', t: '稍微活动就出汗（自汗）' },
        { id: 'q4', t: '容易感冒，且恢复较慢' },
        { id: 'q5', t: '食欲不振、饭后容易腹胀' },
        { id: 'q6', t: '面色偏白或萎黄、唇色淡' },
        { id: 'q7', t: '头晕，蹲下站起时眼前发黑' }
      ]
    },
    {
      k: '阳虚质', d: '阳气不足，以畏寒怕冷、手足不温为主要特征', items: [
        { id: 'y1', t: '怕冷、手脚冰凉' },
        { id: 'y2', t: '喜欢热饮热食，吃凉的不舒服' },
        { id: 'y3', t: '吃生冷后容易腹泻' },
        { id: 'y4', t: '精神不振、总想睡觉' },
        { id: 'y5', t: '腰膝酸冷、夜尿偏多' },
        { id: 'y6', t: '容易出冷汗' },
        { id: 'y7', t: '胃脘、背部或腰膝有冷感' }
      ]
    },
    {
      k: '阴虚质', d: '阴液亏少，以口燥咽干、手足心热为主要特征', items: [
        { id: 'i1', t: '手心脚心发热（五心烦热）' },
        { id: 'i2', t: '口干咽燥、想喝凉的' },
        { id: 'i3', t: '午后或夜间潮热、盗汗' },
        { id: 'i4', t: '失眠多梦、容易醒' },
        { id: 'i5', t: '大便干结、容易便秘' },
        { id: 'i6', t: '皮肤干燥、眼睛干涩' },
        { id: 'i7', t: '口腔溃疡、咽痛反复发作' }
      ]
    },
    {
      k: '痰湿质', d: '痰湿凝聚，以形体肥胖、腹部肥满、口黏苔腻为主', items: [
        { id: 't1', t: '身体沉重、感觉不轻松' },
        { id: 't2', t: '容易困倦、嗜睡' },
        { id: 't3', t: '腹部松软肥满、体重难降' },
        { id: 't4', t: '舌苔厚腻、口黏或口甜' },
        { id: 't5', t: '胸闷、痰多' },
        { id: 't6', t: '大便黏滞不爽、小便浑浊' },
        { id: 't7', t: '眼睑或下肢轻度浮肿' }
      ]
    },
    {
      k: '湿热质', d: '湿热内蕴，以面垢油光、口苦苔黄腻为主', items: [
        { id: 'w1', t: '面部/鼻部油腻、易生痤疮' },
        { id: 'w2', t: '口苦口臭、口干却不想多饮' },
        { id: 'w3', t: '身体困重，午后或潮湿时加重' },
        { id: 'w4', t: '大便黏滞或燥结、小便短黄' },
        { id: 'w5', t: '带下增多色黄 / 阴部潮湿' },
        { id: 'w6', t: '容易心烦急躁' },
        { id: 'w7', t: '皮肤易瘙痒、反复长湿疹' }
      ]
    },
    {
      k: '血瘀质', d: '血行不畅，以肤色晦暗、舌质偏暗为主', items: [
        { id: 'b1', t: '面色晦暗、易有色斑沉着' },
        { id: 'b2', t: '皮肤偏干燥、容易出现瘀青' },
        { id: 'b3', t: '口唇颜色偏暗' },
        { id: 'b4', t: '身体某处刺痛，位置固定不移' },
        { id: 'b5', t: '痛经，或经色紫暗有血块' },
        { id: 'b6', t: '健忘、容易烦躁' }
      ]
    },
    {
      k: '气郁质', d: '气机郁滞，以神情抑郁、胸胁胀满为主', items: [
        { id: 'g1', t: '情绪低落、闷闷不乐' },
        { id: 'g2', t: '精神紧张、焦虑不安' },
        { id: 'g3', t: '常常无缘无故叹气' },
        { id: 'g4', t: '胸胁或乳房胀痛' },
        { id: 'g5', t: '咽喉有异物感，咯之不出' },
        { id: 'g6', t: '睡眠浅、容易惊醒' },
        { id: 'g7', t: '食欲明显受情绪影响' }
      ]
    },
    {
      k: '特禀质', d: '先天禀赋异常，以过敏反应为主要特征', items: [
        { id: 's1', t: '容易对药物 / 食物 / 花粉过敏' },
        { id: 's2', t: '皮肤容易起荨麻疹、抓痕明显' },
        { id: 's3', t: '频繁打喷嚏、鼻塞鼻痒' },
        { id: 's4', t: '有哮喘或明确过敏史' },
        { id: 's5', t: '家族中有过敏性疾病' }
      ]
    }
  ];

  /* 统计：按勾选症状归属累加各体质命中数 */
  function tcmScores() {
    const sym = K.tcmSym();
    const s = {};
    TCM_GROUPS.forEach((g) => {
      const hit = g.items.filter((i) => sym.indexOf(i.id) >= 0).length;
      if (hit > 0) s[g.k] = hit;
    });
    return s;
  }

  /* 判定：主导体质 + 兼夹体质（命中数接近且≥2 者视为兼夹） */
  function tcmConstitution() {
    const s = tcmScores();
    const arr = Object.keys(s).map((k) => ({ k, n: s[k] })).sort((a, b) => b.n - a.n);
    if (!arr.length) {
      const legacy = K.tcm(); // 兼容旧数据：曾直接存体质名
      if (legacy && legacy.length) return { main: legacy.slice(), mixed: [], scores: {}, legacy: true };
      return { main: [], mixed: [], scores: {}, none: true };
    }
    const top = arr[0];
    const mixed = [];
    arr.slice(1).forEach((x) => { if (x.n >= 2 && x.n >= top.n - 1) mixed.push(x.k); });
    return { main: [top.k], mixed, scores: s };
  }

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

  /* ---------- 中医体质自测（逐条独立勾选） ---------- */
  function tcmCard(root) {
    const c = el('div', { class: 'card' });
    c.innerHTML = `<b style="font-size:14.5px">中医体质自测</b>
      <p class="tiny muted" style="margin:6px 0 10px;line-height:1.7">逐条勾选近一个月符合的表现——<b>每条独立判断，符合哪条勾哪条</b>，不必整组都选。系统按条目归属自动判定体质。依据《中医体质分类与判定》九种体质框架，不能替代中医师面诊。</p>
      <div id="tcRes"></div>
      <div id="tcGroups"></div>`;
    root.appendChild(c);

    const drawRes = () => {
      const r = tcmConstitution();
      const box = c.querySelector('#tcRes');
      if (r.none) { box.innerHTML = `<div class="note" style="margin-bottom:10px">尚未勾选任何表现；勾选后这里会给出体质判定。</div>`; return; }
      const mainTxt = r.main.length ? r.main.join('、') : '—';
      const mixedTxt = r.mixed.length ? r.mixed.join('、') : '无';
      const detail = Object.keys(r.scores).sort((a, b) => r.scores[b] - r.scores[a])
        .map((k) => esc(k) + ' ' + r.scores[k] + ' 条').join(' · ');
      box.innerHTML = `<div class="note ${r.main.indexOf('平和质') >= 0 ? 'ok' : ''}" style="margin-bottom:10px">
        <b>主导判定：${esc(mainTxt)}</b><br>
        <span class="tiny">兼夹倾向：${esc(mixedTxt)}</span><br>
        <span class="tiny muted">命中分布：${detail}</span></div>`;
    };

    const drawGroups = () => {
      const cur = K.tcmSym();
      const g = c.querySelector('#tcGroups');
      g.innerHTML = TCM_GROUPS.map((grp, gi) => {
        const hit = grp.items.filter((i) => cur.indexOf(i.id) >= 0).length;
        return `<div class="tcm-grp" data-gi="${gi}">
          <div class="tcm-hd"><span class="tcm-n">${esc(grp.k)}</span>
            <span class="tcm-cnt">${hit ? '已选 ' + hit + ' 条' : esc(grp.d)}</span>
            <span class="tcm-ar">${hit ? '▾' : '▸'}</span></div>
          <div class="chips tcm-its" style="display:${hit ? 'flex' : 'none'}">
            ${grp.items.map((i) => `<button class="chip${cur.indexOf(i.id) >= 0 ? ' on' : ''}" data-id="${i.id}">${esc(i.t)}</button>`).join('')}
          </div></div>`;
      }).join('');
      g.querySelectorAll('.tcm-grp').forEach((grpEl) => {
        const gi = parseInt(grpEl.dataset.gi, 10);
        const hd = grpEl.querySelector('.tcm-hd');
        const its = grpEl.querySelector('.tcm-its');
        hd.onclick = () => {
          const open = its.style.display !== 'none';
          its.style.display = open ? 'none' : 'flex';
          grpEl.querySelector('.tcm-ar').textContent = open ? '▸' : '▾';
        };
        its.querySelectorAll('.chip').forEach((b) => b.onclick = (ev) => {
          ev.stopPropagation();
          b.classList.toggle('on');
          const sel = [];
          g.querySelectorAll('.tcm-its .chip.on').forEach((x) => sel.push(x.dataset.id));
          K.setTcmSym(sel);
          Haptics.tap();
          drawRes();
          const hit = TCM_GROUPS[gi].items.filter((i) => sel.indexOf(i.id) >= 0).length;
          grpEl.querySelector('.tcm-cnt').textContent = hit ? '已选 ' + hit + ' 条' : TCM_GROUPS[gi].d;
        });
      });
    };
    drawRes(); drawGroups();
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
    // 中医体质（按逐条勾选的条目归属判定）
    const tc = tcmConstitution();
    out.tcmRaw = tc;
    out.tcm = (tc.main.concat(tc.mixed)).length ? tc.main.concat(tc.mixed) : ['平和质'];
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

  /* ---------- 运动打卡（预置项目 + 月度块状图 + 数据分析） ---------- */
  const EXLIST = () => (window.KB && KB.EXERCISES) ? KB.EXERCISES : [];
  const exOf = (id) => EXLIST().find((e) => e.id === id) || null;

  function monthInfo() {
    const now = new Date();
    const y = now.getFullYear(), m = now.getMonth() + 1;
    const dim = new Date(y, m, 0).getDate();
    const days = [];
    for (let d = 1; d <= dim; d++) days.push(y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0'));
    return { y, m, dim, days, today: D.today() };
  }

  /* 日期 -> 当天完成的运动 */
  function dayMap(log, tasks) {
    const map = {};
    tasks.forEach((t) => {
      const e = exOf(t.ex);
      (log[t.id] || []).forEach((dt) => {
        (map[dt] = map[dt] || []).push({ name: t.name, color: (e && e.color) || 'var(--accent)' });
      });
    });
    return map;
  }

  /* 视频 / 教学入口（外部站点无法稳定内嵌，故提供多站点直达链接） */
  function openVideoSheet(t) {
    const e = exOf(t.ex);
    const b = el('div', { class: 'stack' });
    b.innerHTML = e
      ? `<div class="card"><b style="font-size:14px">${esc(e.n)}</b>
          <div class="tiny muted" style="margin:6px 0">${esc(e.cat)} · ${esc(e.tag)}</div>
          <div style="font-size:13.5px;line-height:1.85;color:var(--fg-2)">${esc(e.tip)}</div>
          <div class="tiny muted" style="margin-top:8px">适用：${esc(e.fit)}</div></div>
        <div class="sec" style="margin-top:12px"><h3>视频 / 教学入口</h3><span class="sub">点击在新窗口打开</span></div>
        <div class="chips">${e.v.map((v) => `<button class="chip" data-u="${esc(v.u)}">${esc(v.s)} ↗</button>`).join('')}</div>
        <p class="tiny muted" style="line-height:1.7;margin-top:10px">外部视频站点无法在应用内稳定嵌播，因此提供直达链接；打开后即为该项目的相关教学内容。</p>`
      : `<div class="note">这是自定义项目，暂无配套视频。可在下列站点搜索该项目名获取教学。</div>
        <div class="chips" style="margin-top:10px">
          <button class="chip" data-u="https://search.bilibili.com/all?keyword=${encodeURIComponent(t.name)}">哔哩哔哩搜索 ↗</button>
          <button class="chip" data-u="https://www.youtube.com/results?search_query=${encodeURIComponent(t.name)}">YouTube 搜索 ↗</button></div>`;
    Sheet.open({ title: (e ? e.n : t.name) + ' · 教学', body: b });
    b.querySelectorAll('[data-u]').forEach((x) => x.onclick = () => {
      try { window.open(x.dataset.u, '_blank', 'noopener'); } catch (err) { location.href = x.dataset.u; }
    });
  }

  /* 月度运动日历（块状图） */
  function monthGridCard(log, tasks) {
    const mi = monthInfo();
    const map = dayMap(log, tasks);
    const active = mi.days.filter((d) => map[d] && map[d].length).length;
    const c = el('div', { class: 'card' });
    c.innerHTML = `<div class="row"><b style="font-size:14px">${mi.m} 月运动日历</b><span class="spacer"></span>
      <span class="tiny muted">已运动 ${active} 天</span></div>
      <div class="ck-grid" id="ckg"></div>
      <div class="tiny muted" style="margin-top:8px;line-height:1.7">每格为一天，<b>颜色代表当天完成的运动</b>（多项目时显示数量）；点格子可查看当天具体做了什么。</div>`;
    const g = c.querySelector('#ckg');
    ['日', '一', '二', '三', '四', '五', '六'].forEach((w) => g.appendChild(el('div', { class: 'ck-wk' }, w)));
    const firstDow = new Date(mi.y, mi.m - 1, 1).getDay();
    for (let i = 0; i < firstDow; i++) g.appendChild(el('div', { class: 'ck-cell empty' }));
    mi.days.forEach((d) => {
      const list = map[d] || [];
      const cell = el('div', { class: 'ck-cell' + (list.length ? ' on' : '') + (d === mi.today ? ' today' : '') });
      if (list.length) cell.style.background = list[0].color;
      cell.innerHTML = `<span class="ck-d">${parseInt(d.slice(-2), 10)}</span>${list.length > 1 ? `<span class="ck-n">${list.length}</span>` : ''}`;
      if (list.length) {
        cell.title = D.fmt(d, 'md') + '：' + list.map((x) => x.name).join('、');
        cell.onclick = () => {
          const b = el('div', { class: 'stack' });
          b.innerHTML = `<p class="tiny muted">${esc(D.fmt(d, 'cn'))} 完成 ${list.length} 项：</p>` +
            list.map((x) => `<div class="item"><div class="it-main"><div class="it-t"><i class="ck-dot" style="background:${x.color}"></i> ${esc(x.name)}</div></div></div>`).join('');
          Sheet.open({ title: D.fmt(d, 'md') + ' 的运动', body: b });
        };
      }
      g.appendChild(cell);
    });
    return c;
  }

  /* 打卡数据分析与建议 */
  function analysisCard(log, tasks) {
    const mi = monthInfo();
    const map = dayMap(log, tasks);
    const activeDays = mi.days.filter((d) => map[d] && map[d].length);
    const pastDays = mi.days.filter((d) => d <= mi.today);
    const totalTimes = mi.days.reduce((a, d) => a + (map[d] ? map[d].length : 0), 0);
    let streak = 0, maxStreak = 0;
    pastDays.forEach((d) => { if (map[d] && map[d].length) { streak++; if (streak > maxStreak) maxStreak = streak; } else streak = 0; });
    const rate = pastDays.length ? Math.round(activeDays.length / pastDays.length * 100) : 0;
    const dist = tasks.map((t) => ({ n: t.name, c: (log[t.id] || []).length, ex: t.ex })).filter((x) => x.c > 0).sort((a, b) => b.c - a.c);

    const last = K.recs()[K.recs().length - 1] || {};
    const w = K.west(); const wDone = WEST_Q.every((q) => w[q.id] != null);
    const has = (id) => tasks.some((t) => t.ex === id);
    const tips = [];
    if (!activeDays.length) tips.push('本月还没有运动记录。产后恢复建议从最低门槛开始：每天 10 分钟凯格尔 + 5 分钟拉伸，先让"每天都做一点"发生，再谈强度。');
    else if (rate >= 60) tips.push(`本月已运动 ${activeDays.length} 天（覆盖率 ${rate}%），坚持得很好。可在此基础上增加 1 次力量或核心训练，避免只做有氧。`);
    else if (activeDays.length <= 7) tips.push(`本月已运动 ${activeDays.length} 天（覆盖率 ${rate}%）。建议把运动固定在同一时间段（如宝宝小睡后），用固定线索降低启动成本。`);
    else tips.push(`本月已运动 ${activeDays.length} 天（覆盖率 ${rate}%）。距离推荐频率（每周 3-5 次）仍有空间，优先补齐最常漏掉的那几天。`);
    if (maxStreak >= 7) tips.push(`最长连续 ${maxStreak} 天，说明节奏已经形成；接下来重点是保持，而不是加量。`);
    if (dist.length === 1) tips.push('目前只做单一项目。建议搭配「有氧（快走/八段锦）+ 盆底核心（凯格尔/腹横肌）+ 放松（拉伸/正念）」，三者覆盖产后恢复的主要维度。');
    if (!has('kegel')) {
      if (last.pelvic != null && last.pelvic <= 3) tips.push('你的盆底自评偏低，但打卡中还没有凯格尔训练——它是产后性价比最高的一项，建议优先加入。');
      else if (!dist.length) tips.push('若时间有限，优先保证凯格尔训练：不需要额外时间，坐着或躺着都能做。');
    }
    if (last.dr != null && last.dr >= 2) {
      if (has('pilates') || has('running') || has('cardio')) tips.push(`你存在腹直肌分离（${last.dr} 指），普拉提 / 跑步 / 跳跃类有氧会增加腹压，建议先以腹横肌与核心重建为主，待分离 <2 指再进阶。`);
      if (!has('core')) tips.push('建议加入「腹横肌 / 核心重建」，这是腹直肌分离的一线训练；同时避免卷腹、平板支撑等动作。');
    }
    if (wDone && westAnalyze(w).raw <= 3) tips.push('西医评估显示恢复力偏弱，运动强度建议下调一档（以快走、拉伸、八段锦为主）并保留恢复日，避免连续高强度。');
    if (!has('mindful') && last.sleep != null && last.sleep <= 2) tips.push('你的睡眠质量偏低，加入 10 分钟正念呼吸对自主神经恢复与入睡有直接帮助，成本极低。');

    const c = el('div', { class: 'card' });
    c.innerHTML = `<b style="font-size:14px">本月运动分析与建议</b>
      <div class="ck-stats">
        <div><b>${activeDays.length}</b><span>运动天数</span></div>
        <div><b>${totalTimes}</b><span>总次数</span></div>
        <div><b>${maxStreak}</b><span>最长连续</span></div>
        <div><b>${rate}%</b><span>日覆盖率</span></div>
      </div>
      ${dist.length ? `<div class="tiny muted" style="margin-top:8px">项目分布：${dist.map((x) => esc(x.n) + ' × ' + x.c).join(' · ')}</div>` : ''}
      <ul style="margin:10px 0 0;padding-left:20px">${tips.map((x) => `<li style="font-size:13.5px;line-height:1.85">${esc(x)}</li>`).join('')}</ul>`;
    return c;
  }

  function checkinCard(root) {
    const box = el('div');
    const draw = () => {
      const tasks = K.tasks(), log = K.log();
      const today = D.today();
      box.innerHTML = `<div class="sec"><h3>打卡</h3><span class="sub">月度日历 · 坚持度 · 分析建议</span></div>`;
      box.appendChild(monthGridCard(log, tasks));
      if (!tasks.length) {
        const em = el('div', { class: 'empty' });
        em.innerHTML = `<p>还没有打卡项目<br>从下方「推荐运动项目」中添加，例如八段锦、凯格尔训练</p>`;
        box.appendChild(em);
      } else {
        const list = el('div', { class: 'list' });
        tasks.forEach((t) => {
          const done = (log[t.id] || []).indexOf(today) >= 0;
          const total = (log[t.id] || []).length;
          const e = exOf(t.ex);
          const need = t.freq === 'daily' ? 30 : Math.round(30 / 7);
          const rate = Math.min(100, Math.round(total / Math.max(1, need) * 100));
          const it = el('div', { class: 'item' });
          it.innerHTML = `<div class="it-main">
              <div class="it-t">${e ? `<i class="ck-dot" style="background:${e.color}"></i> ` : ''}${esc(t.name)} ${e ? `<span class="badge">${esc(e.cat)}</span>` : `<span class="tiny muted">· ${t.freq === 'daily' ? '每日' : '每周'}</span>`}</div>
              <div class="it-s">累计 ${total} 次 · 近 30 天完成度 ${rate}%</div>
              <div class="bar" style="margin-top:6px"><i style="width:${rate}%"></i></div>
            </div>
            <div class="ck-btns">
              <button class="btn sm ${done ? '' : 'primary'}" data-ck="${t.id}">${done ? '已打' : '打卡'}</button>
              <button class="btn sm ghost" data-v="${t.id}">视频</button>
            </div>
            <button class="it-x" data-del="${t.id}">×</button>`;
          it.querySelector('[data-ck]').onclick = () => {
            const l = K.log(); const arr = (l[t.id] || []).slice();
            const i = arr.indexOf(today);
            if (i >= 0) arr.splice(i, 1); else { arr.push(today); Haptics.ok(); toast('打卡成功'); }
            l[t.id] = arr; K.setLog(l); draw();
          };
          it.querySelector('[data-v]').onclick = () => openVideoSheet(t);
          it.querySelector('[data-del]').onclick = async () => {
            if (await Modal.confirm('删除打卡项目「' + t.name + '」？', '确认', '删除')) {
              K.setTasks(K.tasks().filter((x) => x.id !== t.id)); draw();
            }
          };
          list.appendChild(it);
        });
        box.appendChild(list);
      }
      box.appendChild(analysisCard(log, tasks));

      const addRec = el('button', { class: 'btn ghost block', style: 'margin-top:12px' }, '+ 从推荐运动项目添加');
      addRec.onclick = () => {
        const b = el('div', { class: 'stack' });
        const cur = K.tasks().map((t) => t.ex);
        b.innerHTML = EXLIST().map((e) => {
          const added = cur.indexOf(e.id) >= 0;
          return `<div class="item"><div class="it-main">
              <div class="it-t"><i class="ck-dot" style="background:${e.color}"></i> ${esc(e.n)} <span class="badge">${esc(e.cat)}</span></div>
              <div class="it-s">${esc(e.tag)}</div>
              <div class="it-s" style="margin-top:3px">${esc(e.tip)}</div>
              <div class="tiny muted" style="margin-top:4px">适用：${esc(e.fit)}</div>
              <div class="chips" style="margin-top:6px">${e.v.map((v) => `<button class="chip mini" data-u="${esc(v.u)}">${esc(v.s)} ↗</button>`).join('')}</div>
            </div>
            <button class="btn sm ${added ? '' : 'primary'}" data-add="${esc(e.id)}" ${added ? 'disabled' : ''}>${added ? '已添加' : '添加'}</button></div>`;
        }).join('');
        const s = Sheet.open({ title: '推荐运动项目', body: b });
        b.querySelectorAll('[data-u]').forEach((x) => x.onclick = (ev) => {
          ev.stopPropagation();
          try { window.open(x.dataset.u, '_blank', 'noopener'); } catch (err) { location.href = x.dataset.u; }
        });
        b.querySelectorAll('[data-add]').forEach((x) => x.onclick = () => {
          const e = exOf(x.dataset.add); if (!e) return;
          const t = K.tasks(); t.push({ id: uid(), name: e.n, ex: e.id, freq: 'daily' }); K.setTasks(t);
          Haptics.ok(); toast('已添加：' + e.n); s.close(); draw();
        });
      };
      box.appendChild(addRec);

      const addCus = el('button', { class: 'btn ghost block', style: 'margin-top:8px' }, '+ 自定义项目');
      addCus.onclick = async () => {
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
      box.appendChild(addCus);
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
      if (v === 'rec') { formCard(pan, redraw); trendCard(pan); tcmCard(pan); westCard(pan); historyList(pan, redraw); }
      if (v === 'ass') assessView(pan);
      if (v === 'ck') checkinCard(pan);
    };
    switchToRec = show;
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

  /* ---------- 西医症状清单（按系统归类，逐条独立勾选） ---------- */
  const WEST_GROUPS = [
    {
      sys: '体液与代谢', items: [
        { id: 'edema', t: '水肿（脚踝/小腿/眼睑按下去有凹陷）' },
        { id: 'weightSwing', t: '短期内体重明显波动' },
        { id: 'sweetCrave', t: '强烈嗜甜、餐后很快又饿' },
        { id: 'hypo', t: '低血糖反应（心慌手抖出冷汗，空腹时明显）' },
        { id: 'thirst', t: '异常口渴、多饮多尿' }
      ]
    },
    {
      sys: '消化与食欲', items: [
        { id: 'noAppetite', t: '没有食欲、吃两口就饱' },
        { id: 'nausea', t: '恶心、反酸、烧心' },
        { id: 'bloat', t: '腹胀、排气多' },
        { id: 'constipation', t: '便秘（≥3 天一次或干结）' },
        { id: 'loose', t: '腹泻或大便不成形' },
        { id: 'tasteChange', t: '口味改变、口苦或金属味' }
      ]
    },
    {
      sys: '循环与呼吸', items: [
        { id: 'palpitation', t: '心悸、心跳加快' },
        { id: 'dizzy', t: '头晕、起身时眼前发黑' },
        { id: 'breathless', t: '轻微活动就气短喘息' },
        { id: 'coldExt', t: '手脚冰凉、末梢发凉' },
        { id: 'chest', t: '胸闷、胸口压迫感' }
      ]
    },
    {
      sys: '神经与精神', items: [
        { id: 'headache', t: '头痛 / 偏头痛' },
        { id: 'insomnia', t: '入睡困难或容易醒' },
        { id: 'brainFog', t: '脑雾、注意力不集中、健忘' },
        { id: 'anxiety', t: '焦虑、紧张、坐立不安' },
        { id: 'irritable', t: '易怒、情绪波动大' },
        { id: 'numbness', t: '手脚麻木、刺痛' }
      ]
    },
    {
      sys: '内分泌与皮肤毛发', items: [
        { id: 'hairLoss', t: '脱发明显（洗头/梳头大量掉落）' },
        { id: 'drySkin', t: '皮肤干燥、脱屑、瘙痒' },
        { id: 'acne', t: '痤疮或色斑加重' },
        { id: 'hotFlash', t: '潮热、多汗（非环境导致）' },
        { id: 'brittleNail', t: '指甲易断、头发干枯' },
        { id: 'slowHeal', t: '伤口/黏膜愈合慢、容易感染' }
      ]
    },
    {
      sys: '骨骼肌肉', items: [
        { id: 'backPain', t: '腰背痛（久站久抱后加重）' },
        { id: 'neckShoulder', t: '颈肩僵硬、手腕痛（妈妈手）' },
        { id: 'jointPain', t: '关节疼痛、晨僵' },
        { id: 'cramp', t: '腿抽筋（尤其夜间）' },
        { id: 'muscleWeak', t: '肌肉无力、容易疲劳' }
      ]
    },
    {
      sys: '泌尿生殖', items: [
        { id: 'leak', t: '咳嗽/打喷嚏/跳跃时漏尿' },
        { id: 'urinate', t: '尿频、尿急或排尿不适' },
        { id: 'periodIrregular', t: '月经不规律、经量异常' },
        { id: 'dryVagina', t: '阴道干涩、同房疼痛' },
        { id: 'pelvicHeavy', t: '下腹/盆腔坠胀感' }
      ]
    }
  ];

  const WEST_ADVICE = {
    '体液与代谢': '关注水钠潴留、血糖波动与甲状腺功能。减少高盐加工食品，保证蛋白质与规律进餐间隔（避免长时间空腹诱发低血糖）；若水肿晨轻暮重并伴头痛/视物模糊，或低血糖反复发作，建议做血糖、甲功与肾功能检查。',
    '消化与食欲': '提示胃肠动力偏弱，或与压力、睡眠不足相关（脑肠轴）。少量多餐、细嚼慢咽，增加可溶性膳食纤维与发酵食品；若体重持续下降、黑便或持续呕吐，需就诊消化科。',
    '循环与呼吸': '提示循环代偿或心肺储备不足，也常见于贫血、甲状腺功能减退与自主神经紊乱。避免突然起立，补充铁与优质蛋白；若胸闷胸痛、静息心悸或晕厥，应及时就医排查心血管与贫血原因。',
    '神经与精神': '提示自主神经张力偏高与睡眠债累积，是产后常见功能性问题，也需警惕焦虑抑郁倾向。固定作息，练习 4-7-8 呼吸并保证日间光照；若低落或焦虑持续超过两周并影响日常功能，建议做 EPDS 筛查并就诊。',
    '内分泌与皮肤毛发': '产后脱发多为休止期脱发，常在产后 3-6 个月出现、多数可自行恢复；若干燥、怕冷、便秘与乏力并存，需排查甲状腺功能减退。保证蛋白质、铁、锌与维生素 D 摄入，避免节食。',
    '骨骼肌肉': '提示负荷性劳损与核心/盆底支撑不足，哺乳期松弛素与抱娃姿势是主要诱因。避免久站久抱，调整哺乳与抱娃姿势，强化核心与臀肌；手腕痛需减少拇指反复用力，必要时使用护具。',
    '泌尿生殖': '提示盆底功能与激素水平尚未恢复。坚持凯格尔训练，避免提重物与长期憋尿；若漏尿 3 个月无改善，或伴疼痛与异常分泌物，应到妇科/康复科做盆底评估。'
  };

  /* 统计命中系统（按命中条数排序） */
  function westSymptomAnalyze() {
    const sym = K.westSym();
    const hits = [];
    WEST_GROUPS.forEach((g) => {
      const list = g.items.filter((i) => sym.indexOf(i.id) >= 0).map((i) => i.t);
      if (list.length) hits.push({ sys: g.sys, n: list.length, list, adv: WEST_ADVICE[g.sys] });
    });
    hits.sort((a, b) => b.n - a.n);
    return { total: sym.length, hits, none: !hits.length };
  }

  /* ---------- 西医体质基线（代谢—自主神经—恢复力五维量表） ---------- */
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
      <p class="tiny muted" style="margin:6px 0 10px;line-height:1.7">两部分：①<b>症状清单</b>——逐条勾选近一个月出现过的身体信号（尽量勾全，不限于常见几种）；②<b>生理基线</b>——五维量表评估代谢—自主神经—恢复力。均属自筛参考，不作诊断。</p>
      <div class="sec" style="margin:12px 0 8px"><h3>① 症状清单（逐条勾选）</h3><span class="sub">按系统归类</span></div>
      <div id="wsymRes"></div>
      <div id="wsymGroups"></div>
      <div class="sec" style="margin:14px 0 8px"><h3>② 生理基线（五维量表）</h3><span class="sub">代谢—自主神经—恢复力</span></div>
      <div id="wlist"></div>
      <button class="btn ghost block" id="wOk" style="margin-top:10px">${Object.keys(K.west()).length ? '查看基线结果 · 重测' : '开始自测'}</button>`;
    root.appendChild(c);

    /* 症状清单：分组折叠 + 逐条独立勾选 */
    const drawSymRes = () => {
      const r = westSymptomAnalyze();
      const box = c.querySelector('#wsymRes');
      if (r.none) { box.innerHTML = `<div class="note" style="margin-bottom:10px">尚未勾选症状。目前若无明显不适，可跳过此项。</div>`; return; }
      box.innerHTML = `<div class="note" style="margin-bottom:10px"><b>已勾选 ${r.total} 条 · 涉及 ${r.hits.length} 个系统</b><br>
        ${r.hits.map((h) => `<span class="tiny">${esc(h.sys)}：${h.n} 条</span>`).join('<br>')}</div>`;
    };
    const drawSymGroups = () => {
      const cur = K.westSym();
      const g = c.querySelector('#wsymGroups');
      g.innerHTML = WEST_GROUPS.map((grp, gi) => {
        const hit = grp.items.filter((i) => cur.indexOf(i.id) >= 0).length;
        return `<div class="tcm-grp" data-gi="${gi}">
          <div class="tcm-hd"><span class="tcm-n">${esc(grp.sys)}</span>
            <span class="tcm-cnt">${hit ? '已选 ' + hit + ' 条' : esc(grp.items.length + ' 项可选')}</span>
            <span class="tcm-ar">${hit ? '▾' : '▸'}</span></div>
          <div class="chips tcm-its" style="display:${hit ? 'flex' : 'none'}">
            ${grp.items.map((i) => `<button class="chip${cur.indexOf(i.id) >= 0 ? ' on' : ''}" data-id="${i.id}">${esc(i.t)}</button>`).join('')}
          </div></div>`;
      }).join('');
      g.querySelectorAll('.tcm-grp').forEach((grpEl) => {
        const gi = parseInt(grpEl.dataset.gi, 10);
        const hd = grpEl.querySelector('.tcm-hd');
        const its = grpEl.querySelector('.tcm-its');
        hd.onclick = () => {
          const open = its.style.display !== 'none';
          its.style.display = open ? 'none' : 'flex';
          grpEl.querySelector('.tcm-ar').textContent = open ? '▸' : '▾';
        };
        its.querySelectorAll('.chip').forEach((b) => b.onclick = (ev) => {
          ev.stopPropagation();
          b.classList.toggle('on');
          const sel = [];
          g.querySelectorAll('.tcm-its .chip.on').forEach((x) => sel.push(x.dataset.id));
          K.setWestSym(sel);
          Haptics.tap();
          drawSymRes();
          const hit = WEST_GROUPS[gi].items.filter((i) => sel.indexOf(i.id) >= 0).length;
          grpEl.querySelector('.tcm-cnt').textContent = hit ? '已选 ' + hit + ' 条' : WEST_GROUPS[gi].items.length + ' 项可选';
        });
      });
    };
    drawSymRes(); drawSymGroups();

    /* 五维基线量表 */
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
      if (!WEST_Q.every((q) => w[q.id] != null)) { toast('请先完成全部 5 项基线量表'); drawList(); return; }
      const r = westAnalyze(w);
      const sym = westSymptomAnalyze();
      const box = el('div', { class: 'stack' });
      box.innerHTML = `<div class="note ok"><b>西医体质倾向：${esc(r.type)}</b><p class="tiny muted" style="margin:6px 0 0;line-height:1.7">${esc(r.d)}</p></div>
        ${sym.none ? '' : `<div class="sec" style="margin-top:12px"><h3>症状系统归属</h3><span class="sub">共 ${sym.total} 条</span></div>` +
        sym.hits.map((h) => `<div class="card" style="margin-bottom:8px"><b style="font-size:13.5px">${esc(h.sys)} · ${h.n} 条</b>
          <div class="tiny muted" style="margin:4px 0 6px;line-height:1.7">${esc(h.list.join('、'))}</div>
          <div style="font-size:13px;line-height:1.8;color:var(--fg-2)">${esc(h.adv)}</div></div>`).join('')}
        <p class="tiny muted" style="line-height:1.7;margin-top:10px">参考依据：自主神经平衡与恢复力（心率变异性 HRV、交感神经张力）、代谢健康指标（腰围、BMI、空腹血糖）的公共卫生框架；具体阈值以临床检查为准。</p>`;
      Sheet.open({ title: '西医体质自测结果', body: box });
    };
  }

  /* ---------- 中西医结合综合建议 ---------- */
  function combinedAdvice(a, west, prof, sym) {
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
    // 综合判断（中医 + 西医 + 症状系统）
    const sum = [];
    const tcmMain = tcm.length ? tcm[0] : '平和质';
    sum.push('中医视角：主导倾向为「' + tcmMain + '」' + (tcm.length > 1 ? '，兼夹「' + tcm.slice(1).join('、') + '」' : '') + '；调养以该体质的偏性为主线（详见①）。');
    if (west) sum.push('西医视角：' + west.type + '（基线评分 ' + west.raw + '/10），' + (west.raw <= 3 ? '当前应以补睡眠、降强度、增恢复为主。' : west.raw <= 6 ? '维持规律作息与每周 3-5 次中等强度运动即可。' : '恢复力较好，注意在高压期保留放松缓冲。'));
    if (sym && !sym.none && sym.hits.length) sum.push('身体信号：目前最突出的是「' + sym.hits[0].sys + '」（' + sym.hits[0].n + ' 条' + (sym.hits.length > 1 ? '，其次「' + sym.hits[1].sys + '」' + sym.hits[1].n + ' 条' : '') + '），优先针对该系统调整（详见②）。');
    sum.push('综合建议：' + (west && west.raw <= 3 ? '当前处于"消耗大于恢复"的阶段，' : '') + '以「睡眠 + 营养 + 低强度规律运动」为底座，再用中医体质的食养与经络调理做个性化微调；避免同时大幅改变多项习惯，一次只调整一件事更容易坚持。');
    return { sum, diet, life, workT, ex };
  }

  function assessView(root) {
    const a = assess();
    if (!a) { root.innerHTML = `<div class="empty"><p>请先记录一次身体状态</p></div>`; return; }
    const last = K.recs()[K.recs().length - 1];
    const plan = exercisePlan(a);
    const tcmAdv = a.tcm.map((k) => KB.TCM.find((t) => t.k === k)).filter(Boolean);

    // ① 中医判断（按逐条勾选判定主导 / 兼夹）
    const tc = a.tcmRaw || tcmConstitution();
    let tcmHtml = `<div class="sec"><h3>① 中医判断</h3><span class="sub">九种体质 · 逐条判定</span></div>`;
    if (tc.none) {
      tcmHtml += `<div class="card" style="margin-bottom:10px"><p class="tiny muted" style="line-height:1.7">尚未勾选中医体质表现。到「记录」页逐条勾选后，这里给出主导 / 兼夹判定与调养建议。</p></div>`;
    } else {
      const dist = Object.keys(tc.scores).sort((x, y) => tc.scores[y] - tc.scores[x])
        .map((k) => esc(k) + ' ' + tc.scores[k] + ' 条').join(' · ');
      tcmHtml += `<div class="card" style="margin-bottom:10px">
        <b style="font-size:14px">主导：${esc(tc.main.join('、'))}</b>
        <div class="tiny muted" style="margin-top:4px">兼夹：${esc(tc.mixed.length ? tc.mixed.join('、') : '无')}</div>
        <div class="tiny muted" style="margin-top:4px">命中分布：${dist}</div>
        <div class="tiny muted" style="margin-top:6px">判定方法：按勾选条目归属于各体质的数量累加，命中最多者为主导，接近且 ≥2 条者为兼夹。</div></div>`;
      tcmHtml += tcmAdv.map((t) => `<div class="card" style="margin-bottom:10px">
        <b style="font-size:14px">${esc(t.k)}</b>
        <div class="tiny muted" style="margin:6px 0 8px;line-height:1.8">表现：${esc(t.t)}</div>
        <div style="font-size:13.5px;line-height:1.85;color:var(--fg-2)">${esc(t.adv)}</div>
      </div>`).join('');
      tcmHtml += `<p class="tiny muted" style="line-height:1.7">中医体质判定为自测简化版，用于生活方式调养参考；如有明确不适请就诊中医科，由医师四诊合参后辨证施治。</p>`;
    }

    // ② 西医判断（症状系统归属 + 五维生理基线）
    const w = K.west();
    const wDone = WEST_Q.every((q) => w[q.id] != null);
    const sym = westSymptomAnalyze();
    let westHtml = `<div class="sec"><h3>② 西医判断</h3><span class="sub">症状系统归属 + 生理基线</span></div>`;
    if (sym.none && !wDone) {
      westHtml += `<div class="card" style="margin-bottom:10px"><p class="tiny muted" style="line-height:1.7">尚未完成西医自测。到「记录」页勾选症状清单与五维量表后，这里给出西医视角的判断与对应处理建议。</p>
        <button class="btn ghost block" id="goWest">去「记录」页自测</button></div>`;
    } else {
      if (!sym.none) {
        westHtml += `<div class="card" style="margin-bottom:10px"><b style="font-size:14px">症状系统归属（共 ${sym.total} 条）</b>
          ${sym.hits.map((h) => `<div style="margin-top:10px"><b style="font-size:13.5px">${esc(h.sys)} · ${h.n} 条</b>
            <div class="tiny muted" style="margin:4px 0 6px;line-height:1.7">${esc(h.list.join('、'))}</div>
            <div style="font-size:13px;line-height:1.8;color:var(--fg-2)">${esc(h.adv)}</div></div>`).join('')}
          <div class="tiny muted" style="margin-top:8px">自筛参考，不作诊断；持续或加重的症状请以临床检查为准。</div></div>`;
      }
      if (wDone) {
        const wr = westAnalyze(w);
        westHtml += `<div class="card" style="margin-bottom:10px"><b style="font-size:14px">生理基线：${esc(wr.type)}</b>
          <div class="tiny muted" style="margin:6px 0 0;line-height:1.8">${esc(wr.d)}</div>
          <div class="tiny muted" style="margin-top:6px">基线评分 ${wr.raw}/10 · 以临床检查（BMI、腰围、空腹血糖、HRV 等）为准。</div></div>`;
      }
    }

    // ③ 中西医综合判断与建议
    const profData = (window.MotherProfile && MotherProfile.get) ? MotherProfile.analyze((MotherProfile.get() || {}).a || {}) : null;
    const adv = combinedAdvice(a, wDone ? westAnalyze(w) : null, profData, sym);
    const advHtml = `<div class="sec"><h3>③ 中西医综合判断与建议</h3><span class="sub">饮食 · 生活 · 工作 · 运动</span></div>
      <div class="card" style="margin-bottom:10px"><b style="font-size:14px">🧭 综合判断</b><ul style="margin:8px 0 0;padding-left:20px">${adv.sum.map((x) => `<li style="font-size:13.5px;line-height:1.85">${esc(x)}</li>`).join('')}</ul></div>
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

      ${tcmHtml}
      ${westHtml}
      ${advHtml}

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
