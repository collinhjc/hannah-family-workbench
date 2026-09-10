/* ============================================================
   bingo-essay.js · 散文写作（10 种大师文风 · 素材取自真实生活记录）
   ============================================================ */
(function () {
  const STYLE_LIST = [
    ['luxun', '鲁迅', '冷峻深刻 · 针砭时弊'],
    ['zhuziqing', '朱自清', '细腻清新 · 情景交融'],
    ['mopa', '莫泊桑', '现实主义 · 细节丰富'],
    ['gaook', '高尔基', '浪漫主义 · 富有激情'],
    ['hemingway', '海明威', '简洁硬朗 · 冰山理论'],
    ['zhangailing', '张爱玲', '细腻苍凉 · 都市情怀'],
    ['laoshe', '老舍', '京味幽默 · 平民视角'],
    ['bajin', '巴金', '激情澎湃 · 理想主义'],
    ['xiaohong', '萧红', '质朴诗意 · 女性视角'],
    ['suzhou', '汪曾祺', '淡雅从容 · 人间烟火']
  ];

  /* ---------- 素材采集 ---------- */
  async function collect(range) {
    const from = range.from, to = range.to;
    const inRange = (d) => (!from || d >= from) && (!to || d <= to);
    const mats = { photos: [], notes: [], moods: [], raw: range.raw || '' };
    const ps = await DB.all('photos').catch(() => []);
    (ps || []).forEach((p) => { if (inRange(p.day)) mats.photos.push(p); });
    (Store.get('d.records', []) || []).forEach((r) => { if (inRange(r.date) && r.note) mats.notes.push({ date: r.date, text: r.note }); });
    (Store.get('m.mood', []) || []).forEach((m) => { if (inRange(m.date) && m.note) mats.moods.push({ date: m.date, text: m.note }); });
    (Store.get('d.records', []) || []).forEach((r) => {
      if (inRange(r.date) && (r.h || r.w)) mats.notes.push({ date: r.date, text: `身高${r.h || '—'}厘米，体重${r.w || '—'}公斤` });
    });
    return mats;
  }

  /* ---------- 生成 ---------- */
  function rnd(arr, seed) { return arr[Math.abs(hash(seed)) % arr.length]; }
  function hash(s) { let h = 0; for (let i = 0; i < String(s).length; i++) h = (h * 31 + String(s).charCodeAt(i)) | 0; return h; }
  function pickN(arr, n) { const a = arr.slice(); const out = []; while (a.length && out.length < n) out.push(a.splice(Math.abs(hash(a.length + out.length)) % a.length, 1)[0]); return out; }

  function titleFor(k, m, ctx) {
    const t = {
      luxun: ['关于' + ctx.topic + '的闲话', ctx.topic + '小记'],
      zhuziqing: [ctx.topic + '的光影', '那些' + ctx.topic + '的日子'],
      mopa: [ctx.topic, ctx.sceneBare + '的那一天'],
      gaook: [ctx.topic + '之歌', '致' + ctx.topic],
      hemingway: [ctx.topic, '在' + ctx.sceneBare],
      zhangailing: [ctx.topic + '的碎影', '旧时光里的' + ctx.topic],
      laoshe: [ctx.topic + '那些事儿', '聊聊' + ctx.topic],
      bajin: [ctx.topic + '啊', '为' + ctx.topic + '而歌'],
      xiaohong: [ctx.topic + '的小日子', ctx.sceneBare + '的下午'],
      suzhou: [ctx.topic + '小记', '闲话' + ctx.topic]
    };
    return rnd(t[k] || [ctx.topic], ctx.topic + k);
  }

  function generate(k, m, range) {
    const S = KB.PROSE[k] || KB.PROSE.zhuziqing;
    const topics = Array.from(new Set(m.photos.map((p) => p.topic).filter(Boolean)));
    const notes = m.notes.map((n) => n.text);
    const moods = m.moods.map((x) => x.text);
    const raws = m.raw ? m.raw.split(/[；;。\n]+/).map((s) => s.trim()).filter(Boolean) : [];
    const dates = m.photos.map((p) => p.day).concat(m.notes.map((n) => n.date)).sort();
    const ctx = {
      topic: topics[0] || range.topic || '生活',
      scene: topics[0] ? '「' + topics[0] + '」' : (range.topic ? '「' + range.topic + '」' : ''),
      sceneBare: topics[0] || range.topic || '那个下午',
      time: dates[0] ? D.fmt(dates[0], 'cn') : range.from ? D.fmt(range.from, 'cn') : '那阵子',
      time2: dates[dates.length - 1] ? D.fmt(dates[dates.length - 1], 'cn') : '后来',
      details: pickN(notes.concat(raws, moods), 4),
      n: m.photos.length,
      words: S.words || []
    };
    if (ctx.details.length < 4) ctx.details = ctx.details.concat(['日子一天天过去', '她又长大了一点', '窗外的光换了几回']).slice(0, 4);
    const w = (i) => ctx.words[i % Math.max(1, ctx.words.length)] || '';

    const P = [];
    const d0 = ctx.details[0] || '', d1 = ctx.details[1] || '', d2 = ctx.details[2] || '', d3 = ctx.details[3] || '';

    if (k === 'luxun') {
      P.push(`我家的日子，${w(0)}是两样的：一样是过给人看的，一样是过给自己的。${ctx.time}这一天，${d0}。`);
      P.push(`我向来不大相信"岁月静好"这类话。${d1}；${d2}。然而也正因为如此，才知道所谓安稳，不过是有人在暗处把碎屑一件件拾起来。`);
      P.push(`${w(1)}，她并不懂得这些。她只是${d3}。孩子的世界里没有隐喻，一个下午就是一整个下午。`);
      P.push(`我想，所谓父母，大约就是把隐喻咽下去，把日子煮成粥的人。${ctx.time2}，仍然如此。`);
    } else if (k === 'zhuziqing') {
      P.push(`${ctx.time}，风是软的，光是${w(0)}地淡。${d0}，一切都像刚洗过似的，干干净净地铺在那里。`);
      P.push(`她${d1}。我坐在旁边看着，忽然觉得日子是可以这样慢的——慢到能听见水开的声音，慢到能数清窗台上落了几回光。`);
      P.push(`${w(1)}，${d2}。这些细碎的事，本没有什么可记的；可是它们凑在一起，就成了日子。`);
      P.push(`等到${ctx.time2}，大约也会忘记今天说过什么。但那天的光，${w(2)}是记得的。`);
    } else if (k === 'mopa') {
      P.push(`${ctx.time}的早晨，屋里照例是很安静的。${d0}。桌上摆着昨夜剩下的半杯水，杯子边上有一圈浅浅的印子。`);
      P.push(`她${d1}。这个动作她做了许多遍，每一遍都做得认真，仿佛头一回做似的。${d2}。`);
      P.push(`我们以为日子是重复的，其实并不。每一天都有它自己不易察觉的差别，只是多数人懒得去看。`);
      P.push(`${ctx.time2}，再看这些，才明白所谓生活，不过是由无数个"照例"堆起来的。`);
    } else if (k === 'gaook') {
      P.push(`在那些${w(0)}燃烧的日子里，${d0}！我看见生活张开它的手臂，把光一股脑儿地倒进这间小小的屋子。`);
      P.push(`${d1}，${d2}。这不是小事，这是生命在向前奔涌！`);
      P.push(`让风来得更猛烈些吧！她${d3}，像一株不肯低头的幼苗，把根须拼命往土里扎。`);
      P.push(`我愿把这一切都唱出来——为${ctx.topic}，为每一个不肯敷衍的清晨，为我们${w(1)}相信的明天。`);
    } else if (k === 'hemingway') {
      P.push(`${ctx.time}。${d0}。天气很好。`);
      P.push(`她${d1}。我看着，没有说话。`);
      P.push(`${d2}。屋子里很静，光落在地板上，一格一格的。`);
      P.push(`后来${d3}。我们没有庆祝什么。日子本来就不必庆祝。`);
      P.push(`她会长大。我会老。中间这些天，就是全部了。这就够了。`);
    } else if (k === 'zhangailing') {
      P.push(`${ctx.time}的下午，屋里有一种${w(0)}的气味，像放久了的樟脑，又像晒过的棉布。${d0}。`);
      P.push(`我看见她${d1}，忽然心里一惊——原来人是这样一点一点被日子偷走的，而我们还在计算着丢失了多少。`);
      P.push(`${d2}。${w(1)}，这些细枝末节，在当时看来是最不要紧的，过后才知是最要紧的。`);
      P.push(`${ctx.time2}，灯下的影子长得有些${w(2)}。我想，所谓岁月静好，大约就是有人替你把苍凉都挡在了窗外。`);
    } else if (k === 'laoshe') {
      P.push(`${ctx.time}那天，屋里屋外都挺热闹。${d0}，这事儿搁谁家不算新鲜，搁我们家就挺有意思。`);
      P.push(`她${d1}，那股子认真劲儿，甭提了。${d2}。你说这叫什么？这就叫日子。`);
      P.push(`过日子嘛，哪有那么多讲究。饿了吃，困了睡，看着孩子一天一个样儿，心里头就${w(0)}踏实。`);
      P.push(`到${ctx.time2}再回头看，其实也没什么大事儿，可就是这些小事情，凑成了我们这一家子。`);
    } else if (k === 'bajin') {
      P.push(`我常常想，生命究竟是什么？${ctx.time}这一天，我找到了答案的一部分：${d0}。`);
      P.push(`${d1}！${d2}！这不是琐碎，这是燃烧，是生命对生命最热烈的应答！`);
      P.push(`我愿做那个提灯的人。哪怕光很微弱，也要把她脚下的路照得${w(0)}亮一些。`);
      P.push(`相信吧，${w(1)}相信！到${ctx.time2}，我们还会站在这里，还会这样热烈地活着。`);
    } else if (k === 'xiaohong') {
      P.push(`${ctx.time}，院子里有风。${d0}。`);
      P.push(`她就那么${d1}，也不说话，也不着急。小孩子的时间是长的，一个上午能抵得上大人的一年。`);
      P.push(`${d2}。我想起自己小的时候，也是这样，蹲在地上看蚂蚁，一看就是半天。`);
      P.push(`日子就这样${w(0)}地过去了。等到${ctx.time2}，她还记不记得这个下午呢？${w(1)}是不记得了。可我记得。`);
    } else if (k === 'suzhou') {
      P.push(`${ctx.time}，天气不错。${d0}。这样的日子，最适合做点没什么用处的闲事。`);
      P.push(`她${d1}。${d2}。家常的日子，就是这样，没什么稀奇，可是耐看。`);
      P.push(`午饭吃了什么，已经记不清了。${w(0)}是寻常的一点味道，清淡，可是踏实。`);
      P.push(`到${ctx.time2}，天还亮着。我想，人生在世，也不过就是几个这样的下午罢了。`);
    } else {
      P.push(`${ctx.time}，${d0}。${w(0)}地，日子就这样铺开了。`);
      P.push(`她${d1}。${d2}。`);
      P.push(`${d3}。许多年以后再想起，大约只剩下这一点点影子了。`);
      P.push(`${ctx.time2}，一切如常。这就很好。`);
    }

    if (ctx.n > 0 && ctx.scene) {
      P.splice(P.length - 1, 0, `相册里存着 ${ctx.n} 张照片，${ctx.scene}那一张，我翻来覆去看了许多回。`);
    }
    return { title: titleFor(k, m, ctx), text: P.join('\n\n'), styleName: S.n, tag: S.tag };
  }

  /* ---------- 模块 ---------- */
  function home(ctx) {
    const wrap = el('div', { class: 'stack' });
    ctx.root.appendChild(wrap);

    const src = el('div', { class: 'card' });
    src.innerHTML = `<b style="font-size:15px">第一步 · 选择素材</b>
      <div class="field" style="margin-top:12px"><label>起始日期</label><input class="input" type="date" id="fr" value=""></div>
      <div class="field"><label>结束日期</label><input class="input" type="date" id="to" value="${D.today()}"></div>
      <div class="field"><label>生活主题（用于标题与场景）</label><input class="input" id="tp" placeholder="如：带她去看海 / 搬进新家"></div>
      <div class="field"><label>补充素材（备忘录、想写进去的细节）</label>
        <textarea class="textarea" id="raw" placeholder="她第一次自己吃完一碗饭；楼下那棵树开花了；妈妈那天很累却还是笑了…"></textarea></div>
      <button class="btn ghost block" id="scan">看看这段时间有多少素材</button>
      <div id="stat" class="tiny muted" style="margin-top:8px"></div>`;
    wrap.appendChild(src);

    const styleBox = el('div');
    styleBox.innerHTML = `<div class="sec"><h3>第二步 · 选择文风</h3><span class="sub">10 位大师</span></div>
      <div class="chips" id="sl">
        ${STYLE_LIST.map((s, i) => `<button class="chip${i === 1 ? ' on' : ''}" data-k="${s[0]}">${esc(s[1])}</button>`).join('')}
      </div>
      <div class="card" id="sd" style="margin-top:12px"></div>`;
    wrap.appendChild(styleBox);

    const act = el('button', { class: 'btn primary block' }, '生成散文');
    wrap.appendChild(act);

    const out = el('div');
    wrap.appendChild(out);

    const drawStyleDesc = () => {
      const k = styleBox.querySelector('#sl .chip.on').dataset.k;
      const S = KB.PROSE[k];
      styleBox.querySelector('#sd').innerHTML = `<b>${esc(S.n)}</b> <span class="tiny muted">${esc(S.tag)}</span>
        <div class="tiny muted" style="margin-top:8px;line-height:1.8">特质：${esc(S.traits.join('、'))}</div>
        <div class="tiny muted" style="margin-top:4px;line-height:1.8">节奏：${esc(S.rhythm)}</div>
        <div style="margin-top:8px;font-size:13px;line-height:1.8;color:var(--fg-2)">代表作式开头：“${esc(S.open)}”</div>`;
    };
    styleBox.querySelectorAll('#sl .chip').forEach((b) => b.onclick = () => {
      styleBox.querySelectorAll('#sl .chip').forEach((x) => x.classList.remove('on'));
      b.classList.add('on'); Haptics.tap(); drawStyleDesc();
    });
    drawStyleDesc();

    src.querySelector('#scan').onclick = async () => {
      const range = {
        from: src.querySelector('#fr').value, to: src.querySelector('#to').value,
        topic: src.querySelector('#tp').value.trim(), raw: src.querySelector('#raw').value.trim()
      };
      const m = await collect(range);
      src.querySelector('#stat').textContent =
        `素材统计：照片 ${m.photos.length} 张 · 成长记录 ${m.notes.length} 条 · 心情记录 ${m.moods.length} 条` +
        (m.raw ? ' · 自定义素材 1 段' : '');
    };

    act.onclick = async () => {
      const range = {
        from: src.querySelector('#fr').value, to: src.querySelector('#to').value,
        topic: src.querySelector('#tp').value.trim(), raw: src.querySelector('#raw').value.trim()
      };
      const k = styleBox.querySelector('#sl .chip.on').dataset.k;
      const m = await collect(range);
      let res = generate(k, m, range);
      out.innerHTML = `<div class="sec"><h3>成稿</h3><span class="sub">${esc(res.styleName)}</span></div>
        <div class="card">
          <b style="font-size:18px;display:block;margin-bottom:12px" id="ttl">${esc(res.title)}</b>
          <div class="report" id="txt">${res.text.split('\n\n').map((p) => `<p>${esc(p)}</p>`).join('')}</div>
        </div>
        <div class="btn-row" style="margin-top:12px">
          <button class="btn" id="regen">换一版</button>
          <button class="btn primary" id="exp">导出 DOCX</button>
        </div>
        <div class="btn-row" style="margin-top:10px">
          <button class="btn ghost" id="cp">复制文字</button>
          <button class="btn ghost" id="sh">分享</button>
        </div>`;
      const reroll = () => {
        res = generate(k, m, Object.assign({}, range, { salt: Math.random() }));
        out.querySelector('#ttl').textContent = res.title;
        out.querySelector('#txt').innerHTML = res.text.split('\n\n').map((p) => `<p>${esc(p)}</p>`).join('');
      };
      out.querySelector('#regen').onclick = reroll;
      out.querySelector('#cp').onclick = () => Exp.copy(res.title + '\n\n' + res.text);
      out.querySelector('#sh').onclick = () => Exp.panel({
        title: '分享散文', desc: '可导出 DOCX 或分享文字',
        text: res.title + '\n\n' + res.text,
        onPdf: () => exportDocx(res)
      });
      out.querySelector('#exp').onclick = () => exportDocx(res);
      out.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    function exportDocx(res) {
      const blocks = Exp.proseBlocks(res.title, res.styleName + ' · ' + res.tag,
        res.text, ['本文由「家庭工作台」依据用户本地生活素材，以' + res.styleName + '文风生成。',
          '生成时间：' + D.fmt(new Date(), 'time'), '素材来源：本机照片与记录，未上传。']);
      Exp.docx(res.title, blocks, res.title + '.docx');
      toast('已导出 DOCX');
    }
  }

  App.register('bingo', {
    id: 'essay', rn: 'b.essay', title: '散文写作', icon: 'pen',
    desc: '10 位大师文风 · 素材取自你的相册与记录 · 导出 DOCX',
    open: home
  });

  window.BingoEssay = { generate, collect, STYLE_LIST };
})();
