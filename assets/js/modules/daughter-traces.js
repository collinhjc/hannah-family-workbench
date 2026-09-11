/* ============================================================
   daughter-traces.js · 成长痕迹（照片归类 / 电子相册 / 影集视频）
   归类维度：时间逻辑（拍摄日期）· 内容逻辑（主题标签）· 参与人员
   ============================================================ */
(function () {
  const STORE = 'photos';
  const TOPICS = ['第一次翻身', '第一次坐', '第一次爬', '第一次走路', '第一次叫妈妈', '亲子互动', '户外活动',
    '吃饭时刻', '睡觉时刻', '洗澡时刻', '生日', '节日', '旅行', '家人合影', '哭闹瞬间', '其他'];
  const PEOPLE = ['和妈妈', '和爸爸', '和爷爷奶奶', '和外公外婆', '全家福', '和小伙伴', '独自一人'];

  const Photos = {
    all: () => DB.all(STORE).then((a) => (a || []).sort((x, y) => (x.date < y.date ? 1 : -1))),
    get: (id) => DB.get(STORE, id),
    put: (p) => DB.put(STORE, p),
    del: (id) => DB.del(STORE, id),
    clear: () => DB.clear(STORE)
  };
  const Albums = {
    all: () => DB.all('albums'),
    put: (a) => DB.put('albums', a),
    del: (id) => DB.del('albums', id)
  };

  /* ---------- 图片源（容错：缺失缩略图时用透明占位，避免 404） ---------- */
  const PH = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1" fill="#EFE7DE"/></svg>');
  const psrc = (p, big) => (big ? (p && (p.big || p.thumb)) : (p && (p.thumb || p.big))) || PH;

  /* ---------- 时间归档键 ---------- */
  function timeKey(dateStr) {
    const p = Store.get('d.profile', null);
    if (p && p.birth) {
      const d = D.days(p.birth, dateStr);
      if (d >= 0) return D.stageOf(d);
    }
    const dt = D.parse(dateStr) || new Date();
    return `${dt.getFullYear()}年${dt.getMonth() + 1}月`;
  }

  /* ---------- 简易图像特征（本地启发式，辅助归类建议） ---------- */
  function guessTopic(img) {
    if (!img) return null;
    const c = document.createElement('canvas');
    const w = 64, h = 64;
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0, w, h);
    let d;
    try { d = x.getImageData(0, 0, w, h).data; } catch (e) { return null; }
    let r = 0, g = 0, b = 0, bright = 0;
    for (let i = 0; i < d.length; i += 4) {
      r += d[i]; g += d[i + 1]; b += d[i + 2];
      bright += (d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114);
    }
    const n = d.length / 4;
    r /= n; g /= n; b /= n; bright /= n;
    // 户外：亮度高且蓝绿通道占优
    if (bright > 150 && (b + g) / 2 > r + 6) return '户外活动';
    if (bright < 70) return '睡觉时刻';
    return null;
  }

  /* ---------- 导入 ---------- */
  async function importPhotos(onProgress, onDone) {
    const files = await Files.pick(true, 'image/*');
    if (!files.length) { onDone && onDone(0, []); return; }
    const ids = [];
    let n = 0;
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      try {
        const date = await Files.shotDate(f);
        const img = await Files.toImage(f);
        const thumb = await Files.thumb(f, 420);
        const big = await Files.thumb(f, 1024);
        const guess = guessTopic(img);
        const id = uid();
        await Photos.put({
          id, name: f.name || ('photo_' + id), date: D.fmt(date, 'time'),
          day: D.fmt(date), thumb, big,
          topic: guess || '', tags: guess ? [guess] : [], people: '',
          timeKey: timeKey(D.fmt(date)),
          w: img.width, h: img.height
        });
        ids.push(id);
        n++;
      } catch (e) { console.warn(e); }
      onProgress && onProgress((i + 1) / files.length);
    }
    onDone && onDone(n, ids);
  }

  /* ---------- 上传后批量分类标签 ---------- */
  async function pickBatchTags(ids, onDone) {
    const done = () => { onDone && onDone(); };
    if (!ids || !ids.length) { done(); return; }
    const body = el('div', { class: 'stack' });
    body.innerHTML = `
      <p class="small muted" style="margin:0 0 2px;line-height:1.75">
        给刚导入的 <b>${ids.length}</b> 张照片批量加分类标签。可多选，<b>第一个</b>作为主分类；
        之后可在「按内容 / 按人物」相册查看，也可打开单张照片随时修改。</p>
      <div class="field"><label>内容标签（可多选）</label>
        <div class="chips" id="btp">${TOPICS.map((t) => `<button class="chip mini" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      </div>
      <div class="field"><label>参与人员（单选，可跳过）</label>
        <div class="chips" id="bpp">${PEOPLE.map((t) => `<button class="chip mini" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      </div>
      <div class="btn-row"><button class="btn ghost" id="skip">暂不分类</button>
      <button class="btn primary" id="ok">保存标签</button></div>`;
    const s = Sheet.open({ title: '照片分类标签', body });
    const topics = [];
    let people = '';
    body.querySelectorAll('#btp .chip').forEach((b) => b.onclick = () => {
      const t = b.dataset.t, i = topics.indexOf(t);
      if (i >= 0) { topics.splice(i, 1); b.classList.remove('on'); }
      else { topics.push(t); b.classList.add('on'); }
      Haptics.tap();
    });
    body.querySelectorAll('#bpp .chip').forEach((b) => b.onclick = () => {
      body.querySelectorAll('#bpp .chip').forEach((x) => x.classList.remove('on'));
      b.classList.add('on'); people = b.dataset.t; Haptics.tap();
    });
    body.querySelector('#skip').onclick = () => { s.close(); done(); };
    body.querySelector('#ok').onclick = async () => {
      s.close();
      if (!topics.length && !people) { done(); return; }
      let k = 0;
      for (let i = 0; i < ids.length; i++) {
        try {
          const p = await Photos.get(ids[i]);
          if (!p) continue;
          if (topics.length) { p.tags = topics.slice(); p.topic = topics[0]; }
          if (people) p.people = people;
          await Photos.put(p); k++;
        } catch (e) { }
      }
      toast(k ? '已为 ' + k + ' 张照片加上标签' : '标签未更新');
      Haptics.ok(); done();
    };
  }

  /* ---------- 相册聚合 ---------- */
  async function buildTimeAlbums(photos) {
    const map = {};
    photos.forEach((p) => {
      const k = p.timeKey || timeKey(p.day);
      (map[k] = map[k] || []).push(p);
    });
    return Object.keys(map).map((k) => ({
      id: 'time:' + k, name: k, kind: 'time',
      desc: `${map[k].length} 张 · ${map[k][map[k].length - 1].day} 起`,
      photos: map[k].sort((a, b) => (a.day < b.day ? -1 : 1))
    }));
  }
  async function buildTopicAlbums(photos) {
    const map = {};
    photos.forEach((p) => {
      const ks = (p.tags && p.tags.length) ? p.tags : [p.topic || '未分类'];
      ks.forEach((k0) => {
        const k = k0 || '未分类';
        (map[k] = map[k] || []).push(p);
      });
    });
    return Object.keys(map).map((k) => ({
      id: 'topic:' + k, name: k, kind: 'topic',
      desc: `${map[k].length} 张`, photos: map[k].sort((a, b) => (a.day < b.day ? -1 : 1))
    }));
  }
  async function buildPeopleAlbums(photos) {
    const map = {};
    photos.forEach((p) => { const k = p.people || '未标注'; (map[k] = map[k] || []).push(p); });
    return Object.keys(map).filter((k) => k !== '未标注').map((k) => ({
      id: 'people:' + k, name: k, kind: 'people', desc: `${map[k].length} 张`,
      photos: map[k].sort((a, b) => (a.day < b.day ? -1 : 1))
    }));
  }

  /* ---------- 单张照片编辑 ---------- */
  function editPhoto(p, onChange) {
    const body = el('div', { class: 'stack' });
    body.innerHTML = `
      <img src="${psrc(p,1)}" style="width:100%;border-radius:16px">
      <div class="tiny muted">拍摄时间：${esc(p.date)} ${p.timeKey ? '· 归档：' + esc(p.timeKey) : ''}</div>
      <div class="field"><label>内容标签（主题相册）</label>
        <div class="chips" id="tp">${TOPICS.map((t) => `<button class="chip mini${p.topic === t ? ' on' : ''}" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      </div>
      <div class="field"><label>参与人员（人物相册）</label>
        <div class="chips" id="pp">${PEOPLE.map((t) => `<button class="chip mini${p.people === t ? ' on' : ''}" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      </div>
      <div class="btn-row"><button class="btn danger" id="del">删除这张</button>
      <button class="btn primary" id="ok">完成</button></div>`;
    const s = Sheet.open({ title: '照片信息', body });
    let topic = p.topic || '', people = p.people || '';
    body.querySelectorAll('#tp .chip').forEach((b) => b.onclick = () => {
      body.querySelectorAll('#tp .chip').forEach((x) => x.classList.remove('on'));
      b.classList.add('on'); topic = b.dataset.t;
    });
    body.querySelectorAll('#pp .chip').forEach((b) => b.onclick = () => {
      body.querySelectorAll('#pp .chip').forEach((x) => x.classList.remove('on'));
      b.classList.add('on'); people = b.dataset.t;
    });
    body.querySelector('#del').onclick = async () => {
      if (await Modal.confirm('删除这张照片？', '确认', '删除')) { await Photos.del(p.id); s.close(); onChange && onChange(); }
    };
    body.querySelector('#ok').onclick = async () => {
      p.topic = topic; p.tags = topic ? [topic] : []; p.people = people;
      await Photos.put(p); s.close(); onChange && onChange();
    };
  }

  /* ---------- 相册详情页 ---------- */
  function openAlbum(album) {
    View.open({
      title: album.name, build(ctx) {
        const wrap = el('div', { class: 'stack' });
        ctx.root.appendChild(wrap);
        const grid = el('div', { class: 'photo-grid' });
        const draw = () => {
          grid.innerHTML = album.photos.map((p) => `
            <div class="ph" data-id="${p.id}">
              <img src="${psrc(p)}" loading="lazy">
              ${p.topic ? `<div class="cap">${esc(p.topic)}</div>` : ''}
            </div>`).join('');
          grid.querySelectorAll('.ph').forEach((n) => n.onclick = () => {
            const p = album.photos.find((x) => x.id === n.dataset.id);
            editPhoto(p, async () => {
              const ps = await DB.all('photos') || [];
              const ids = ps.map((x) => x.id);
              album.photos = album.photos.filter((a) => ids.indexOf(a.id) >= 0)
                .map((a) => ps.find((y) => y.id === a.id));
              draw();
            });
          });
        };
        draw();

        const head = el('div', { class: 'card' });
        head.innerHTML = `<b style="font-size:16px">${esc(album.name)}</b>
          <div class="tiny muted" style="margin-top:4px">${esc(album.desc || '')}</div>
          <div class="btn-row" style="margin-top:12px">
            <button class="btn primary" id="mkVideo">生成影集视频</button>
            <button class="btn" id="expAlbum">导出相册</button>
          </div>
          <p class="tiny muted" style="margin:10px 0 0;line-height:1.7">每个相册可一键生成带配乐与字幕的短视频（MP4），也可导出为可浏览网页或 PDF。</p>`;
        wrap.appendChild(head);

        const vidBox = el('div');
        wrap.appendChild(vidBox);
        wrap.appendChild(grid);

        head.querySelector('#mkVideo').onclick = () => videoPanel(album, vidBox);
        head.querySelector('#expAlbum').onclick = () => exportPanel(album);
      }
    });
  }

  /* ---------- 视频生成面板 ---------- */
  function videoPanel(album, box) {
    const body = el('div', { class: 'stack' });
    body.innerHTML = `
      <div class="field"><label>背景音乐</label>
        <div class="chips" id="mus">${Music.STYLES.map((s, i) =>
      `<button class="chip${i === 0 ? ' on' : ''}" data-m="${s.id}">${esc(s.name)}</button>`).join('')}</div>
        <button class="btn sm ghost" id="preview" style="margin-top:8px">试听</button>
      </div>
      <div class="field"><label>字幕风格</label>
        <div class="chips" id="sub">${VideoMaker.SUB_STYLES.map((s, i) =>
        `<button class="chip${i === 0 ? ' on' : ''}" data-s="${s.id}">${esc(s.n)}</button>`).join('')}</div>
      </div>
      <div class="field"><label>剪辑风格</label>
        <div class="chips" id="clip">${VideoMaker.CLIPS.map((s, i) =>
          `<button class="chip${i === 1 ? ' on' : ''}" data-c="${s.id}">${esc(s.n)}</button>`).join('')}</div>
      </div>
      <div class="field"><label>画面尺寸</label>
        <div class="chips" id="size">${VideoMaker.SIZES.map((s, i) =>
          `<button class="chip${i === 0 ? ' on' : ''}" data-z="${s.id}">${esc(s.n)}</button>`).join('')}</div>
      </div>
      <button class="btn primary block" id="go">开始生成（${album.photos.length} 张）</button>
      <p class="tiny muted center">生成过程在手机本地完成，不上传任何内容。</p>`;
    const s = Sheet.open({ title: '生成影集视频', body });
    const pick = (sel) => body.querySelector(sel + ' .chip.on').dataset[sel.slice(1, 2) === 'm' ? 'm' : sel.slice(1, 2)];
    ['mus', 'sub', 'clip', 'size'].forEach((id) => {
      body.querySelectorAll('#' + id + ' .chip').forEach((b) => b.onclick = () => {
        body.querySelectorAll('#' + id + ' .chip').forEach((x) => x.classList.remove('on'));
        b.classList.add('on');
      });
    });
    body.querySelector('#preview').onclick = () => {
      Music.preview(body.querySelector('#mus .chip.on').dataset.m, 8);
      toast('试听中…');
    };
    body.querySelector('#go').onclick = async () => {
      s.close();
      const music = body.querySelector('#mus .chip.on').dataset.m;
      const sub = body.querySelector('#sub .chip.on').dataset.s;
      const clip = body.querySelector('#clip .chip.on').dataset.c;
      const size = body.querySelector('#size .chip.on').dataset.z;
      box.innerHTML = `<div class="progress-wrap"><div class="loading"><span class="spin"></span>正在合成影集…</div>
        <div class="bar"><i id="pb"></i></div><div class="tiny muted" id="pt" style="margin-top:8px">0%</div></div>`;
      const bar = box.querySelector('#pb'), txt = box.querySelector('#pt');
      try {
        const items = album.photos.map((p) => ({ src: p.big || p.thumb, caption: captionFor(p) }));
        const r = await VideoMaker.render({
          items, music, subStyle: sub, clip, size,
          title: album.name, subtitle: album.desc || '',
          endText: '愿这些瞬间，被时光温柔收藏',
          onProgress: (p2) => { bar.style.width = (p2 * 100).toFixed(0) + '%'; txt.textContent = (p2 * 100).toFixed(0) + '%'; }
        });
        box.innerHTML = `<div class="card">
          <b>影集已生成</b>
          <div class="tiny muted" style="margin:6px 0 12px">${(r.blob.size / 1048576).toFixed(1)} MB · ${esc(r.mime)}</div>
          <video src="${r.url}" controls playsinline style="width:100%;border-radius:14px"></video>
          <div class="btn-row" style="margin-top:12px">
            <button class="btn primary" id="sv">保存/分享</button>
          </div></div>`;
        box.querySelector('#sv').onclick = () => Exp.panel({
          title: '导出影集视频', desc: '保存到相册或分享到微信、朋友圈',
          blob: r.blob, name: `${album.name}-影集.${r.ext}`
        });
      } catch (e) {
        box.innerHTML = `<div class="empty"><p>生成失败：${esc(e.message)}<br><span class="tiny">若浏览器不支持录制，可改用「导出相册」生成 PDF 影集。</span></p></div>`;
      }
    };
    void pick;
  }
  function captionFor(p) {
    if (p.topic) return p.topic;
    if (p.timeKey) return p.timeKey + ' 的她';
    return D.fmt(p.day, 'cn');
  }

  /* ---------- 相册导出（网页 / PDF） ---------- */
  function exportPanel(album) {
    const body = el('div', { class: 'stack' });
    body.innerHTML = `
      <button class="btn primary block" data-a="web">导出可浏览网页（HTML）</button>
      <button class="btn block" data-a="pdf">导出 PDF 影集</button>
      <button class="btn ghost block" data-a="jpg">导出首图 JPG</button>`;
    const s = Sheet.open({ title: '导出相册', body });
    body.querySelector('[data-a=web]').onclick = () => { s.close(); exportWeb(album); };
    body.querySelector('[data-a=pdf]').onclick = () => { s.close(); exportPdf(album); };
    body.querySelector('[data-a=jpg]').onclick = async () => {
      s.close();
      const p = album.photos[0]; if (!p) return;
      const img = await Files.toImage(dataURLtoFile(p.big || p.thumb, 'cover.jpg'));
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      c.getContext('2d').drawImage(img, 0, 0);
      Exp.png(c, `${album.name}.jpg`);
    };
  }
  function dataURLtoFile(u, name) {
    const arr = u.split(','), mime = arr[0].match(/:(.*?);/)[1];
    const b = atob(arr[1]); const d = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) d[i] = b.charCodeAt(i);
    return new File([d], name, { type: mime });
  }
  function exportWeb(album) {
    const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <title>${esc(album.name)}</title>
      <style>body{margin:0;background:#FDF6F0;font-family:-apple-system,"PingFang SC",sans-serif;color:#4A342A}
      header{padding:40px 20px;text-align:center}h1{margin:0;font-size:24px;letter-spacing:.06em}
      .sub{color:#A38C7E;font-size:13px;margin-top:8px}
      .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px;padding:12px}
      .g figure{margin:0;border-radius:14px;overflow:hidden;background:#fff;box-shadow:0 6px 18px rgba(226,140,120,.18)}
      .g img{width:100%;display:block}.g figcaption{font-size:11px;padding:6px 8px;color:#8A7365}
      footer{text-align:center;font-size:11px;color:#B5A096;padding:24px}</style></head>
      <body><header><h1>${esc(album.name)}</h1><div class="sub">${esc(album.desc || '')} · 家庭工作台本地生成</div></header>
      <div class="g">${album.photos.map((p) => `<figure><img src="${psrc(p,1)}"><figcaption>${esc(p.topic || D.fmt(p.day, 'cn'))}</figcaption></figure>`).join('')}</div>
      <footer>${esc(D.fmt(new Date(), 'cn'))} · ${album.photos.length} 张</footer></body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    Exp.panel({ title: '网页影集', desc: '保存为单个 HTML 文件，可用浏览器直接打开', blob, name: album.name + '.html' });
  }
  function exportPdf(album) {
    const imgs = album.photos.map((p) => `
      <figure style="margin:0 0 10px;page-break-inside:avoid">
        <img src="${psrc(p,1)}" style="width:100%;border-radius:8px">
        <figcaption style="font-size:9pt;color:#777;text-align:center;margin-top:4px">
          ${esc(p.topic || '')} ${esc(D.fmt(p.day, 'cn'))}</figcaption>
      </figure>`).join('');
    Exp.pdf(Exp.reportHtml({
      title: album.name, subtitle: album.desc || '',
      meta: [`共 ${album.photos.length} 张`, '按拍摄时间排列'],
      cover: true,
      sections: [{ title: '影集', html: `<div style="column-count:2;column-gap:12px">${imgs}</div>` }]
    }), { title: album.name });
  }

  /* ---------- 模块主页 ---------- */
  function home(ctx) {
    const wrap = el('div', { class: 'stack' });
    ctx.root.appendChild(wrap);
    const reload = () => { ctx.root.innerHTML = ''; home(ctx); };

    const top = el('div', { class: 'card' });
    top.innerHTML = `<b style="font-size:15px">读取手机相册</b>
      <p class="tiny muted" style="margin:6px 0 12px;line-height:1.7">
        导入后按 <b>拍摄时间</b> 自动归档（需宝宝出生日期），并可立即批量标注 <b>内容分类标签</b> 与 <b>参与人员</b>。
        所有照片仅存于本机，不会上传。</p>
      <div class="btn-row"><button class="btn primary" id="imp">导入照片</button>
      <button class="btn ghost" id="clr">清空</button></div>
      <div id="prog" style="margin-top:10px"></div>`;
    wrap.appendChild(top);
    top.querySelector('#imp').onclick = () => {
      const prog = top.querySelector('#prog');
      prog.innerHTML = `<div class="loading"><span class="spin"></span>正在读取…</div><div class="bar"><i id="pb"></i></div>`;
      importPhotos((p) => { const b = prog.querySelector('#pb'); if (b) b.style.width = (p * 100) + '%'; },
        async (n, ids) => {
          prog.innerHTML = '';
          if (!n) { toast('未选择照片'); return; }
          toast('已导入 ' + n + ' 张照片');
          if (ids && ids.length) pickBatchTags(ids, reload); else reload();
        });
    };
    top.querySelector('#clr').onclick = async () => {
      if (await Modal.confirm('清空所有已导入的照片？（不会删除手机相册原图）', '确认清空', '清空')) {
        await Photos.clear(); reload();
      }
    };

    Photos.all().then(async (photos) => {
      if (!photos.length) {
        wrap.appendChild(el('div', { class: 'empty' }, `<div class="ico">🖼️</div><p>还没有照片<br>导入后自动生成时间轴相册</p>`));
        return;
      }
      const seg = el('div', { class: 'seg' });
      seg.innerHTML = `<button class="on" data-k="time">按时间</button><button data-k="topic">按内容</button><button data-k="people">按人物</button>`;
      wrap.appendChild(seg);
      const box = el('div');
      wrap.appendChild(box);
      const builders = { time: buildTimeAlbums, topic: buildTopicAlbums, people: buildPeopleAlbums };
      const show = async (k) => {
        seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.k === k));
        box.innerHTML = `<div class="loading"><span class="spin"></span>整理中…</div>`;
        const list = await builders[k](photos);
        box.innerHTML = `<div class="list">${list.map((a) => `
          <div class="item" data-id="${esc(a.id)}">
            <div style="width:52px;height:52px;border-radius:14px;overflow:hidden;flex:none;background:var(--chip)">
              <img src="${psrc((a.photos || [])[0])}" style="width:100%;height:100%;object-fit:cover">
            </div>
            <div class="it-main"><div class="it-t">${esc(a.name)}</div><div class="it-s">${esc(a.desc)}</div></div>
            <span class="feat-arrow">${Icons.chev}</span>
          </div>`).join('')}</div>`;
        box.querySelectorAll('.item').forEach((n) => n.onclick = () => {
          const a = list.find((x) => x.id === n.dataset.id);
          openAlbum(a);
        });
      };
      seg.querySelectorAll('button').forEach((b) => b.onclick = () => { Haptics.tap(); show(b.dataset.k); });
      show('time');
    });
  }

  App.register('daughter', {
    id: 'traces', rn: 'd.traces', title: '成长痕迹', icon: 'cam',
    desc: '照片按时间/内容/人物归类 · 主题电子相册 · 自动配乐字幕短视频',
    open: home
  });

  window.Traces = { Photos, TOPICS, PEOPLE, pickBatchTags };
})();
