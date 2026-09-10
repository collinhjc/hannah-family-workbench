/* ============================================================
   mother-joy.js · 快乐妈妈（成体系的心理支持与阶段恢复计划）
   框架：三层同心圆（自我—亲密—外围）× PERMA 五要素
   ============================================================ */
(function () {
  const MOODS = ['很累 / 低落', '有点疲惫', '平静', '还不错', '很好'];

  const mood = {
    all: () => Store.get('m.mood', []),
    add: (v, note) => { const a = mood.all(); a.push({ id: uid(), date: D.today(), v, note: note || '' }); Store.set('m.mood', a.slice(-180)); }
  };

  function profile() {
    const p = MotherProfile.get();
    return p ? MotherProfile.analyze(p.a) : null;
  }

  /* ---------- 内容生成 ---------- */
  function build(prof) {
    const a = prof ? prof.a : {};
    const work = a.work == null ? 0 : a.work;
    const support = a.support == null ? 2 : a.support;
    const philo = (prof && prof.philoObj) ? prof.philoObj : { n: '循证行动取向', d: '以可验证的小步骤推动改变。' };

    const workTxt = ['暂时全职带娃', '休假中、计划回归', '已恢复工作'][work];
    const ch1 = {
      title: '一、总纲：三层同心圆 × PERMA',
      html: `<p>所有 postpartum 的困境，本质上是三个圈层同时被压缩的结果。以下框架把零散的建议组织成可执行的系统：</p>
      <table><tr><th>层级</th><th>核心问题</th><th>原则</th><th>最小可行行动</th></tr>
      <tr><td><b>核心层 · 自我</b></td><td>我还是我吗</td><td>自我决定理论：保住自主性、胜任感、关系联结三要素</td><td>每周 2 小时与育儿完全无关的时间；每天 1 件"我今天做得不错"的记录</td></tr>
      <tr><td><b>亲密层 · 伴侣与家人</b></td><td>我们还是我们吗</td><td>戈特曼：持续往情感账户存款；爱的五种语言：按对方的语言表达</td><td>每天 20 秒拥抱 + 每周一次二人时间；分歧当天私聊，不在孩子面前争执</td></tr>
      <tr><td><b>外围层 · 工作与社会</b></td><td>我在社会中的位置呢</td><td>角色轮动而非每日平衡；边界可预期优于投入最大化</td><td>与雇主明确核心工作时间；每季度盘点可外包/延后/放弃的事项</td></tr></table>
      <p>PERMA 五要素对应到日常：<b>P</b> 积极情绪（三件好事）、<b>E</b> 投入（心流活动）、<b>R</b> 关系（二人时间/朋友）、<b>M</b> 意义（写下"我为什么做母亲"）、<b>A</b> 成就（可见的小目标）。五者缺一，幸福感就会漏水。</p>
      ${prof ? `<p class="p-refs">你的画像：${esc(prof.summary)}</p>` : ''}`
    };

    const ch2 = {
      title: '二、工作与家庭的平衡',
      html: (() => {
        if (work === 2) return `<p>你已恢复工作。"平衡"是不现实的词，更可行的是<b>角色轮动</b>：以周为单位分配主责，而非每天都要五五分。</p>
        <ul>
          <li><b>边界可预期</b>：与雇主明确"核心在线时间"与"不可打扰时段"，比随叫随到更让团队安心。</li>
          <li><b>在场质量优先</b>：回家后 15 分钟全身心陪伴，效果优于 2 小时心不在焉。</li>
          <li><b>家务能量账</b>：可外包的（保洁、半成品菜）尽量外包，把能量留给关系。</li>
          <li><b>内疚的处理</b>：用 CBT 检验"应该"——这个标准谁定的？有证据表明孩子受损吗？通常没有。</li>
        </ul>`;
        if (work === 1) return `<p>你正在休假、计划回归。这阶段最值得做的是"保留连接感 + 可预期的回归节奏"，而非提前练手。</p>
        <ul>
          <li>与单位保持每月 1 次低频但稳定的联系，降低回归陌生感。</li>
          <li>提前 1-2 个月沟通回归时间与弹性（远程 / 半天 / 阶梯复工）。</li>
          <li>给主要照护者 2-4 周过渡期，避免切换当天硬着陆。</li>
          <li>职业身份"最低维持剂量"：每周 1 小时专业阅读，成本极低、维持感显著。</li>
        </ul>`;
        return `<p>你目前全职带娃。这是投入最高、也最被低估的劳动，风险在于<b>角色单一化</b>——当"母亲"成为唯一身份，育儿挫折会直接冲击整体自我价值。</p>
        <ul>
          <li><b>保留一项与育儿无关的角色</b>：哪怕每周 1 小时线上社群 / 志愿 / 技能学习。这不是"不务正业"，是心理免疫系统的备份。</li>
          <li><b>让劳动被看见</b>：把隐形劳动显性化（清单、与伴侣分配），减少"我做了很多却没人知道"的委屈。</li>
          <li><b>保留回归的选项权</b>：更新简历、不荒废技能，知道"我可以回去"本身就能显著降低困住感。</li>
        </ul>`;
      })()
    };

    const ch3 = {
      title: '三、宝宝需求与个人需求的平衡',
      html: `<p>这两者常被讲成取舍，但从依恋理论看，它们是<b>正相关的</b>：照护者的稳定状态是婴儿安全依恋的前提。母亲长期耗竭，反而会削弱回应的敏感度。</p>
      <ul>
        <li><b>先稳定自己，再回应孩子</b>：情绪过载时，先做 60 秒的生理调节（4-7-8 呼吸：吸 4 秒、屏 7 秒、呼 8 秒），再抱孩子。短暂的等待不会造成依恋损伤，持续的紧绷才会。</li>
        <li><b>敏感但不完美</b>：依恋研究的关键是"大致敏感 + 及时修复"，而不是"每分每刻都完美"。失误后修复，本身就是安全感的来源。</li>
        <li><b>自我关怀替代自我审判</b>：把"我又没做好"换成"我正在经历一件很难的事，很多妈妈也这样"。自我批评会消耗行动力，自我关怀才能支撑长期投入。</li>
        <li><b>具体化请求</b>：不说"你都不帮我"，而说"今晚你负责 21:00-24:00 的哄睡，我需要连续睡 3 小时"。前者触发防御，后者可执行。</li>
      </ul>
      <p>哲学视角：<b>儒家的"中庸"</b>不是折中，而是此刻此地最恰当的分寸；<b>道家的"无为"</b>不是躺平，而是不逆着孩子的节律强行；<b>佛家的"正念"</b>是允许此刻就是此刻，包括疲惫的此刻。${support <= 1 ? '你目前的支持网络偏薄，需要优先补强这一环——明确请求比默默承担更有效。' : '你目前的支持网络较好，这是重要的保护因素，请继续维护并有意识地回馈。'}</p>`
    };

    const ch4 = {
      title: '四、个人事业追求的重要性',
      html: `<p>从自我决定理论看，职业同时供给<b>自主性 / 胜任感 / 关系联结</b>——产后三者同降，是"爱孩子却觉得空"的原因。</p><ul>
        <li><b>不是自私，是结构需要</b>：事业追求是母亲心理能量的补给线。</li>
        <li><b>对女儿的示范</b>：孩子从照护者生活状态学习"成年人如何生活"。</li>
        <li><b>最低剂量原则</b>：每周 1-2 小时低剂量持续 > 间歇高强度冲刺。</li>
        <li><b>可见小目标</b>：90 天读一本书 / 上一门课 / 更新简历，用完成度评估自己。</li></ul>`
    };

    const ch5 = {
      title: '五、家庭和睦的重要性与维护方法',
      html: `<p>戈特曼的纵向研究表明，决定关系走向的不是争吵频率，而是<b>修复能力与情感账户余额</b>。产后是关系压力的高峰期，也是维护成本最低的窗口期。</p>
      <h3>需要警惕的四个信号（四骑士）</h3>
      <ul>
        <li><b>批评</b>：指向人格（"你从来都不管"）→ 换成指向行为（"这周三次夜奶都是我起来的"）</li>
        <li><b>蔑视</b>：讽刺、翻白眼、贬低——对关系伤害最大 → 用具体感谢替代</li>
        <li><b>防御</b>：否认责任、反指责 → 先接住其中 1% 的合理部分</li>
        <li><b>筑墙</b>：沉默、转身离开 → 用明确的暂停信号替代（"我 20 分钟后回来谈"）</li>
      </ul>
      <h3>可执行的维护动作</h3>
      <ul>
        <li><b>每天 20 秒拥抱</b>：身体接触带来的安全感是低成本高收益的存款</li>
        <li><b>每周一次二人时间</b>：哪怕只是在家散步 20 分钟，前提是提前排进日历</li>
        <li><b>确认彼此的爱语</b>：肯定的言语、服务的行动、精心的时刻、身体的接触、接受的礼物——按<u>对方</u>的语言存款，而不是自己的</li>
        <li><b>家务分工显性化</b>：把"隐形劳动"（清单、采购、预约、社交安排）也写进分工表</li>
        <li><b>不在孩子面前争执教养方式</b>：分歧当天私聊处理，孩子面前保持统一战线</li>
      </ul>
      <p>儒家视角："家和万事兴"不是道德口号，而是可操作的系统状态——关系稳定时，每个成员的心理资源消耗最低。</p>`
    };

    const ch6 = {
      title: '六、阶段性心理恢复计划',
      html: [[
        '第 1 阶段 · 0-6 周（生存期）',
        '目标：稳定生理节律，降低刺激负荷',
        ['把"睡够"设为唯一 KPI，其他全部降级', '接受帮助，不追求家务与待客标准', '每天只做一件让自己舒服的小事（热水澡、晒太阳 10 分钟）', '警惕持续两周以上的低落、失眠、兴趣丧失——出现即求助']
      ], [
        '第 2 阶段 · 6 周-6 个月（重建期）',
        '目标：恢复身体控制感与社会连接',
        ['开始温和运动：凯格尔 + 八段锦 + 快走，每周 3-5 次', '每周一次出门（不带孩子或短时离开）', '恢复 1 项与育儿无关的兴趣，每周 1 小时', '与伴侣建立固定的"育儿对齐会"（每周 20 分钟）']
      ], [
        '第 3 阶段 · 6-12 个月（整合期）',
        '目标：重建身份连续性与角色分工',
        ['明确回归工作或长期带娃的方案与时间表', '家庭分工重新协商（含隐形劳动）', '恢复社交：每月至少一次朋友见面', '开始 PERMA 五要素的日常练习（三件好事、心流活动、二人时间）']
      ], [
        '第 4 阶段 · 1 年以后（稳定期）',
        '目标：形成可持续的生活结构',
        ['每季度做一次角色盘点：哪些可外包/延后/放弃', '把"每周属于自己的时间"写进家庭日历，视为不可挪用项', '建立母亲之外的社会角色（社群、志愿、职业）', '把恢复经验传递给新妈妈——利他是意义感的重要来源']
      ]].map((p) => `<h3>${esc(p[0])}</h3><p>${esc(p[1])}</p><ul>${p[2].map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`).join('')
    };

    return {
      title: '快乐妈妈 · 心理支持与恢复计划',
      subtitle: D.fmt(new Date(), 'cn'),
      meta: prof ? prof.tags : [],
      sections: [ch1, ch2, ch3, ch4, ch5, ch6],
      refs: KB.refList(['sdt', 'perma', 'attachment', 'selfCompassion', 'cbt', 'mindfulness', 'gottman', 'chapman', 'stress'])
    };
  }

  /* ---------- 心情记录 ---------- */
  function moodCard(root, onChange) {
    const box = el('div', { class: 'card' });
    const today = D.today();
    const has = mood.all().some((m) => m.date === today);
    box.innerHTML = `<div class="row"><b style="font-size:15px">今天的心情</b><span class="spacer"></span>
      <span class="tiny muted">${has ? '今日已记录' : ''}</span></div>
      <div class="chips" id="mv" style="margin-top:10px">
        ${MOODS.map((m, i) => `<button class="chip" data-v="${i + 1}">${esc(m)}</button>`).join('')}
      </div>`;
    box.querySelectorAll('#mv .chip').forEach((b) => b.onclick = () => {
      box.querySelectorAll('#mv .chip').forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
      mood.add(parseInt(b.dataset.v, 10));
      Haptics.ok(); toast('已记录'); onChange && onChange();
    });
    root.appendChild(box);

    const all = mood.all();
    if (all.length) {
      // 方块图：不同心情对应不同颜色
      const recs = all.slice(-40);
      const grid = el('div', { class: 'mood-grid' });
      recs.forEach((m) => {
        const cell = el('div', { class: 'mood-cell', title: D.fmt(m.date, 'cn') + ' · ' + MOODS[m.v - 1] });
        cell.style.background = MOOD_COLORS[(m.v - 1)] || 'var(--chip)';
        grid.appendChild(cell);
      });
      const rem = (10 - (recs.length % 10)) % 10;
      for (let i = 0; i < rem; i++) grid.appendChild(el('div', { class: 'mood-cell empty' }));
      root.appendChild(grid);
      const legend = el('div', { class: 'mood-legend' });
      legend.innerHTML = MOODS.map((m, i) => `<span><i style="background:${MOOD_COLORS[i]}"></i>${esc(m)}</span>`).join('');
      root.appendChild(legend);
    }
    if (all.length >= 2) {
      const c = el('div', { class: 'card' });
      c.innerHTML = `<b style="font-size:14.5px">近 ${Math.min(30, all.length)} 天心情趋势</b><div class="chart-box" id="mc" style="margin-top:10px"></div>`;
      root.appendChild(c);
      const data = all.slice(-30);
      Charts.line(c.querySelector('#mc'), {
        labels: data.map((d) => D.fmt(d.date, 'md')),
        series: [{ data: data.map((d) => d.v) }], h: 170
      });
    }
  }

  /* ---------- 模块 ---------- */
  App.register('mother', {
    id: 'joy', rn: 'm.joy', title: '快乐妈妈', icon: 'leaf',
    desc: '中西结合的心理支持体系 · 平衡建议 · 阶段性恢复计划',
    open(ctx) {
      const wrap = el('div', { class: 'stack' });
      ctx.root.appendChild(wrap);
      const redraw = () => { ctx.root.innerHTML = ''; App.registeredOpen && 0; };
      const prof = profile();

      if (!prof) {
        const n = el('div', { class: 'note warn' });
        n.innerHTML = `尚未完成「个人背景设定」，以下为通用版本建议。完成设定后可获得针对你的分析。`;
        wrap.appendChild(n);
        const b = el('button', { class: 'btn primary block' }, '去完成背景设定');
        b.onclick = () => MotherGate.open();
        wrap.appendChild(b);
      }

      moodCard(wrap, () => { ctx.root.innerHTML = ''; render(ctx); });

      function render(c) {
        const prof2 = profile();
        const rep = build(prof2);
        const box = el('div');
        box.innerHTML = `<div class="report">${rep.sections.map((s) => `<h4>${esc(s.title)}</h4>${s.html}`).join('')}</div>
          <div class="refs"><h4>参考来源</h4><ol>${rep.refs.map((r) => `<li>${esc(r.n)}　<a href="${esc(r.u)}" target="_blank">${esc(r.u)}</a></li>`).join('')}</ol></div>
          <div class="btn-row" style="margin-top:16px">
            <button class="btn primary" id="pdf">导出 PDF</button>
            <button class="btn" id="docx">导出 DOCX</button>
          </div>`;
        c.root.appendChild(box);
        box.querySelector('#pdf').onclick = () => Exp.pdf(Exp.reportHtml(rep), { title: '快乐妈妈 · 心理支持计划' });
        box.querySelector('#docx').onclick = () => {
          const blocks = [{ t: 'h1', s: '快乐妈妈 · 心理支持与恢复计划' }];
          blocks.push({ t: 'quote', s: D.fmt(new Date(), 'cn') });
          rep.sections.forEach((s) => {
            blocks.push({ t: 'h2', s: s.title });
            s.html.replace(/<h3>(.*?)<\/h3>/g, '\n§$1\n')
              .replace(/<li>/g, '\n· ').replace(/<[^>]+>/g, '')
              .split('\n').map((x) => x.trim()).filter(Boolean)
              .forEach((x) => blocks.push({ t: x.startsWith('§') ? 'h2' : x.startsWith('·') ? 'li' : 'p', s: x.replace(/^[§·]\s?/, '') }));
          });
          blocks.push({ t: 'page' });
          blocks.push({ t: 'h2', s: '参考来源' });
          rep.refs.forEach((r) => blocks.push({ t: 'li', s: r.n + ' ' + r.u }));
          Exp.docx('快乐妈妈计划', blocks, '快乐妈妈-心理支持计划.docx');
          toast('已导出 DOCX');
        };
      }
      render(ctx);
      void redraw; void prof;
    }
  });

  window.MotherJoy = { build, mood };
})();
