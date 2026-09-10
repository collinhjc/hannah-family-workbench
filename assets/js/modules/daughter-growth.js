/* ============================================================
   daughter-growth.js · 成长数据（录入 / WHO-CDC 评估 / 报告 / PDF）
   ============================================================ */
(function () {
  const P = {
    prof: () => Store.get('d.profile', null),
    setProf: (v) => Store.set('d.profile', v),
    recs: () => Store.get('d.records', []),
    setRecs: (v) => Store.set('d.records', v),
    vac: () => Store.get('d.vac', {}),
    setVac: (v) => Store.set('d.vac', v)
  };
  const ageDays = (dateStr) => {
    const p = P.prof(); if (!p) return 0;
    return D.days(p.birth, dateStr || D.today());
  };

  /* ---------- 语音解析 ---------- */
  function parseVoice(t) {
    const o = {};
    const num = (re) => { const m = t.match(re); return m ? parseFloat(m[2] || m[1]) : null; };
    let v = num(/(?:身高|身长|长高|身高是)[^0-9]{0,4}(\d+(?:\.\d+)?)/); if (v) o.h = v > 200 ? v / 10 : v;
    v = num(/(?:体重|重)[^0-9]{0,4}(\d+(?:\.\d+)?)/);
    if (v) { const jin = /斤/.test(t.replace(/公斤|kg/g, '')); o.w = jin ? v / 2 : (v > 40 ? v / 2 : v); }
    v = num(/(?:头围)[^0-9]{0,4}(\d+(?:\.\d+)?)/); if (v) o.hc = v > 100 ? v / 10 : v;
    v = num(/(?:睡眠|睡了|睡觉)[^0-9]{0,4}(\d+(?:\.\d+)?)/); if (v) o.sleep = v;
    v = num(/(?:奶量|喝奶|吃奶)[^0-9]{0,4}(\d+(?:\.\d+)?)/); if (v) o.milk = v;
    return o;
  }

  /* ---------- 档案 ---------- */
  function profileCard(root, onChange) {
    const p = P.prof();
    const box = el('div');
    const draw = () => {
      const p2 = P.prof();
      box.innerHTML = p2 ? `
        <div class="card">
          <div class="row">
            <div style="flex:1">
              <b style="font-size:16px">${esc(p2.name || '宝宝')}</b>
              <div class="tiny muted" style="margin-top:4px">
                出生 ${esc(D.fmt(p2.birth, 'cn'))} · ${p2.sex === 'f' ? '女宝' : '男宝'} · 当前 ${esc(D.ageText(ageDays()))}
              </div>
            </div>
            <button class="btn sm ghost" id="editProf">修改</button>
          </div>
        </div>` : `
        <div class="card">
          <b style="font-size:15px">先建立宝宝档案</b>
          <p class="tiny muted" style="margin:6px 0 12px;line-height:1.7">填写出生日期与性别后，系统将按 WHO 生长标准进行百分位评估。</p>
          <button class="btn primary block" id="newProf">建立档案</button>
        </div>`;
      const b1 = box.querySelector('#editProf'), b2 = box.querySelector('#newProf');
      if (b1) b1.onclick = () => editProfile(onChange);
      if (b2) b2.onclick = () => editProfile(onChange);
    };
    draw();
    root.appendChild(box);
    void p;
    return { refresh: draw };
  }

  function editProfile(onChange) {
    const p = P.prof() || { name: '宝宝', birth: D.today(), sex: 'f' };
    const body = el('div', { class: 'stack' });
    body.innerHTML = `
      <div class="field"><label>昵称</label><input class="input" id="pName" value="${esc(p.name)}" placeholder="宝宝"></div>
      <div class="field"><label>出生日期</label><input class="input" id="pBirth" type="date" value="${esc(p.birth)}"></div>
      <div class="field"><label>性别</label>
        <select class="select" id="pSex"><option value="f"${p.sex === 'f' ? ' selected' : ''}>女宝</option>
        <option value="m"${p.sex === 'm' ? ' selected' : ''}>男宝</option></select></div>
      <button class="btn primary block" id="pSave">保存</button>`;
    const s = Sheet.open({ title: '宝宝档案', body });
    body.querySelector('#pSave').onclick = () => {
      P.setProf({
        name: body.querySelector('#pName').value.trim() || '宝宝',
        birth: body.querySelector('#pBirth').value || D.today(),
        sex: body.querySelector('#pSex').value
      });
      s.close(); Haptics.ok(); onChange && onChange();
    };
  }

  /* ---------- 录入表单 ---------- */
  function formCard(root, onChange) {
    const box = el('div', { class: 'card' });
    box.innerHTML = `
      <div class="row" style="margin-bottom:12px">
        <b style="font-size:15px">记录一次测量</b>
        <span class="spacer"></span>
        <button class="btn sm ghost" id="vBtn">${Icons.mic} 语音录入</button>
      </div>
      <div class="field"><label>日期</label><input class="input" id="fDate" type="date" value="${D.today()}"></div>
      <div class="field-3">
        <div class="field"><label>身高(cm)</label><input class="input" id="fH" type="number" step="0.1" inputmode="decimal"></div>
        <div class="field"><label>体重(kg)</label><input class="input" id="fW" type="number" step="0.01" inputmode="decimal"></div>
        <div class="field"><label>头围(cm)</label><input class="input" id="fHC" type="number" step="0.1" inputmode="decimal"></div>
      </div>
      <div class="field-3">
        <div class="field"><label>睡眠(h)</label><input class="input" id="fS" type="number" step="0.1" inputmode="decimal"></div>
        <div class="field"><label>奶量(ml)</label><input class="input" id="fM" type="number" inputmode="numeric"></div>
        <div class="field"><label>辅食(次)</label><input class="input" id="fF" type="number" inputmode="numeric"></div>
      </div>
      <div class="field"><label>备注（出牙/大运动/情绪等）</label>
        <textarea class="textarea" id="fNote" placeholder="会独坐了；今天第一次叫妈妈…"></textarea></div>
      <button class="btn primary block" id="fSave">保存记录</button>`;
    root.appendChild(box);

    const voiceBtn = box.querySelector('#vBtn');
    if (!Voice.supported()) voiceBtn.classList.add('hidden');
    let vr = null;
    voiceBtn.onclick = () => {
      if (vr) { vr.stop(); vr = null; voiceBtn.classList.remove('rec'); return; }
      voiceBtn.classList.add('rec');
      toast('请说：身高68厘米，体重8.2公斤，头围44厘米');
      vr = Voice.listen((text, interim, finalText, err) => {
        if (err) { toast('语音识别：' + err); voiceBtn.classList.remove('rec'); vr = null; return; }
        if (interim) return;
        const v = parseVoice(finalText || text || '');
        if (v.h) box.querySelector('#fH').value = v.h;
        if (v.w) box.querySelector('#fW').value = v.w;
        if (v.hc) box.querySelector('#fHC').value = v.hc;
        if (v.sleep) box.querySelector('#fS').value = v.sleep;
        if (v.milk) box.querySelector('#fM').value = v.milk;
        voiceBtn.classList.remove('rec'); vr = null;
        toast(v.h || v.w ? '已识别，请核对后保存' : '未能识别到数值，请手动填写');
      });
    };

    box.querySelector('#fSave').onclick = () => {
      if (!P.prof()) { toast('请先建立宝宝档案'); return; }
      const r = {
        id: uid(), date: box.querySelector('#fDate').value || D.today(),
        h: parseFloat(box.querySelector('#fH').value) || null,
        w: parseFloat(box.querySelector('#fW').value) || null,
        hc: parseFloat(box.querySelector('#fHC').value) || null,
        sleep: parseFloat(box.querySelector('#fS').value) || null,
        milk: parseFloat(box.querySelector('#fM').value) || null,
        food: parseFloat(box.querySelector('#fF').value) || null,
        note: box.querySelector('#fNote').value.trim()
      };
      if (!r.h && !r.w && !r.hc && !r.sleep && !r.note) { toast('请至少填写一项'); return; }
      const list = P.recs(); list.push(r); list.sort((a, b) => (a.date < b.date ? -1 : 1));
      P.setRecs(list); Haptics.ok(); toast('已保存');
      ['#fH', '#fW', '#fHC', '#fS', '#fM', '#fF', '#fNote'].forEach((s) => box.querySelector(s).value = '');
      onChange && onChange();
    };
  }

  /* ---------- 记录列表 ---------- */
  function listCard(root, onChange) {
    const box = el('div');
    const draw = () => {
      const list = P.recs().slice().reverse();
      if (!list.length) { box.innerHTML = `<div class="empty"><div class="ico">📏</div><p>还没有测量记录<br>填写上面的表单，或从语音快速录入</p></div>`; return; }
      box.innerHTML = `<div class="sec"><h3>历史记录</h3><span class="sub">共 ${list.length} 条</span></div><div class="list"></div>`;
      const ul = box.querySelector('.list');
      list.forEach((r) => {
        const days = ageDays(r.date);
        const tags = [];
        if (r.h) tags.push('身高 ' + r.h + 'cm');
        if (r.w) tags.push('体重 ' + r.w + 'kg');
        if (r.hc) tags.push('头围 ' + r.hc + 'cm');
        if (r.sleep) tags.push('睡 ' + r.sleep + 'h');
        const it = el('div', { class: 'item' });
        it.innerHTML = `<div class="it-main">
            <div class="it-t">${esc(D.fmt(r.date, 'cn'))} <span class="tiny muted">· ${esc(D.ageText(days))}</span></div>
            <div class="it-s ellip">${esc(tags.join(' · ') || r.note || '—')}</div>
          </div><button class="it-x" title="删除">×</button>`;
        it.querySelector('.it-x').onclick = async () => {
          if (await Modal.confirm('删除这条记录？', '确认删除', '删除')) {
            P.setRecs(P.recs().filter((x) => x.id !== r.id)); onChange && onChange();
          }
        };
        ul.appendChild(it);
      });
    };
    draw();
    root.appendChild(box);
    return { refresh: draw };
  }

  /* ---------- 评估卡（最新一次） ---------- */
  function evalCard(root) {
    const p = P.prof(); if (!p) return null;
    const recs = P.recs();
    const last = recs[recs.length - 1]; if (!last) return null;
    const days = ageDays(last.date), sex = p.sex;
    const box = el('div');
    const rows = [];
    [['weight', 'w', '体重'], ['height', 'h', '身高'], ['head', 'hc', '头围']].forEach(([kind, key, label]) => {
      const v = last[key]; if (!v) return;
      const e = Std.evaluate(kind, sex, days, v); if (!e) return;
      rows.push({ label, v, e });
    });
    if (!rows.length) return null;
    box.innerHTML = `<div class="sec"><h3>当前发育评估</h3><span class="sub">${esc(D.fmt(last.date, 'cn'))} · ${esc(D.ageText(days))}</span></div>
      <div class="stats">${rows.map((r) => `
        <div class="stat accent">
          <b>${r.v}<span style="font-size:11px;font-weight:400">${r.e.unit}</span></b>
          <span>${r.label} ${r.e.pctText}</span>
        </div>`).join('')}</div>
      <div class="card" style="margin-top:12px">
        ${rows.map((r) => `<div style="margin-bottom:10px">
          <div class="row"><b style="font-size:13.5px">${r.label}</b><span class="spacer"></span>
          <span class="badge ${r.e.band.k}">${esc(r.e.band.t)}</span></div>
          <div class="tiny muted" style="margin-top:4px;line-height:1.7">
            Z 值 ${r.e.z}（同龄中位数 ${r.e.median}${r.e.unit}，正常区间 ${r.e.p3}–${r.e.p97}）· ${esc(r.e.band.d)}
          </div></div>`).join('')}
        <div class="tiny muted">数据来源：${esc(rows[0].e.sourceName)}</div>
      </div>`;
    root.appendChild(box);
    return box;
  }

  /* ---------- 生长曲线 ---------- */
  function curveCard(root) {
    const p = P.prof(); if (!p) return;
    const recs = P.recs();
    if (recs.length < 1) return;
    const box = el('div');
    const kinds = [['weight', '体重'], ['height', '身高'], ['head', '头围']];
    let kind = 'weight';
    box.innerHTML = `<div class="sec"><h3>生长曲线</h3><span class="sub">WHO 百分位</span></div>
      <div class="seg" style="margin-bottom:10px">
        ${kinds.map((k, i) => `<button data-k="${k[0]}" class="${i === 0 ? 'on' : ''}">${k[1]}</button>`).join('')}
      </div>
      <div class="chart-box" id="gChart"></div>
      <div class="legend">
        <span><i style="background:var(--accent)"></i>P50 中位</span>
        <span><i style="background:var(--accent);opacity:.35"></i>P15–P85</span>
        <span><i style="background:var(--accent);opacity:.18"></i>P3–P97</span>
        <span><i style="background:var(--fg)"></i>宝宝实测</span>
      </div>`;
    root.appendChild(box);
    const draw = () => {
      const keyMap = { weight: 'w', height: 'h', head: 'hc' };
      const pts = recs.filter((r) => r[keyMap[kind]]).map((r) => [ageDays(r.date), r[keyMap[kind]]]);
      if (!pts.length) { box.querySelector('#gChart').innerHTML = `<div class="empty"><p>暂无该指标数据</p></div>`; return; }
      const maxD = Math.max.apply(null, pts.map((p2) => p2[0]));
      const to = Math.max(365, Math.min(1856, Math.ceil((maxD + 90) / 30) * 30));
      Charts.growth(box.querySelector('#gChart'), { kind, sex: p.sex, points: pts, from: 0, to, h: 220 });
    };
    draw();
    box.querySelectorAll('.seg button').forEach((b) => b.onclick = () => {
      box.querySelectorAll('.seg button').forEach((x) => x.classList.remove('on'));
      b.classList.add('on'); kind = b.dataset.k; draw();
    });
  }

  /* ---------- 疫苗 ---------- */
  function vacCard(root) {
    const p = P.prof(); if (!p) return;
    const done = P.vac();
    const months = ageDays() / 30.4375;
    const box = el('div');
    const draw = () => {
      const items = KB.VACCINES.map((v) => {
        const st = done[v.age] ? 'ok' : (v.age <= months ? 'warn' : '');
        return `<div class="item" data-age="${v.age}">
          <div class="it-main"><div class="it-t">${esc(v.label)}</div>
          <div class="it-s">${esc(v.items.join('、'))}</div></div>
          <span class="badge ${st}">${done[v.age] ? '已种' : (v.age <= months ? '待补种' : '未到')}</span>
        </div>`;
      }).join('');
      box.innerHTML = `<div class="sec"><h3>疫苗接种</h3><span class="sub">国家免疫规划 2021 版</span></div>
        <div class="list">${items}</div>
        <p class="tiny muted" style="margin-top:8px;line-height:1.7">点击条目可标记接种日期。具体程序以当地接种单位通知为准。</p>`;
      box.querySelectorAll('.item').forEach((it) => {
        it.onclick = async () => {
          const age = it.dataset.age;
          const v = KB.VACCINES.find((x) => String(x.age) === age);
          const val = await Modal.prompt(v.label + ' 接种日期', done[age] || D.today(), 'YYYY-MM-DD');
          if (val === null) return;
          if (!val) delete done[age]; else done[age] = val;
          P.setVac(done); draw();
        };
      });
    };
    draw();
    root.appendChild(box);
  }

  /* ---------- 完整报告 ---------- */
  function buildReport() {
    const p = P.prof(); if (!p) return null;
    const recs = P.recs(); if (!recs.length) return null;
    const last = recs[recs.length - 1], days = ageDays(last.date), sex = p.sex;
    const stage = D.stageOf(days);
    const months = days / 30.4375;

    // 指标评估
    const kinds = [['weight', 'w', '体重', 'weight-for-age'], ['height', 'h', '身高/身长', 'length-height-for-age'], ['head', 'hc', '头围', 'head-circumference-for-age']];
    const evals = [];
    kinds.forEach(([kind, key, label]) => {
      const v = last[key]; if (!v) return;
      const e = Std.evaluate(kind, sex, days, v);
      if (e) evals.push({ label, v, e });
    });
    // BMI
    let bmiE = null;
    if (last.h && last.w) {
      const bmi = last.w / Math.pow(last.h / 100, 2);
      bmiE = Std.evaluate('bmi', sex, days, Math.round(bmi * 10) / 10);
      bmiE && (bmiE.value = Math.round(bmi * 10) / 10);
    }

    // 对比表
    const table = `<table><tr><th>指标</th><th>实测</th><th>同龄中位(P50)</th><th>正常区间(P3–P97)</th><th>百分位</th><th>评价</th></tr>
      ${evals.map((x) => `<tr><td>${esc(x.label)}</td><td>${x.v}${esc(x.e.unit)}</td><td>${x.e.median}</td>
        <td>${x.e.p3} – ${x.e.p97}</td><td>${x.e.pctText}（Z ${x.e.z}）</td><td>${esc(x.e.band.t)}</td></tr>`).join('')}
      ${bmiE ? `<tr><td>BMI</td><td>${bmiE.value}</td><td>${bmiE.median}</td><td>${bmiE.p3} – ${bmiE.p97}</td><td>${bmiE.pctText}</td><td>${esc(bmiE.band.t)}</td></tr>` : ''}
    </table>`;

    // 生长速度（近 3 个月）
    let vel = '';
    if (recs.length >= 2) {
      const first = recs[0], span = D.days(first.date, last.date);
      if (span > 10) {
        const dw = last.w && first.w ? (last.w - first.w) : null;
        const dh = last.h && first.h ? (last.h - first.h) : null;
        vel = `<p>观察窗内（${esc(D.fmt(first.date))} 至 ${esc(D.fmt(last.date))}，共 ${span} 天）
          体重变化 ${dw == null ? '—' : (dw >= 0 ? '+' : '') + Math.round(dw * 1000) + ' g'}，
          身高变化 ${dh == null ? '—' : (dh >= 0 ? '+' : '') + Math.round(dh * 10) / 10 + ' cm'}。
          同期 WHO 中位参考增量约为：体重 ${Std.velocity('weight', sex, ageDays(first.date), span)} kg、
          身高 ${Std.velocity('height', sex, ageDays(first.date), span)} cm。</p>`;
      }
    }

    // 里程碑
    const ms = KB.MILESTONES.filter((m) => Math.abs(m.m - months) <= 2).pop() || KB.MILESTONES[0];
    const sleepNeed = KB.SLEEP_NEED.find((s) => {
      if (months < 3) return s.s === '0-3个月';
      if (months < 12) return s.s === '4-11个月';
      if (months < 24) return s.s === '1-2岁';
      if (months < 60) return s.s === '3-5岁';
      return s.s === '6-12岁';
    });

    // 阶段建议
    const guide = KB.STAGE_GUIDE.find((g) => g.key === stage) || KB.STAGE_GUIDE[0];
    const nextIdx = Math.min(KB.STAGE_GUIDE.length - 1, KB.STAGE_GUIDE.indexOf(guide) + 1);
    const nextG = KB.STAGE_GUIDE[nextIdx];

    // 睡眠评估
    let sleepTxt = '本次未记录睡眠时长。';
    if (last.sleep && sleepNeed) {
      sleepTxt = `本次记录 ${last.sleep} 小时/日，该月龄推荐区间为 ${sleepNeed.min}–${sleepNeed.max} 小时。` +
        (last.sleep < sleepNeed.min ? '低于推荐下限，建议提前就寝程序、减少睡前屏幕暴露。'
          : last.sleep > sleepNeed.max ? '高于推荐上限，若白天精神状态良好通常无需干预。'
            : '处于推荐区间内，保持规律作息即可。');
    }

    // 疫苗待办
    const done = P.vac();
    const pending = KB.VACCINES.filter((v) => v.age <= months && !done[v.age]);
    const vacTxt = pending.length
      ? `当前月龄（${Math.floor(months)} 个月）下，以下疫苗尚未标记接种：${pending.map((v) => v.label + '（' + v.items.join('、') + '）').join('；')}。请与接种单位核对补种安排。`
      : '截至当前月龄，国家免疫规划疫苗均已完成标记，请继续按程序接种后续剂次。';

    const refs = KB.refList(['who_std', 'cdc_growth', 'cn_wst423', 'who_breast', 'aap_sleep', 'cdc_milestone', 'cn_immune']);

    /* 图表转图片（供 PDF） */
    function chartImg(kind, from, to) {
      const tmp = el('div', { style: 'position:absolute;left:-9999px;width:340px' });
      document.body.appendChild(tmp);
      const keyMap = { weight: 'w', height: 'h', head: 'hc' };
      const pts = recs.filter((r) => r[keyMap[kind]]).map((r) => [ageDays(r.date), r[keyMap[kind]]]);
      let url = '';
      if (pts.length) {
        Charts.growth(tmp, { kind, sex, points: pts, from, to, h: 210 });
        const cv = tmp.querySelector('canvas');
        if (cv) url = cv.toDataURL('image/png');
      }
      tmp.remove();
      return url;
    }
    const maxD = ageDays(last.date);
    const toD = Math.max(365, Math.min(1856, Math.ceil((maxD + 90) / 30) * 30));
    const imgW = chartImg('weight', 0, toD), imgH = chartImg('height', 0, toD);

    const sections = [
      {
        title: '一、当前阶段发育评估', html: `
        <p><b>${esc(p.name || '宝宝')}</b>，${p.sex === 'f' ? '女' : '男'}，测量日期 ${esc(D.fmt(last.date, 'cn'))}，
        校正月龄 ${Math.round(months * 10) / 10} 个月（${esc(D.ageText(days))}），处于 <b>${esc(stage)}</b> 阶段。</p>
        ${table}
        ${vel}
        ${imgW ? `<h3>体重生长曲线</h3><img src="${imgW}" style="width:100%">` : ''}
        ${imgH ? `<h3>身高生长曲线</h3><img src="${imgH}" style="width:100%">` : ''}
        <h3>判读说明</h3>
        <ul>${evals.map((x) => `<li><b>${esc(x.label)}</b>：${esc(x.e.band.t)}。${esc(x.e.band.d)}</li>`).join('')}</ul>
        <p class="p-refs">判定规则依据 WHO 生长标准 Z 值分带（Z < -2 为低于正常范围，-2 ~ +2 为正常区间）与中国卫生行业标准 WS/T 423-2013。</p>`
      },
      {
        title: '二、与同龄儿童标准值对比', html: `
        <p>下列对照基于 ${esc(evals[0] ? evals[0].e.sourceName : 'WHO 生长标准')} 的同年龄、同性别儿童参考人群（健康、足月、母乳喂养为主的多中心样本）。</p>
        ${table}
        <h3>发育里程碑参考（${esc(ms.m)} 月龄）</h3>
        <ul>
          <li><b>大运动</b>：${esc(ms.gross)}</li>
          <li><b>精细运动</b>：${esc(ms.fine)}</li>
          <li><b>语言</b>：${esc(ms.lang)}</li>
          <li><b>社会性</b>：${esc(ms.social)}</li>
        </ul>
        <p class="p-refs">里程碑为群体统计的参考窗口，提前或延后 1–2 个月多属正常波动；若多个能区同时明显落后，建议到儿童保健科做标准化发育筛查。</p>`
      },
      {
        title: '三、下一阶段抚养建议', html: `
        <h3>当前阶段（${esc(guide.key)}）</h3>
        <ul>
          <li><b>喂养</b>：${esc(guide.feed)}</li>
          <li><b>睡眠</b>：${esc(guide.sleep)}</li>
          <li><b>早教</b>：${esc(guide.early)}</li>
          <li><b>运动</b>：${esc(guide.move)}</li>
        </ul>
        <p><b>睡眠专项：</b>${esc(sleepTxt)}</p>
        <h3>前瞻：下一阶段（${esc(nextG.key)}）</h3>
        <ul>
          <li><b>喂养</b>：${esc(nextG.feed)}</li>
          <li><b>早教</b>：${esc(nextG.early)}</li>
          <li><b>运动</b>：${esc(nextG.move)}</li>
        </ul>
        <h3>疫苗接种</h3>
        <p>${esc(vacTxt)}</p>`
      }
    ];

    return {
      title: `${p.name || '宝宝'}成长发育报告`,
      subtitle: `${D.fmt(last.date, 'cn')} · ${D.ageText(days)} · ${stage}`,
      meta: [`性别：${p.sex === 'f' ? '女' : '男'}`, `出生日期：${D.fmt(p.birth, 'cn')}`, `评估标准：${evals[0] ? evals[0].e.sourceName : 'WHO'}`, `记录条数：${recs.length}`],
      sections, refs,
      plainText: sections.map((s) => s.title + '\n' + s.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')).join('\n\n')
    };
  }

  function reportView(ctx) {
    const rep = buildReport();
    if (!rep) { ctx.root.innerHTML = `<div class="empty"><p>请先建立档案并至少记录一次数据</p></div>`; return; }
    ctx.root.innerHTML = `<div class="report">${rep.sections.map((s) => `<h4>${esc(s.title)}</h4>${s.html}`).join('')}</div>
      <div class="refs"><h4>参考来源</h4><ol>${rep.refs.map((r) => `<li>${esc(r.n)}　<a href="${esc(r.u)}" target="_blank">${esc(r.u)}</a></li>`).join('')}</ol></div>
      <div class="btn-row" style="margin-top:18px">
        <button class="btn primary" id="toPdf">导出 PDF</button>
        <button class="btn" id="toShare">分享</button>
      </div>`;
    ctx.root.querySelector('#toPdf').onclick = () => {
      Exp.pdf(Exp.reportHtml(rep), { title: rep.title });
    };
    ctx.root.querySelector('#toShare').onclick = () => {
      Exp.panel({
        title: '分享成长报告', desc: '可分享为 PDF 或文字摘要',
        text: rep.title + '\n' + rep.plainText.slice(0, 1200),
        name: rep.title + '.txt',
        onPdf: () => Exp.pdf(Exp.reportHtml(rep), { title: rep.title })
      });
    };
  }

  /* ---------- 模块注册 ---------- */
  App.register('daughter', {
    id: 'growth', rn: 'd.growth', title: '成长数据', icon: 'chart',
    desc: '身高体重头围记录 · WHO/CDC 百分位评估 · 成长报告导出 PDF',
    open(ctx) {
      const body = el('div', { class: 'stack' });
      ctx.root.appendChild(body);
      const redraw = () => {
        body.innerHTML = '';
        const pc = profileCard(body, redraw);
        if (!P.prof()) return;
        evalCard(body);
        curveCard(body);
        const seg = el('div', { class: 'seg' });
        seg.innerHTML = `<button class="on" data-v="rec">记录</button><button data-v="vac">疫苗</button><button data-v="rep">报告</button>`;
        body.appendChild(seg);
        const pan = el('div', { style: 'margin-top:12px' });
        body.appendChild(pan);
        const show = (v) => {
          seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
          pan.innerHTML = '';
          if (v === 'rec') { formCard(pan, redraw); listCard(pan, redraw); }
          if (v === 'vac') vacCard(pan);
          if (v === 'rep') reportView({ root: pan });
        };
        seg.querySelectorAll('button').forEach((b) => b.onclick = () => { Haptics.tap(); show(b.dataset.v); });
        show('rec');
        void pc;
      };
      redraw();
    }
  });

  window.DaughterData = { P, buildReport, parseVoice, ageDays };
})();
