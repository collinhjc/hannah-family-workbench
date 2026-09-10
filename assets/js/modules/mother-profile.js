/* ============================================================
   mother-profile.js · 个人背景设定（进入「母亲」栏目的必经入口）
   输出：中西合参的心理画像，作为后续所有建议的基调
   ============================================================ */
(function () {
  const KEY = 'm.profile';

  function get() { return Store.get(KEY, null); }
  function save(p) { Store.set(KEY, Object.assign({ at: D.fmt(new Date(), 'time') }, p)); bus.emit('mother:profile', p); }

  /* ---------- 计算画像 ---------- */
  function analyze(a) {
    const g = (k, def) => (a[k] == null ? def : a[k]);
    const support = g('support', 2);
    const emo = g('emotion', 2);
    const stressArr = g('stress', []);
    const stressCount = stressArr.length;
    const pp = g('postpartum', 1);
    const sleep = g('sleep', 2);
    const couple = g('couple', 2);
    const money = g('money', 2);
    const social = g('social', 2);
    const meTime = g('meTime', 2);
    const perfect = g('perfect', 2);
    const askHelp = g('askHelp', 1);
    const history = g('history', 1);
    const spirit = g('spirit', 1);
    const symptoms = g('symptoms', []);

    let raw = 0;
    raw += (3 - support) * 2;
    raw += (3 - emo) * 2;
    raw += stressCount;
    raw += (pp <= 1) ? 2 : 0;
    raw += (3 - sleep);
    raw += (3 - couple) * 1.5;
    raw += (3 - money);
    raw += (3 - social) * 0.5;
    raw += (3 - meTime);
    raw += (3 - perfect);
    raw -= askHelp * 2;
    raw -= spirit * 1.5;
    if (history === 0) raw += 3;
    raw = Math.max(0, Math.round(raw));
    const level = raw <= 9 ? '低' : raw <= 18 ? '中' : '高';

    const supportTxt = ['基本独自承担', '主要靠自己', '伴侣支持较好', '伴侣与长辈共同支持'][support] || '—';
    const emoTxt = ['持续低落', '经常低落或烦躁', '疲惫但能撑住', '总体平和'][emo] || '—';
    const ppTxt = ['孕晚期/临产', '0-3个月', '3-6个月', '6-12个月', '1-3岁', '3岁以上'][pp] || '—';
    const workTxt = ['暂时全职带娃', '休假中，计划回归', '已恢复工作'][g('work', 0)] || '—';
    const charTxt = { action: '行动型：遇事先想办法解决', talk: '倾诉型：说出来才舒服', think: '内省型：想清楚再行动', avoid: '缓冲型：先放一放再处理' }[a.character] || '—';
    const sleepTxt = ['严重缺觉', '经常睡不够', '睡得浅但能恢复', '基本充足'][sleep];
    const coupleTxt = ['冷淡或冲突频繁', '常因育儿争执', '总体还好偶有摩擦', '亲密能互相支持'][couple];
    const moneyTxt = ['压力很大', '比较明显', '有一点但可控', '基本无压力'][money];
    const perfectTxt = ['几乎总是自责', '经常', '偶尔', '很少能接纳不完美'][perfect];
    const philo = a.philo || 'western';
    const philoObj = KB.PHILO[philo] ? { k: philo, ...KB.PHILO[philo] } : { k: 'western', n: '循证行动取向', d: '以可验证的小步骤推动改变。' };

    /* 西方心理学解读 */
    const west = [];
    west.push({ t: KB.THEORY.sdt.n, d: `自主性：${workTxt}，${a.work === 0 ? '职业身份暂时让位，建议保留一项与育儿无关的角色活动，维持自主感' : '职场身份仍在，注意与母职之间的角色切换边界'}；胜任感：${emo >= 3 ? '整体自我评价稳定' : '自我评价易受情绪影响，建议用可见的小目标重建胜任体验'}；关系联结：${supportTxt}，${support >= 2 ? '这是重要保护因素，继续维护' : '这是当前最需补强的一环'}。`, r: KB.THEORY.sdt.r });
    west.push({ t: KB.THEORY.stress.n, d: `初级评估：压力源 ${stressCount} 项${stressCount >= 3 ? '（多重叠加，知觉压力偏高）' : '（相对集中）'}；次级评估：可用资源评级为 ${supportTxt}。叠加脆弱点还包括睡眠（${sleepTxt}）、关系（${coupleTxt}）、经济（${moneyTxt}）。干预重点在${support >= 2 ? '重构对事件的评估' : '增加外部资源（明确请求、外包可替代事务）'}。`, r: KB.THEORY.stress.r });
    if (emo <= 1) west.push({ t: KB.THEORY.cbt.n, d: '情绪底色偏低，建议记录自动化负性想法（如"我不是好妈妈"），检验证据后写出平衡替代句；若低落持续两周以上并伴失眠、兴趣丧失，请及时寻求专业评估。', r: KB.THEORY.cbt.r });
    if (perfect <= 1) west.push({ t: '自我关怀与完美主义', d: `你常感到"做得不够好"(${perfectTxt})。自我关怀要求"用对待好友的方式对待自己"——把"应该怎样"换成"今天已经做到了什么"，能显著降低内耗。`, r: KB.THEORY.selfCompassion.r });
    west.push({ t: KB.THEORY.selfCompassion.n, d: `你的应对风格${charTxt.slice(charTxt.indexOf('：'))}。${askHelp === 0 ? '你不太容易开口求助，但主动求助恰恰是恢复最快的杠杆——可以先从"具体、可执行"的小请求开始。' : '你愿意求助，这是很好的资源利用能力，请继续保持。'}`, r: KB.THEORY.selfCompassion.r });
    if (couple <= 1) west.push({ t: '亲密关系（戈特曼研究）', d: `关系质量当前偏弱（${coupleTxt}）。决定关系走向的是"修复能力"而非争吵频率——每天 20 秒拥抱、每周一次二人时间，是低成本高收益的存款。`, r: KB.REF.gottman });
    if (social <= 1) west.push({ t: '社会支持（缓冲层）', d: `社交支持偏薄，孤立会显著放大压力。哪怕每周一次朋友通话、加入一个妈妈社群，都能提供重要的情绪缓冲。`, r: KB.REF.sdt });

    /* 中国哲学解读 */
    const east = [];
    if (philo === 'confucian') east.push({ t: KB.PHILO.confucian.n, d: KB.PHILO.confucian.d + '落在你身上：角色的"过"是把所有事都揽成自己的责任，"不及"是彻底退出某个角色。中庸不是折中，而是此刻此地最恰当的分寸。' });
    if (philo === 'daoist') east.push({ t: KB.PHILO.daoist.n, d: KB.PHILO.daoist.d + '落在你身上：区分"我能影响的"与"孩子自身节奏的"，前者尽力，后者放手。' });
    if (philo === 'buddhist') east.push({ t: KB.PHILO.buddhist.n, d: KB.PHILO.buddhist.d + '落在你身上：情绪来时不急着消灭它，先命名、再呼吸、再行动。' });
    if (philo === 'western') east.push({ t: '循证行动取向', d: '你更信任可验证的小步骤。建议把目标拆到"今天能做的一件具体的事"，用完成度而非感受来评估自己。' });
    east.push({ t: '阴阳与气血（中医整体观）', d: `产后以"多虚多瘀"为常见基调，${g('body', 2) <= 1 ? '你的身体感受明显吃力，宜先扶正（睡眠、温养脾胃），不宜急于高强度运动' : '身体基础尚可，可循序渐进恢复运动'}；${sleep <= 1 ? '睡眠是气血恢复的根基，优先争取连续睡眠。' : ''}身心一体：情绪的"郁"与身体的"瘀"常互为因果，调形与调神并行效果更好。${symptoms.indexOf('none') < 0 && symptoms.length ? '你标注的身体不适（' + symptoms.length + ' 项）也是"瘀"的外显，建议在健康妈妈模块记录并跟踪。' : ''}` });

    const summary = `你处于 ${ppTxt} 阶段，${workTxt}，支持"${supportTxt}"，情绪"${emoTxt}"，睡眠"${sleepTxt}"，关系"${coupleTxt}"；主要压力源 ${stressCount} 项，经济"${moneyTxt}"，综合压力评级 ${level}。应对风格${charTxt.slice(charTxt.indexOf('：'))}。`;

    return {
      a, raw, level, supportTxt, emoTxt, ppTxt, workTxt, charTxt, philoObj,
      sleepTxt, coupleTxt, moneyTxt, perfectTxt,
      west, east, summary,
      tags: [`阶段：${ppTxt}`, `支持：${supportTxt}`, `情绪：${emoTxt}`, `睡眠：${sleepTxt}`, `关系：${coupleTxt}`, `压力：${level}`, `取向：${philoObj.n}`]
    };
  }

  /* ---------- 问卷界面 ---------- */
  function renderQuiz(root, opts) {
    opts = opts || {};
    const a = (get() && get().a) || {};
    const box = el('div', { class: 'stack' });
    root.appendChild(box);

    const intro = el('div', { class: 'card' });
    intro.innerHTML = `<b style="font-size:16px">个人背景设定</b>
      <p class="tiny muted" style="margin:8px 0 0;line-height:1.8">
        20 道选择题，约 2 分钟。题目覆盖产后阶段、支持、睡眠、关系、经济、情绪、喂养、求助倾向等多维度，
        此后「健康妈妈」「快乐妈妈」的所有建议都会以这份更精准的画像为基础。数据仅存本机。</p>`;
    box.appendChild(intro);

    KB.MOTHER_QUIZ.forEach((q, i) => {
      const c = el('div', { class: 'card' });
      c.innerHTML = `<div class="tiny muted">${i + 1} / ${KB.MOTHER_QUIZ.length}</div>
        <b style="font-size:14.5px;display:block;margin:6px 0 10px;line-height:1.6">${esc(q.q)}</b>
        <div class="chips" data-id="${q.id}"></div>`;
      const chips = c.querySelector('.chips');
      q.opts.forEach((o, j) => {
        const b = el('button', { class: 'chip' }, esc(o.t));
        const on = q.multi ? (a[q.id] || []).indexOf(o.v) >= 0 : a[q.id] === o.v;
        if (on) b.classList.add('on');
        b.onclick = () => {
          if (q.multi) {
            const arr = (a[q.id] || []).slice();
            const k = arr.indexOf(o.v);
            k >= 0 ? arr.splice(k, 1) : arr.push(o.v);
            a[q.id] = arr;
            b.classList.toggle('on');
          } else {
            a[q.id] = o.v;
            chips.querySelectorAll('.chip').forEach((x) => x.classList.remove('on'));
            b.classList.add('on');
          }
        };
        chips.appendChild(b);
      });
      box.appendChild(c);
    });

    const act = el('div', { class: 'btn-row' });
    act.innerHTML = `<button class="btn primary" id="fin" style="flex:2">生成我的心理画像</button>
      ${opts.allowSkip ? '<button class="btn ghost" id="skip">以后再说</button>' : ''}`;
    box.appendChild(act);
    act.querySelector('#fin').onclick = () => {
      const prof = analyze(a);
      save({ a, tags: prof.tags, summary: prof.summary, philo: prof.philoObj.k, level: prof.level });
      Haptics.ok();
      if (opts.onDone) opts.onDone(prof);
      else { box.innerHTML = ''; renderProfile(box, prof); }
    };
    const sk = act.querySelector('#skip');
    if (sk) sk.onclick = () => {
      save({ a, skipped: true, tags: ['未完善'], summary: '尚未完成背景设定，建议稍后补齐以获得个性化建议。', philo: 'western', level: '中' });
      if (opts.onDone) opts.onDone(analyze(a));
    };
  }

  /* ---------- 画像展示 ---------- */
  function renderProfile(root, prof) {
    prof = prof || (get() ? analyze(get().a) : null);
    if (!prof) return;
    const box = el('div', { class: 'stack' });
    box.innerHTML = `
      <div class="card">
        <div class="row" style="margin-bottom:10px">
          <b style="font-size:16px">我的心理画像</b><span class="spacer"></span>
          <span class="badge ${prof.level === '高' ? 'danger' : prof.level === '中' ? 'warn' : 'ok'}">压力 ${prof.level}</span>
        </div>
        <div class="chips" style="margin-bottom:12px">
          ${prof.tags.map((t) => `<span class="chip mini on">${esc(t)}</span>`).join('')}
        </div>
        <p style="margin:0;font-size:14px;line-height:1.9;color:var(--fg-2)">${esc(prof.summary)}</p>
      </div>

      <div class="sec"><h3>西方心理学解读</h3><span class="sub">理论依据</span></div>
      ${prof.west.map((w) => `<div class="card" style="margin-bottom:10px">
        <b style="font-size:14px">${esc(w.t)}</b>
        <p style="margin:8px 0 0;font-size:13.5px;line-height:1.9;color:var(--fg-2)">${esc(w.d)}</p>
      </div>`).join('')}

      <div class="sec"><h3>中国哲学视角</h3><span class="sub">儒 · 道 · 佛 · 中医整体观</span></div>
      ${prof.east.map((w) => `<div class="card" style="margin-bottom:10px">
        <b style="font-size:14px">${esc(w.t)}</b>
        <p style="margin:8px 0 0;font-size:13.5px;line-height:1.9;color:var(--fg-2)">${esc(w.d)}</p>
      </div>`).join('')}

      <div class="refs"><h4>参考来源</h4><ol>
        ${KB.refList(['sdt', 'stress', 'cbt', 'selfCompassion', 'attachment', 'mindfulness', 'tcm_constitution'])
        .map((r) => `<li>${esc(r.n)}　<a href="${esc(r.u)}" target="_blank">${esc(r.u)}</a></li>`).join('')}
      </ol></div>
      <div class="btn-row" style="margin-top:14px">
        <button class="btn" id="re">重新设定</button>
        <button class="btn primary" id="pdf">导出 PDF</button>
      </div>`;
    root.appendChild(box);
    box.querySelector('#re').onclick = async () => {
      if (await Modal.confirm('重新填写背景设定？', '确认', '重新填写')) {
        box.innerHTML = '';
        renderQuiz(box, { allowSkip: false, onDone: (p) => { box.innerHTML = ''; renderProfile(box, p); } });
      }
    };
    box.querySelector('#pdf').onclick = () => {
      const p = get();
      Exp.pdf(Exp.reportHtml({
        title: '个人心理画像', subtitle: D.fmt(new Date(), 'cn'),
        meta: prof.tags,
        sections: [
          { title: '综合画像', html: `<p>${esc(prof.summary)}</p>` },
          { title: '西方心理学解读', html: prof.west.map((w) => `<h3>${esc(w.t)}</h3><p>${esc(w.d)}</p>`).join('') },
          { title: '中国哲学视角', html: prof.east.map((w) => `<h3>${esc(w.t)}</h3><p>${esc(w.d)}</p>`).join('') }
        ],
        refs: KB.refList(['sdt', 'stress', 'cbt', 'selfCompassion', 'attachment', 'tcm_constitution'])
      }), { title: '个人心理画像' });
    };
    void p;
  }

  /* ---------- 门禁 ---------- */
  window.MotherGate = {
    check() {
      const p = get();
      if (p && !p.skipped) return true;
      openGate();
      return false;
    },
    open: openGate
  };
  function openGate() {
    if (View.stack.length) return;
    View.open({
      title: '个人背景设定', build(ctx) {
        ctx.root.style.paddingBottom = '60px';
        const tip = el('div', { class: 'note' });
        tip.innerHTML = `这是进入「母亲」栏目的第一步。完成后，健康与心理建议会结合你的实际情况生成。`;
        ctx.root.appendChild(tip);
        const box = el('div', { style: 'margin-top:12px' });
        ctx.root.appendChild(box);
        renderQuiz(box, {
          allowSkip: true,
          onDone: () => {
            toast('画像已生成');
            setTimeout(() => { View.close(); App.refresh('mother'); }, 420);
          }
        });
      }
    });
  }

  /* ---------- 模块注册 ---------- */
  App.register('mother', {
    id: 'profile', rn: 'm.profile', title: '个人背景设定', icon: 'users',
    desc: '8 道心理选择题 · 中西合参画像 · 后续所有建议的基础',
    open(ctx) {
      const box = el('div', { class: 'stack' });
      ctx.root.appendChild(box);
      const p = get();
      if (!p || p.skipped) renderQuiz(box, {
        allowSkip: false,
        onDone: (prof) => { box.innerHTML = ''; renderProfile(box, prof); }
      });
      else renderProfile(box, analyze(p.a));
    }
  });

  window.MotherProfile = { get, save, analyze, renderQuiz, renderProfile };
})();
