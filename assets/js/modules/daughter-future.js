/* ============================================================
   daughter-future.js · 无限可能（前瞻分析）+ 小伙伴（知识问答）
   依据：Harvard CDF、APA、斯坦福教育学院等理论与本研究数据
   ============================================================ */
(function () {
  const AXES = [
    { k: 'lang', n: '语言与符号', keys: ['叫', '说', '词', '话', '读', '故事', '唱', '儿歌', '发音', '说话', '喊'] },
    { k: 'logic', n: '逻辑与因果', keys: ['为什么', '拼', '搭', '分类', '数', '顺序', '找', '规律', '拆', '装'] },
    { k: 'space', n: '空间与建构', keys: ['积木', '拼图', '画', '涂', '搭高', '造型', '手工'] },
    { k: 'body', n: '身体与动觉', keys: ['走', '跑', '爬', '跳', '翻', '踢', '攀', '平衡', '站', '骑车'] },
    { k: 'art', n: '音乐与美术', keys: ['音乐', '跳舞', '节奏', '涂鸦', '画', '弹', '敲', '颜色'] },
    { k: 'social', n: '社交与共情', keys: ['笑', '抱', '玩', '分享', '安抚', '一起', '小伙伴', '亲'] }
  ];

  const OBS = [
    { id: 'explore', q: '面对新环境/新玩具，她通常', o: ['立刻主动探索', '先看一会儿再动', '需要陪伴才敢尝试', '抗拒变化'] },
    { id: 'focus', q: '做喜欢的事时，专注时长', o: ['很难超过 3 分钟', '3-10 分钟', '10-20 分钟', '20 分钟以上'] },
    { id: 'react', q: '听到音乐时', o: ['没什么反应', '会安静听', '会跟着动/扭动', '会跟着哼或打节奏'] },
    { id: 'people', q: '见到陌生人', o: ['主动互动', '观察后慢慢靠近', '躲在大人身后', '明显哭闹'] },
    { id: 'move', q: '日常活动量', o: ['偏安静', '中等', '好动', '非常好动'] },
    { id: 'emotion', q: '情绪表达', o: ['很少表达', '温和', '鲜明外放', '强烈且持久'] }
  ];

  /* ---------- 信号采集 ---------- */
  function collectSignals() {
    const recs = Store.get('d.records', []);
    const notes = recs.map((r) => r.note || '').join(' ');
    const obs = Store.get('d.obs', {});
    let photos = [];
    const sig = { notes, obs, photoTotal: 0, topic: {}, people: {} };
    return DB.all('photos').then((ps) => {
      photos = ps || [];
      sig.photoTotal = photos.length;
      photos.forEach((p) => {
        if (p.topic) sig.topic[p.topic] = (sig.topic[p.topic] || 0) + 1;
        if (p.people) sig.people[p.people] = (sig.people[p.people] || 0) + 1;
      });
      return sig;
    });
  }

  function score(sig) {
    const s = {};
    AXES.forEach((a) => {
      let v = 45;
      a.keys.forEach((k) => { const c = (sig.notes.match(new RegExp(k, 'g')) || []).length; v += Math.min(18, c * 6); });
      s[a.k] = v;
    });
    // 照片信号
    const t = sig.topic, tot = Math.max(1, sig.photoTotal);
    s.body += Math.min(20, (t['户外活动'] || 0) / tot * 40);
    s.body += Math.min(10, (t['第一次走路'] || 0) > 0 ? 10 : 0);
    s.art += Math.min(12, (t['亲子互动'] || 0) / tot * 20);
    s.social += Math.min(22, ((t['亲子互动'] || 0) + (t['家人合影'] || 0)) / tot * 40);
    s.social += Math.min(10, (sig.people['和小伙伴'] || 0) > 0 ? 10 : 0);
    s.lang += Math.min(10, (t['第一次叫妈妈'] || 0) > 0 ? 10 : 0);
    // 体格信号（身高 Z 值高 → 动觉略增）
    const recs = Store.get('d.records', []);
    const prof = Store.get('d.profile', null);
    if (prof && recs.length) {
      const last = recs[recs.length - 1];
      const eH = last.h ? Std.evaluate('height', prof.sex, D.days(prof.birth, last.date), last.h) : null;
      if (eH) s.body += Math.min(8, eH.z * 4);
    }
    // 观察问卷
    const o = sig.obs || {};
    if (o.explore != null) s.body += [6, 3, -2, -8][o.explore] || 0;
    if (o.focus != null) s.logic += [-4, 2, 8, 14][o.focus] || 0;
    if (o.react != null) s.art += [-8, 2, 10, 16][o.react] || 0;
    if (o.people != null) s.social += [8, 3, -3, -8][o.people] || 0;
    if (o.move != null) s.body += [-6, 0, 8, 14][o.move] || 0;
    if (o.emotion != null) s.art += [0, 2, 6, 10][o.emotion] || 0;

    Object.keys(s).forEach((k) => s[k] = Math.max(20, Math.min(95, Math.round(s[k]))));
    return s;
  }

  function topTraits(s) {
    const sorted = AXES.map((a) => ({ k: a.k, n: a.n, v: s[a.k] })).sort((x, y) => y.v - x.v);
    return { top: sorted.slice(0, 3), all: sorted };
  }

  /* ---------- 报告 ---------- */
  async function buildReport() {
    const sig = await collectSignals();
    const s = score(sig);
    const tt = topTraits(s);
    const prof = Store.get('d.profile', null);
    const days = prof ? D.days(prof.birth, D.today()) : 0;
    const stage = D.stageOf(days);
    const chart = radarImg(s);

    const evi = [];
    if (sig.photoTotal) evi.push(`相册共 ${sig.photoTotal} 张，主题分布：${Object.keys(sig.topic).map((k) => k + ' ' + sig.topic[k] + '张').join('、')}`);
    if (sig.notes.trim()) evi.push(`成长记录中的行为关键词：${AXES.map((a) => {
      const c = a.keys.filter((k) => sig.notes.indexOf(k) >= 0);
      return c.length ? a.n + '（' + c.slice(0, 3).join('/') + '）' : '';
    }).filter(Boolean).join('；')}`);
    if (Object.keys(sig.obs || {}).length) evi.push('已填写观察问卷 ' + Object.keys(sig.obs).length + ' 项');
    if (!evi.length) evi.push('暂无足够数据，以下为基于年龄阶段的通用倾向参考。');

    const plan = KB.STAGE_PLAN;
    const secs = [
      {
        title: '一、可能性分析',
        html: `${chart ? `<img src="${chart}" style="width:100%;max-width:420px">` : ''}
        <p><b>综合倾向：</b>${esc(tt.top.map((x) => x.n).join('、'))} 表现相对突出。</p>
        <h3>维度得分（0-100，越高表明当前观察到的相关信号越多）</h3>
        <table><tr><th>维度</th><th>得分</th><th>观察依据</th></tr>
          ${tt.all.map((x) => `<tr><td>${esc(x.n)}</td><td>${x.v}</td>
            <td>${esc(evidenceFor(x.k, sig))}</td></tr>`).join('')}</table>
        <h3>数据基础</h3><ul>${evi.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>
        <p class="p-refs">说明：本分析为基于观察信号的倾向性描述，非能力测定。儿童发展具有高度可塑性与阶段性波动，任何单一时点的得分都不构成对未来的限定。</p>`
      },
      {
        title: '二、分阶段实施建议',
        html: plan.map((p) => `<h3>${esc(p.s)}　·　${esc(p.goal)}</h3>
          <ul>${p.acts.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>`).join('') +
          `<p><b>当前所处阶段：${esc(stage)}</b>，建议优先执行该阶段清单中的前三项，形成稳定节奏后再扩展。</p>`
      },
      {
        title: '三、推荐教育资源与活动',
        html: `<ul>
          <li><b>亲子共读</b>：每日 15 分钟，绘本选择以图大字少、可预测情节为主；共读时多提问"你猜接下来会怎样"，训练执行功能中的预测与抑制控制。</li>
          <li><b>自由玩耍</b>：每日 ≥90 分钟无结构户外自由活动，是执行功能与感觉统合发展的低成本高收益投入。</li>
          <li><b>发声—回应练习</b>：对她的每一次发声、指认、眼神都给予及时回应（Serve & Return），这是语言与社会性发展的核心机制。</li>
          <li><b>音乐与律动</b>：每日 10-20 分钟儿歌与身体律动，无需专业器材，重在与成人的共同注意。</li>
          <li><b>建构类材料</b>：积木、拼图、可拆卸玩具，逐步提升复杂度，训练空间与因果推理。</li>
        </ul>
        <h3>延伸阅读（官方与学术资源）</h3>
        <ul>
          <li>Harvard Center on the Developing Child — 执行功能与"发球—回球"：${esc(KB.REF.harvard_child.u)}</li>
          <li>APA 儿童发展主题：${esc(KB.REF.apa.u)}</li>
          <li>Stanford GSE 儿童发展研究：${esc(KB.REF.stanford.u)}</li>
          <li>WHO 婴幼儿喂养与运动发展：${esc(KB.REF.who_breast.u)}</li>
        </ul>`
      }
    ];
    return {
      title: `${prof ? prof.name : '宝宝'} · 无限可能分析报告`,
      subtitle: `${D.fmt(new Date(), 'cn')} · ${stage}`,
      meta: [`数据基础：${sig.photoTotal} 张照片 / ${Store.get('d.records', []).length} 条成长记录`, '分析方法：观察信号加权 + 阶段发展理论'],
      sections: secs,
      refs: KB.refList(['harvard_child', 'apa', 'stanford', 'who_breast', 'cdc_milestone']),
      plainText: secs.map((x) => x.title + '\n' + x.html.replace(/<[^>]+>/g, ' ')).join('\n\n'),
      sig, s
    };
  }

  function evidenceFor(k, sig) {
    const a = AXES.find((x) => x.k === k);
    const hit = a.keys.filter((x) => sig.notes.indexOf(x) >= 0);
    const bits = [];
    if (hit.length) bits.push('记录中出现「' + hit.slice(0, 3).join('、') + '」');
    if (k === 'body' && (sig.topic['户外活动'] || 0)) bits.push(`户外照片 ${sig.topic['户外活动']} 张`);
    if (k === 'social' && (sig.topic['亲子互动'] || 0)) bits.push(`亲子互动 ${sig.topic['亲子互动']} 张`);
    if (k === 'lang' && (sig.topic['第一次叫妈妈'] || 0)) bits.push('已记录第一次叫妈妈');
    if (k === 'body' && (sig.topic['第一次走路'] || 0)) bits.push('已记录第一次走路');
    if (!bits.length) return '暂无直接观察信号（该维度需更多记录或填写观察问卷）';
    return bits.join('；');
  }

  function radarImg(s) {
    const tmp = el('div', { style: 'position:absolute;left:-9999px;width:380px' });
    document.body.appendChild(tmp);
    Charts.radar(tmp, {
      axes: AXES.map((a) => a.n.slice(0, 4)),
      series: [{ data: AXES.map((a) => s[a.k]) }], h: 260
    });
    const cv = tmp.querySelector('canvas');
    const url = cv ? cv.toDataURL('image/png') : '';
    tmp.remove();
    return url;
  }

  /* ---------- 小伙伴问答 ---------- */
  const QA = [
    {
      keys: ['翻身', '几个月翻身'], a: '多数婴儿在 4-6 个月完成俯卧到仰卧的翻身，6-7 个月可双向翻身。练习方式是每日多次俯卧（Tummy Time），用玩具引导侧身。若 7 个月仍完全无翻身迹象，建议到儿童保健科做运动发育评估。',
      refs: ['cdc_milestone', 'who_motor']
    },
    { keys: ['坐', '独坐'], a: '6-7 个月可双手支撑独坐，8-9 个月可独坐稳并转身取物。过早长时间独坐（<5 个月，用靠垫"围坐"）不利于脊柱发育，应顺其自然。', refs: ['cdc_milestone', 'who_motor'] },
    { keys: ['爬', '爬行'], a: '手膝爬行通常出现在 8-10 个月。部分婴儿会跳过爬行直接扶走，多数属正常变异；但爬行对肩带稳定与双侧协调有益，可用玩具诱导每日练习 15-30 分钟。', refs: ['cdc_milestone'] },
    { keys: ['走', '走路', '学步'], a: '独立行走的平均年龄约 12 个月，正常范围可宽至 9-18 个月。不建议长期使用学步车（增加意外风险且不利平衡发展）；可扶家具横移、推稳固的小车练习。18 个月仍不能独走建议评估。', refs: ['cdc_milestone', 'aap'] },
    { keys: ['说话', '语言', '叫妈妈', '开口'], a: '12 个月可有意识叫爸爸妈妈、词汇 1-3 个；18 个月约 20 个词；24 个月出现双词句。最有效的促进方式是"共同注意 + 平行描述"：跟着她正在看的东西说话，而不是考问她。18 个月无有意义词汇、24 个月无双词句建议做语言筛查。', refs: ['harvard_child', 'cdc_milestone', 'apa'] },
    { keys: ['辅食', '添加辅食', '米粉', '几个月吃'], a: 'WHO 建议满 6 月龄（180 天）开始添加辅食，同时继续母乳至 2 岁或以上。首选富铁食物（强化铁米粉、肉泥、肝泥），一次引入一种、观察 3 天；1 岁内不加盐糖、不吃蜂蜜；避免整颗坚果、果冻、整颗葡萄等呛噎高风险食物。', refs: ['who_breast', 'aap'] },
    { keys: ['断奶', '夜奶', '断夜奶'], a: '母乳喂养建议持续到 2 岁或以上（WHO），"断夜奶"并无统一月龄。6 个月后若夜醒频繁，可先拉开夜奶间隔、由其他人安抚入睡，逐步减少次数，避免突然强制断离。', refs: ['who_breast', 'aap_sleep'] },
    { keys: ['睡眠', '睡', '夜醒', '入睡'], a: '睡眠总时长参考（含小睡）：0-3 个月 14-17 小时，4-11 个月 12-15 小时，1-2 岁 11-14 小时，3-5 岁 10-13 小时。关键是固定睡前程序与自主入睡能力：洗澡—喂奶—故事—放下（仍清醒），仰卧位、独立婴儿床、床上无软物。', refs: ['aap_sleep', 'who_breast'] },
    { keys: ['发烧', '发热', '体温'], a: '3 个月以下婴儿直肠温度 ≥38℃ 需立即就医。3 个月以上可先观察精神状态、呼吸、进食与尿量；对乙酰氨基酚（≥3 月）或布洛芬（≥6 月）按体重给药，不交替使用、不酒精擦浴。出现抽搐、持续嗜睡、皮疹、呼吸困难、超过 3 天不退需就医。以下为科普信息，不能替代面诊。', refs: ['aap', 'mayo'] },
    { keys: ['疫苗', '接种', '预防针'], a: '按国家免疫规划程序接种（可在「成长数据 → 疫苗」中查看与标记）。常见反应如低热、局部红肿多在 1-2 天内自行缓解。具体禁忌与补种安排以接种单位与医生判断为准。', refs: ['cn_immune', 'aap'] },
    { keys: ['维生素d', '维d', '补钙', '钙', '鱼肝油'], a: '足月儿出生后数日起补充维生素 D 400 IU/日（母乳或配方奶喂养均建议）；是否需要补钙由医生根据膳食与体检判断，不常规补充。', refs: ['aap', 'who_breast'] },
    { keys: ['出牙', '长牙', '牙'], a: '第一颗乳牙多在 6-10 个月萌出，个体差异大（4-15 个月均可见）。出牙期可给冷藏（非冷冻）牙胶、清洁纱布按摩牙龈；萌出后即用含氟牙膏刷牙，1 岁前完成第一次口腔检查。', refs: ['aap'] },
    { keys: ['屏幕', '手机', '电视', '看平板'], a: '18 个月以下避免屏幕（视频通话除外）；18-24 个月如需引入，应与成人共同观看并讲解；2-5 岁每天 ≤1 小时高质量内容且有陪伴。核心原则是"共同观看 + 复述讨论"，而非单纯限时。', refs: ['aap', 'harvard_child'] },
    { keys: ['认生', '怕生', '分离焦虑'], a: '认生高峰在 8-12 个月，分离焦虑常在 10-18 个月达峰，是安全依恋建立过程中的正常现象。应对：告别简短明确并承诺回来、建立可预期的告别仪式、不偷偷离开、回来时热情回应。', refs: ['attachment', 'harvard_child'] },
    { keys: ['绘本', '阅读', '故事', '共读'], a: '共读的核心不是"读完"，而是对话式阅读（Dialogic Reading）：指认—提问—扩展—联系生活。每天 15 分钟、反复读同一本，比大量换新书更有效。', refs: ['harvard_child', 'apa'] },
    { keys: ['早教', '启蒙', '益智'], a: '0-3 岁最有效的"早教"是关系：稳定的照护者、回应式互动、自由玩耍与大量语言输入。结构化训练班的收益缺乏证据支持，而"发球—回球"式互动有明确的神经科学证据。', refs: ['harvard_child', 'apa'] },
    { keys: ['身高', '长高', '个子'], a: '可在「成长数据」查看身高 Z 值与百分位。遗传靶身高粗略估算：女孩（父身高-13 + 母身高）/2 ± 5 cm。更重要的是观察生长速度是否沿同一百分位通道平稳前进，而非单次数值。', refs: ['who_std', 'cn_wst423'] },
    { keys: ['体重', '胖', '瘦', '不长肉'], a: '体重需结合身高看 BMI-for-age。Z 值在 -2~+2 之间通常无需干预；连续两次体检跨过两条主要百分位线（如从 P50 掉到 P15）才更值得关注，需要结合喂养、疾病史与活动量综合判断。', refs: ['who_std', 'cdc_growth'] },
    { keys: ['情绪', '发脾气', '哭闹', '打人'], a: '1-3 岁发脾气多因前额叶尚未成熟、语言能力不足。有效做法：先保证安全，再命名情绪（"你很生气，因为想再玩一次"），提供有限选择，事后简短复盘。身体惩罚会降低安全依恋质量。', refs: ['attachment', 'apa'] },
    { keys: ['专注', '注意力', '多动'], a: '幼儿专注时间约为年龄 ×（2-5）分钟，2 岁约 4-10 分钟属于正常。判断是否异常看"跨情境一致性"：在多个场合、多个照护者面前都明显难以安静，才需要考虑评估。', refs: ['harvard_child', 'apa'] },
    { keys: ['入园', '幼儿园', '上学'], a: '入园焦虑通常持续 1-4 周。可提前 1-2 个月调整作息、参观幼儿园、读入园主题绘本、建立告别仪式。若持续超过 1 个月且影响进食睡眠，建议与老师沟通并寻求儿保医生意见。', refs: ['attachment', 'apa'] }
  ];

  function answer(q) {
    const text = q.toLowerCase();
    let best = null, bestN = 0;
    QA.forEach((item) => {
      const n = item.keys.reduce((c, k) => c + (text.indexOf(k) >= 0 ? 1 : 0), 0);
      if (n > bestN) { bestN = n; best = item; }
    });
    if (best) {
      return { text: best.a, refs: KB.refList(best.refs) };
    }
    // 依据自身数据兜底
    const prof = Store.get('d.profile', null), recs = Store.get('d.records', []);
    if (prof && recs.length) {
      const last = recs[recs.length - 1];
      const days = D.days(prof.birth, last.date);
      const e = last.w ? Std.evaluate('weight', prof.sex, days, last.w) : null;
      const eh = last.h ? Std.evaluate('height', prof.sex, days, last.h) : null;
      return {
        text: `关于「${q}」，我目前掌握的确切信息是：${prof.name || '宝宝'}现在 ${D.ageText(days)}，` +
          (eh ? `身高 ${last.h}cm（${eh.pctText}）` : '') +
          (e && eh ? '，' : '') + (e ? `体重 ${last.w}kg（${e.pctText}）` : '') + `，均按 ${(e || eh || {}).sourceName || 'WHO 生长标准'} 评估。\n\n` +
          `这个问题我没有在知识库中找到确定答案。建议：① 在「成长数据」中补充相关记录，便于后续分析；② 涉及健康与发育的判断，请以儿科/儿童保健科医生的面诊意见为准。`,
        refs: KB.refList(['who_std', 'aap'])
      };
    }
    return {
      text: `我还没有足够的资料来回答「${q}」。你可以：\n① 先在「成长数据」建立档案并记录几次测量；\n② 在「成长痕迹」导入照片并标注主题；\n③ 或直接问我关于翻身、爬行、走路、说话、辅食、睡眠、发烧、疫苗、屏幕时间、认生、入园等具体话题。\n\n涉及疾病的判断请务必以医生面诊为准，我只能提供科普参考。`,
      refs: KB.refList(['apa', 'aap'])
    };
  }

  /* ---------- 模块主页 ---------- */
  function home(ctx) {
    const wrap = el('div', { class: 'stack' });
    ctx.root.appendChild(wrap);

    const seg = el('div', { class: 'seg' });
    seg.innerHTML = `<button class="on" data-v="rep">可能性分析</button><button data-v="chat">小伙伴</button>`;
    wrap.appendChild(seg);
    const pan = el('div', { style: 'margin-top:12px' });
    wrap.appendChild(pan);

    const showRep = async () => {
      pan.innerHTML = `<div class="loading"><span class="spin"></span>分析中…</div>`;
      try {
        const rep = await buildReport();
        pan.innerHTML = '';
      const tmp = el('div', { style: 'position:absolute;left:-9999px;width:380px' });
      document.body.appendChild(tmp);
      Charts.radar(tmp, { axes: AXES.map((a) => a.n.slice(0, 4)), series: [{ data: AXES.map((a) => rep.s[a.k]) }], h: 260 });
      const cv = tmp.querySelector('canvas');
      if (cv) pan.insertBefore(cv, pan.firstChild), cv.className = 'chart-box', cv.style.width = '100%';
      tmp.remove();

      const box = el('div');
      box.innerHTML = `
        <div class="card" style="margin-top:12px">
          <div class="row"><b style="font-size:15px">观察问卷</b><span class="spacer"></span>
            <button class="btn sm ghost" id="obsBtn">${Object.keys(Store.get('d.obs', {})).length ? '已填 · 修改' : '去填写'}</button></div>
          <p class="tiny muted" style="margin:6px 0 0;line-height:1.7">6 道选择题，可显著提升分析准确度。依据自我决定理论与 Harvard CDF 的观察维度设计。</p>
        </div>
        <div class="sec"><h3>分析报告</h3></div>
        <div class="report">${rep.sections.map((s) => `<h4>${esc(s.title)}</h4>${s.html}`).join('')}</div>
        <div class="refs"><h4>参考来源</h4><ol>${rep.refs.map((r) => `<li>${esc(r.n)}　<a href="${esc(r.u)}" target="_blank">${esc(r.u)}</a></li>`).join('')}</ol></div>
        <div class="btn-row" style="margin-top:16px">
          <button class="btn primary" id="pdf">导出 PDF</button><button class="btn" id="share">分享</button>
        </div>`;
      pan.appendChild(box);
      box.querySelector('#obsBtn').onclick = () => obsSheet(() => showRep());
      box.querySelector('#pdf').onclick = () => Exp.pdf(Exp.reportHtml(rep), { title: rep.title });
      box.querySelector('#share').onclick = () => Exp.panel({
        title: '分享分析报告', desc: '导出为 PDF 或文字摘要',
        text: rep.title + '\n' + rep.plainText.slice(0, 1200),
        onPdf: () => Exp.pdf(Exp.reportHtml(rep), { title: rep.title })
      });
      } catch (e) {
        console.error('showRep failed:', e);
        pan.innerHTML = '<div class="card"><div class="note warn">分析暂时出错，请稍后重试；若持续出现，可清除浏览器缓存后重新进入。</div></div>';
      }
    };

    const showChat = () => {
      const msgs = Store.get('d.chat', []);
      const QUICK = ['翻身', '爬行', '走路', '说话', '辅食', '睡眠', '发烧', '疫苗', '屏幕', '认生', '身高', '入园'];
      pan.innerHTML = `<div class="card" style="padding:12px">
        <div class="chips wrap" id="tagRow" style="margin:0 0 10px"></div>
        <div class="chat" id="chat" style="min-height:220px;max-height:52vh;overflow-y:auto;padding:6px 2px"></div>
        <div class="chat-bar">
          <input class="input" id="q" placeholder="问问小伙伴：她为什么还不会爬？">
          <button class="btn primary" id="send" style="flex:none;padding:12px 16px">问</button>
        </div>
        <div class="tiny muted" style="margin-top:8px;line-height:1.7">小伙伴的回答基于内置知识库并标注来源，仅供科普参考，不能替代医生面诊。点上方标签可快速提问；若回答仍有不足，可点「进一步咨询 AI」带整理好的指令去专业 App 继续问。</div>
      </div>`;
      const box = pan.querySelector('#chat');
      const push = (m) => { msgs.push(m); Store.set('d.chat', msgs.slice(-40)); };
      const render = (m) => {
        const d = el('div', { class: 'msg ' + (m.who === 'me' ? 'me' : 'ai') });
        d.innerHTML = esc(m.text).replace(/\n/g, '<br>') +
          (m.refs ? `<span class="src">来源：${m.refs.map((r) => esc(r.n)).join('；')}</span>` : '');
        if (m.fallback) {
          const b = el('button', { class: 'btn sm aihelp-inline' }, '🌐 进一步咨询 AI App（已整理好指令）');
          b.onclick = () => AIHelper.open({ board: '女儿成长', boardKey: 'daughter', rn: 'd.future', module: '无限可能', context: AIHelper.ctxDaughter(), question: m.text, title: '进一步咨询 AI 助手' });
          d.appendChild(b);
        }
        box.appendChild(d); box.scrollTop = box.scrollHeight;
      };
      if (!msgs.length) {
        const hello = { who: 'ai', text: '你好呀！我是小伙伴 🌱\n关于她的成长，你想问什么都可以：翻身、爬行、走路、说话、辅食、睡眠、发烧、疫苗、屏幕时间、认生、入园……\n我会告诉你依据，也会告诉你不确定的部分。', refs: KB.refList(['apa', 'aap']) };
        push(hello); render(hello);
      } else msgs.forEach(render);
      const tagRow = pan.querySelector('#tagRow');
      tagRow.innerHTML = QUICK.map((t) => `<button class="chip mini" data-t="${esc(t)}">${esc(t)}</button>`).join('');
      const send = () => {
        const v = pan.querySelector('#q').value.trim();
        if (!v) return;
        const me = { who: 'me', text: v };
        push(me); render(me);
        pan.querySelector('#q').value = '';
        setTimeout(() => {
          const a = answer(v);
          const ai = { who: 'ai', text: a.text, refs: a.refs, fallback: a.fallback };
          push(ai); render(ai);
        }, 420);
      };
      tagRow.querySelectorAll('.chip').forEach((b) => b.onclick = () => { pan.querySelector('#q').value = b.dataset.t; send(); });
      pan.querySelector('#send').onclick = send;
      pan.querySelector('#q').onkeydown = (e) => { if (e.key === 'Enter') send(); };
    };

    seg.querySelectorAll('button').forEach((b) => b.onclick = () => {
      Haptics.tap();
      seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
      pan.innerHTML = '';
      b.dataset.v === 'rep' ? showRep() : showChat();
    });
    showRep();
  }

  function obsSheet(onDone) {
    const cur = Store.get('d.obs', {});
    const body = el('div', { class: 'stack' });
    body.innerHTML = OBS.map((o, i) => `
      <div class="field"><label>${i + 1}. ${esc(o.q)}</label>
        <div class="chips" data-id="${o.id}">
          ${o.o.map((t, j) => `<button class="chip mini${cur[o.id] === j ? ' on' : ''}" data-j="${j}">${esc(t)}</button>`).join('')}
        </div></div>`).join('') + `<button class="btn primary block" id="ok">保存</button>`;
    const s = Sheet.open({ title: '观察问卷', body });
    body.querySelectorAll('.chips').forEach((c) => {
      c.querySelectorAll('.chip').forEach((b) => b.onclick = () => {
        c.querySelectorAll('.chip').forEach((x) => x.classList.remove('on'));
        b.classList.add('on');
      });
    });
    body.querySelector('#ok').onclick = () => {
      const o = {};
      body.querySelectorAll('.chips').forEach((c) => {
        const on = c.querySelector('.chip.on');
        if (on) o[c.dataset.id] = parseInt(on.dataset.j, 10);
      });
      Store.set('d.obs', o); s.close(); Haptics.ok(); onDone && onDone();
    };
  }

  App.register('daughter', {
    id: 'future', rn: 'd.future', title: '无限可能', icon: 'spark',
    desc: '基于成长数据的前瞻分析 · 分阶段建议 · 小伙伴知识问答',
    open: home
  });

  window.Future = { buildReport, answer, AXES };
})();
