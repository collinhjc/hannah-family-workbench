/* ============================================================
   bingo-finance.js · 家庭财务管家（本地加密存储 · 图表 · 环比同比 · 建议）
   数据仅存本机，启用 AES-GCM 加密（https/localhost 环境）
   ============================================================ */
(function () {
  const DEF_CATS = {
    out: ['餐饮', '居住', '交通', '教育', '医疗', '娱乐', '人情往来', '其他'],
    in: ['工资收入', '投资收益', '其他收入']
  };
  const cats = () => Store.get('b.cats', DEF_CATS);
  const setCats = (v) => Store.set('b.cats', v);

  async function load() {
    const raw = Store.get('b.fin', null);
    if (!raw) return [];
    if (raw.plain != null) return raw.plain;
    const s = await Secure.decrypt(raw);
    try { return s ? JSON.parse(s) : []; } catch (e) { return []; }
  }
  async function saveAll(list) {
    if (Secure.available()) Store.set('b.fin', await Secure.encrypt(JSON.stringify(list)));
    else Store.set('b.fin', { plain: list });
  }
  const inMonth = (d, key) => D.monthKey(d) === key;
  const sum = (a) => a.reduce((s, x) => s + x, 0);

  /* ---------- 语音解析 ---------- */
  const KW = {
    out: [['餐饮', ['菜', '饭', '吃', '外卖', '超市', '水果', '牛奶', '零食']],
    ['居住', ['房租', '水电', '物业', '燃气', '房贷', '房租']],
    ['交通', ['打车', '地铁', '公交', '加油', '停车', '高铁', '机票']],
    ['教育', ['学费', '书', '课', '幼儿园', '培训', '文具']],
    ['医疗', ['药', '医院', '挂号', '疫苗', '体检', '看病']],
    ['娱乐', ['电影', '玩', '门票', '游戏', '旅行', '酒店']],
    ['人情往来', ['红包', '礼', '送礼', '请客', '份子']],
    ['其他', []]],
    in: [['工资收入', ['工资', '发工资', '薪资', '奖金']],
    ['投资收益', ['收益', '分红', '利息', '基金', '股票']],
    ['其他收入', ['收入', '报销', '退回']]]
  };
  function parseVoice(t) {
    const m = t.match(/(\d+(?:\.\d+)?)/);
    if (!m) return null;
    const amount = parseFloat(m[1]);
    const isIn = /收入|工资|发了|奖金|收益|报销/.test(t);
    const type = isIn ? 'in' : 'out';
    let cat = (isIn ? DEF_CATS.in : DEF_CATS.out).slice(-1)[0];
    for (const [c, ks] of KW[type]) { if (ks.some((k) => t.indexOf(k) >= 0)) { cat = c; break; } }
    return { amount, type, cat, note: t };
  }

  /* ---------- 模块 ---------- */
  function home(ctx) {
    const wrap = el('div', { class: 'stack' });
    ctx.root.appendChild(wrap);
    wrap.innerHTML = `<div class="loading"><span class="spin"></span>读取本地账本…</div>`;

    load().then((recs) => {
      wrap.innerHTML = '';
      let mode = 'month'; // month | quarter | year
      let cur = D.monthKey(new Date());

      /* 顶部：加密状态 + 周期切换 */
      const head = el('div', { class: 'card' });
      head.innerHTML = `
        <div class="row" style="margin-bottom:10px">
          <b style="font-size:15px">家庭账本</b><span class="spacer"></span>
          <span class="badge ${Secure.available() ? 'ok' : 'warn'}">${Secure.available() ? 'AES-GCM 已加密' : '明文存储'}</span>
        </div>
        <div class="seg" id="md">
          <button class="on" data-m="month">月</button><button data-m="quarter">季</button><button data-m="year">年</button>
        </div>
        <div class="row" style="margin-top:12px;gap:6px">
          <button class="btn sm ghost" id="prev">‹</button>
          <input class="input" id="per" value="${cur}" style="text-align:center">
          <button class="btn sm ghost" id="next">›</button>
        </div>`;
      wrap.appendChild(head);

      const statsBox = el('div');
      wrap.appendChild(statsBox);
      const chartBox = el('div');
      wrap.appendChild(chartBox);
      const formBox = el('div');
      wrap.appendChild(formBox);
      const advBox = el('div');
      wrap.appendChild(advBox);
      const listBox = el('div');
      wrap.appendChild(listBox);

      function periodKeys() {
        if (mode === 'month') return [cur];
        if (mode === 'quarter') {
          const [y, m] = cur.split('-').map(Number);
          const q = Math.floor((m - 1) / 3) * 3 + 1;
          return [0, 1, 2].map((i) => `${y}-${String(q + i).padStart(2, '0')}`);
        }
        const y = cur.split('-')[0];
        return Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`);
      }
      const shift = (n) => {
        const [y, m] = cur.split('-').map(Number);
        if (mode === 'month') { const d = new Date(y, m - 1 + n, 1); cur = D.monthKey(d); }
        else if (mode === 'quarter') { const d = new Date(y, m - 1 + n * 3, 1); cur = D.monthKey(d); }
        else { cur = (y + n) + '-01'; }
        head.querySelector('#per').value = cur;
        render();
      };
      head.querySelector('#prev').onclick = () => shift(-1);
      head.querySelector('#next').onclick = () => shift(1);
      head.querySelector('#per').onchange = (e) => { cur = e.target.value || cur; render(); };
      head.querySelectorAll('#md button').forEach((b) => b.onclick = () => {
        head.querySelectorAll('#md button').forEach((x) => x.classList.remove('on'));
        b.classList.add('on'); mode = b.dataset.m; render();
      });

      /* 表单 */
      function drawForm() {
        const c = cats();
        formBox.innerHTML = '';
        const card = el('div', { class: 'card' });
        card.innerHTML = `
          <div class="row" style="margin-bottom:10px"><b style="font-size:15px">记一笔</b>
            <span class="spacer"></span><button class="btn sm ghost" id="vb">${Icons.mic} 语音</button></div>
          <div class="seg" id="ty" style="margin-bottom:12px">
            <button class="on" data-t="out">支出</button><button data-t="in">收入</button>
          </div>
          <div class="field-2">
            <div class="field"><label>金额(元)</label><input class="input" type="number" step="0.01" id="amt" inputmode="decimal"></div>
            <div class="field"><label>日期</label><input class="input" type="date" id="dt" value="${D.today()}"></div>
          </div>
          <div class="field"><label>分类</label><div class="chips" id="ct"></div>
            <button class="btn sm ghost" id="mcat" style="margin-top:8px">管理分类</button></div>
          <div class="field"><label>备注</label><input class="input" id="nt" placeholder="如：周末超市采购"></div>
          <button class="btn primary block" id="sv">保存</button>`;
        formBox.appendChild(card);
        let type = 'out', cat = c.out[0];
        const drawCats = () => {
          const list = type === 'out' ? c.out : c.in;
          if (list.indexOf(cat) < 0) cat = list[0];
          card.querySelector('#ct').innerHTML = list.map((x) => `<button class="chip mini${x === cat ? ' on' : ''}" data-c="${esc(x)}">${esc(x)}</button>`).join('');
          card.querySelectorAll('#ct .chip').forEach((b) => b.onclick = () => { cat = b.dataset.c; drawCats(); });
        };
        drawCats();
        card.querySelectorAll('#ty button').forEach((b) => b.onclick = () => {
          card.querySelectorAll('#ty button').forEach((x) => x.classList.remove('on'));
          b.classList.add('on'); type = b.dataset.t; drawCats();
        });
        const vb = card.querySelector('#vb');
        if (!Voice.supported()) vb.classList.add('hidden');
        let vr = null;
        vb.onclick = () => {
          if (vr) { vr.stop(); vr = null; vb.classList.remove('rec'); return; }
          vb.classList.add('rec'); toast('请说：今天买菜花了58块');
          vr = Voice.listen((t, interim, fin, err) => {
            if (err) { toast('识别失败：' + err); vb.classList.remove('rec'); vr = null; return; }
            if (interim) return;
            const o = parseVoice(fin || t || '');
            vb.classList.remove('rec'); vr = null;
            if (!o) { toast('未识别到金额'); return; }
            card.querySelector('#amt').value = o.amount;
            card.querySelector('#nt').value = o.note;
            card.querySelectorAll('#ty button').forEach((x) => x.classList.toggle('on', x.dataset.t === o.type));
            type = o.type; cat = o.cat; drawCats();
            toast('已识别：' + o.amount + ' 元 · ' + o.cat);
          });
        };
        card.querySelector('#sv').onclick = async () => {
          const a = parseFloat(card.querySelector('#amt').value);
          if (!a || a <= 0) { toast('请输入金额'); return; }
          recs.push({
            id: uid(), type, cat, amount: Math.round(a * 100) / 100,
            date: card.querySelector('#dt').value || D.today(), note: card.querySelector('#nt').value.trim()
          });
          recs.sort((x, y) => (x.date < y.date ? 1 : -1));
          await saveAll(recs); Haptics.ok(); toast('已记一笔');
          card.querySelector('#amt').value = ''; card.querySelector('#nt').value = '';
          render();
        };
        card.querySelector('#mcat').onclick = () => catManager(() => { drawForm(); render(); });
      }

      /* 分类管理 */
      function catManager(onDone) {
        const c = cats();
        const body = el('div', { class: 'stack' });
        const draw = () => {
          body.innerHTML = `
            <div class="field"><label>支出分类</label>
              <div class="chips">${c.out.map((x, i) => `<span class="chip on" data-o="${i}">${esc(x)} <b data-x="o:${i}" style="margin-left:4px;opacity:.6">×</b></span>`).join('')}</div>
              <div class="row" style="margin-top:8px;gap:8px"><input class="input" id="no" placeholder="新增支出分类">
              <button class="btn sm" id="ao">添加</button></div>
            </div>
            <div class="field"><label>收入分类</label>
              <div class="chips">${c.in.map((x, i) => `<span class="chip on" data-i="${i}">${esc(x)} <b data-x="i:${i}" style="margin-left:4px;opacity:.6">×</b></span>`).join('')}</div>
              <div class="row" style="margin-top:8px;gap:8px"><input class="input" id="ni" placeholder="新增收入分类">
              <button class="btn sm" id="ai">添加</button></div>
            </div>
            <button class="btn primary block" id="ok">完成</button>`;
          body.querySelectorAll('[data-x]').forEach((b) => b.onclick = () => {
            const [t, i] = b.dataset.x.split(':');
            (t === 'o' ? c.out : c.in).splice(parseInt(i, 10), 1);
            setCats(c); draw();
          });
          body.querySelector('#ao').onclick = () => { const v = body.querySelector('#no').value.trim(); if (v) { c.out.push(v); setCats(c); draw(); } };
          body.querySelector('#ai').onclick = () => { const v = body.querySelector('#ni').value.trim(); if (v) { c.in.push(v); setCats(c); draw(); } };
          body.querySelector('#ok').onclick = () => { s.close(); onDone && onDone(); };
        };
        const s = Sheet.open({ title: '分类管理', body });
        draw();
      }

      /* 渲染 */
      function render() {
        const keys = periodKeys();
        const curRecs = recs.filter((r) => keys.indexOf(D.monthKey(r.date)) >= 0);
        const income = sum(curRecs.filter((r) => r.type === 'in').map((r) => r.amount));
        const expense = sum(curRecs.filter((r) => r.type === 'out').map((r) => r.amount));
        const bal = income - expense;
        const label = mode === 'month' ? cur : mode === 'quarter' ? cur.split('-')[0] + '年 第' + (Math.floor((parseInt(cur.split('-')[1], 10) - 1) / 3) + 1) + '季度' : cur.split('-')[0] + '年';

        statsBox.innerHTML = `<div class="stats">
          <div class="stat neg"><b>${money(income)}</b><span>总收入</span></div>
          <div class="stat pos"><b>${money(expense)}</b><span>总支出</span></div>
          <div class="stat ${bal >= 0 ? 'neg' : 'pos'}"><b>${money(bal)}</b><span>${bal >= 0 ? '结余' : '超支'}</span></div>
        </div>
        <div class="tiny muted center" style="margin-top:6px">${esc(label)} · 共 ${curRecs.length} 笔</div>`;

        /* 图表 */
        chartBox.innerHTML = `<div class="sec"><h3>支出结构</h3><span class="sub">分类占比</span></div>
          <div class="chart-box" id="pie"></div>
          <div class="sec"><h3>收支对比</h3><span class="sub">近 6 个月</span></div>
          <div class="chart-box" id="bar"></div>
          <div class="legend"><span><i style="background:var(--c1)"></i>支出</span><span><i style="background:var(--c4)"></i>收入</span></div>`;
        const byCat = {};
        curRecs.filter((r) => r.type === 'out').forEach((r) => byCat[r.cat] = (byCat[r.cat] || 0) + r.amount);
        const pieItems = Object.keys(byCat).map((k) => ({ label: k, value: byCat[k] })).sort((a, b) => b.value - a.value);
        if (pieItems.length) Charts.pie(chartBox.querySelector('#pie'), {
          items: pieItems, center: money(expense), sub: '总支出'
        });
        else chartBox.querySelector('#pie').innerHTML = `<div class="empty"><p>本期暂无支出</p></div>`;

        const months = [];
        for (let i = 5; i >= 0; i--) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); months.push(D.monthKey(d)); }
        const outs = months.map((m) => sum(recs.filter((r) => r.type === 'out' && D.monthKey(r.date) === m).map((r) => r.amount)));
        const ins = months.map((m) => sum(recs.filter((r) => r.type === 'in' && D.monthKey(r.date) === m).map((r) => r.amount)));
        Charts.bars(chartBox.querySelector('#bar'), {
          labels: months.map((m) => m.split('-')[1] + '月'),
          series: [{ data: outs }, { data: ins }], h: 190
        });

        /* 建议 */
        advBox.innerHTML = '';
        const adv = advice(recs, cur, mode);
        const ac = el('div', { class: 'card' });
        ac.innerHTML = `<b style="font-size:15px">财务建议</b>
          <div class="report" style="margin-top:10px">${adv.map((s) => `<h4>${esc(s.t)}</h4><p>${esc(s.d)}</p>`).join('')}</div>
          <button class="btn primary block" id="rpt" style="margin-top:12px">导出财务报表 PDF</button>`;
        advBox.appendChild(ac);
        ac.querySelector('#rpt').onclick = () => exportReport(recs, keys, label, income, expense, bal, byCat, adv);

        /* 流水 */
        const list = curRecs.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
        listBox.innerHTML = `<div class="sec"><h3>流水明细</h3><span class="sub">${list.length} 笔 · 点击可编辑</span></div>`;
        if (!list.length) listBox.innerHTML += `<div class="empty"><p>本期还没有记录</p></div>`;
        else {
          const ul = el('div', { class: 'list' });
          list.forEach((r) => {
            const it = el('div', { class: 'item' });
            it.innerHTML = `<div class="it-main">
                <div class="it-t">${esc(r.cat)} <span class="tiny muted">· ${esc(D.fmt(r.date, 'md'))}</span></div>
                ${r.note ? `<div class="it-s ellip">${esc(r.note)}</div>` : ''}
              </div>
              <div class="it-v ${r.type === 'in' ? 'amt-in' : 'amt-out'}">${r.type === 'in' ? '+' : '-'}${esc(money(r.amount))}</div>
              <button class="it-x">×</button>`;
            it.onclick = (e) => { if (e.target.classList.contains('it-x')) return; editRec(r); };
            it.querySelector('.it-x').onclick = async (e) => {
              e.stopPropagation();
              if (await Modal.confirm('删除这笔记录？', '确认', '删除')) {
                recs = recs.filter((x) => x.id !== r.id); await saveAll(recs); render();
              }
            };
            ul.appendChild(it);
          });
          listBox.appendChild(ul);
        }
      }

      function editRec(r) {
        const c = cats();
        const body = el('div', { class: 'stack' });
        body.innerHTML = `
          <div class="seg" id="ty"><button class="${r.type === 'out' ? 'on' : ''}" data-t="out">支出</button>
            <button class="${r.type === 'in' ? 'on' : ''}" data-t="in">收入</button></div>
          <div class="field"><label>金额</label><input class="input" type="number" step="0.01" id="a" value="${r.amount}"></div>
          <div class="field"><label>日期</label><input class="input" type="date" id="d" value="${r.date}"></div>
          <div class="field"><label>分类</label><div class="chips" id="c"></div></div>
          <div class="field"><label>备注</label><input class="input" id="n" value="${esc(r.note)}"></div>
          <button class="btn primary block" id="ok">保存修改</button>
          <button class="btn danger block" id="del">删除</button>`;
        const s = Sheet.open({ title: '编辑记录', body });
        let type = r.type, cat = r.cat;
        const drawCats = () => {
          const list = type === 'out' ? c.out : c.in;
          if (list.indexOf(cat) < 0) cat = list[0];
          body.querySelector('#c').innerHTML = list.map((x) => `<button class="chip mini${x === cat ? ' on' : ''}" data-c="${esc(x)}">${esc(x)}</button>`).join('');
          body.querySelectorAll('#c .chip').forEach((b) => b.onclick = () => { cat = b.dataset.c; drawCats(); });
        };
        drawCats();
        body.querySelectorAll('#ty button').forEach((b) => b.onclick = () => {
          body.querySelectorAll('#ty button').forEach((x) => x.classList.remove('on'));
          b.classList.add('on'); type = b.dataset.t; drawCats();
        });
        body.querySelector('#ok').onclick = async () => {
          r.amount = parseFloat(body.querySelector('#a').value) || r.amount;
          r.date = body.querySelector('#d').value || r.date;
          r.note = body.querySelector('#n').value.trim();
          r.type = type; r.cat = cat;
          recs.sort((x, y) => (x.date < y.date ? 1 : -1));
          await saveAll(recs); s.close(); render();
        };
        body.querySelector('#del').onclick = async () => {
          if (await Modal.confirm('删除这笔记录？', '确认', '删除')) {
            recs = recs.filter((x) => x.id !== r.id); await saveAll(recs); s.close(); render();
          }
        };
      }

      drawForm();
      render();
    });
  }

  /* ---------- 建议生成 ---------- */
  function advice(recs, curKey, mode) {
    const out = [];
    const [y, m] = curKey.split('-').map(Number);
    const prevKey = (() => { const d = new Date(y, m - 2, 1); return D.monthKey(d); })();
    const lastYearKey = `${y - 1}-${String(m).padStart(2, '0')}`;
    const curOut = recs.filter((r) => r.type === 'out' && D.monthKey(r.date) === curKey);
    const curIn = recs.filter((r) => r.type === 'in' && D.monthKey(r.date) === curKey);
    const totOut = sum(curOut.map((r) => r.amount));
    const totIn = sum(curIn.map((r) => r.amount));

    if (!recs.length) {
      return [{ t: '数据不足', d: '目前还没有记录。建议先连续记录 1-2 个月的收支，系统即可给出量化建议。' }];
    }

    // 主要开支
    const byCat = {};
    curOut.forEach((r) => byCat[r.cat] = (byCat[r.cat] || 0) + r.amount);
    const top = Object.keys(byCat).map((k) => ({ k, v: byCat[k] })).sort((a, b) => b.v - a.v);
    if (top.length) {
      const pct = Math.round(top[0].v / (totOut || 1) * 100);
      out.push({
        t: '主要开支项',
        d: `本期支出最大项为「${top[0].k}」，共 ${money(top[0].v)} 元，占总支出 ${pct}%。` +
          (top[1] ? `其次为「${top[1].k}」${money(top[1].v)} 元（${Math.round(top[1].v / (totOut || 1) * 100)}%）。` : '')
      });
    }

    // 环比
    const pOut = sum(recs.filter((r) => r.type === 'out' && D.monthKey(r.date) === prevKey).map((r) => r.amount));
    if (pOut > 0) {
      const diff = totOut - pOut, rate = Math.round(diff / pOut * 1000) / 10;
      out.push({
        t: '环比（与上月对比）',
        d: `本月支出 ${money(totOut)} 元，上月 ${money(pOut)} 元，${diff >= 0 ? '增加' : '减少'} ${money(Math.abs(diff))} 元（${rate >= 0 ? '+' : ''}${rate}%）。` +
          (rate > 20 ? '增幅超过 20%，建议核查是否为一次性大额支出；若是，下月应自然回落。'
            : rate < -10 ? '支出控制有效，可将结余转为储蓄。' : '支出基本稳定。')
      });
    }
    // 同比
    const lyOut = sum(recs.filter((r) => r.type === 'out' && D.monthKey(r.date) === lastYearKey).map((r) => r.amount));
    if (lyOut > 0) {
      const rate = Math.round((totOut - lyOut) / lyOut * 1000) / 10;
      out.push({ t: '同比（与去年同期对比）', d: `去年同期支出 ${money(lyOut)} 元，本期 ${money(totOut)} 元，变化 ${rate >= 0 ? '+' : ''}${rate}%。` });
    }

    // 短期（下月）
    if (top.length && totOut > 0) {
      const target = Math.round(top[0].v * 0.88);
      out.push({
        t: '短期（未来 1 个月）',
        d: `建议将「${top[0].k}」控制在 ${money(target)} 元以内（较本期下调约 12%），其余类别保持不变，预计可多结余 ${money(top[0].v * 0.12)} 元。`
      });
    }
    // 中期（半年）
    const months = [];
    for (let i = 5; i >= 0; i--) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); months.push(D.monthKey(d)); }
    const avgOut = sum(months.map((k) => sum(recs.filter((r) => r.type === 'out' && D.monthKey(r.date) === k).map((r) => r.amount)))) / 6;
    const avgIn = sum(months.map((k) => sum(recs.filter((r) => r.type === 'in' && D.monthKey(r.date) === k).map((r) => r.amount)))) / 6;
    const avgBal = avgIn - avgOut;
    if (avgOut > 0) {
      const emergency = Math.round(avgOut * 3);
      const needMonths = avgBal > 0 ? Math.ceil(emergency / avgBal) : null;
      out.push({
        t: '中期（未来 6 个月）',
        d: `近 6 个月月均支出 ${money(avgOut)} 元、月均收入 ${money(avgIn)} 元、月均结余 ${money(avgBal)} 元。
            建议以 3 个月固定支出（${money(emergency)} 元）作为应急金第一阶段目标；
            ${avgBal > 0 ? `按当前结余速度约需 ${needMonths} 个月达成，可设为每月自动转入 ${money(Math.round(emergency / Math.max(1, needMonths)))} 元。`
          : '当前月均处于净流出状态，建议优先压缩可变支出（餐饮、娱乐、人情往来）而非取消刚需。'}`
      });
    }
    // 长期（一年）
    if (avgIn > 0) {
      const rate = Math.round(avgBal / avgIn * 1000) / 10;
      out.push({
        t: '长期（未来 1 年）',
        d: `当前结余率约 ${rate}%。参考家庭理财的常见经验区间，若结余率低于 10%，优先补足应急金；
            10%-30% 之间可在应急金达标后按 50% 指数基金 / 30% 稳健固收 / 20% 灵活现金 的比例配置；
            高于 30% 则建议明确中长期目标（教育金、改善住房、养老）并分别设立账户。
            ${rate < 10 ? '你目前结余率偏低，第一步目标设为提升至 10%（即每月多结余 ' + money(Math.max(0, avgIn * 0.1 - avgBal)) + ' 元）。' : ''}`
      });
      out.push({
        t: '提示',
        d: '以上为基于你本地数据的量化推演，不构成投资建议。涉及具体金融产品的选择，请咨询持牌顾问。'
      });
    }
    return out;
  }

  /* ---------- 导出报表 ---------- */
  function exportReport(recs, keys, label, income, expense, bal, byCat, adv) {
    const list = recs.filter((r) => keys.indexOf(D.monthKey(r.date)) >= 0)
      .sort((a, b) => (a.date < b.date ? 1 : -1));
    const rows = list.map((r) => `<tr><td>${esc(D.fmt(r.date))}</td><td>${esc(r.cat)}</td>
      <td>${esc(r.note || '')}</td><td style="text-align:right">${r.type === 'in' ? '+' : '-'}${esc(money(r.amount))}</td></tr>`).join('');
    const catRows = Object.keys(byCat).sort((a, b) => byCat[b] - byCat[a])
      .map((k) => `<tr><td>${esc(k)}</td><td>${esc(money(byCat[k]))}</td>
        <td>${Math.round(byCat[k] / (expense || 1) * 100)}%</td></tr>`).join('');
    Exp.pdf(Exp.reportHtml({
      title: '家庭财务报告',
      subtitle: label,
      meta: [`总收入 ${money(income)} 元`, `总支出 ${money(expense)} 元`, `结余 ${money(bal)} 元`, `记录 ${list.length} 笔`],
      sections: [
        { title: '一、收支概览', html: `<table><tr><th>项目</th><th>金额（元）</th></tr>
          <tr><td>总收入</td><td>${esc(money(income))}</td></tr>
          <tr><td>总支出</td><td>${esc(money(expense))}</td></tr>
          <tr><td>结余</td><td>${esc(money(bal))}</td></tr></table>` },
        { title: '二、支出结构', html: `<table><tr><th>分类</th><th>金额</th><th>占比</th></tr>${catRows}</table>` },
        { title: '三、财务建议', html: adv.map((a) => `<h3>${esc(a.t)}</h3><p>${esc(a.d)}</p>`).join('') },
        { title: '四、流水明细', html: `<table><tr><th>日期</th><th>分类</th><th>备注</th><th>金额</th></tr>${rows}</table>` }
      ]
    }), { title: '家庭财务报告-' + label });
  }

  App.register('bingo', {
    id: 'finance', rn: 'b.finance', title: '家庭财务管家', icon: 'wallet',
    desc: '收支流水 · 分类可自定义 · 饼图柱状图 · 环比同比 · 量化建议',
    open: home
  });

  window.BingoFinance = { advice, parseVoice };
})();
