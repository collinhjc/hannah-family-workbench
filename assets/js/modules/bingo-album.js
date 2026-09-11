/* ============================================================
   bingo-album.js · 相册制作（多主题 / 多风格 / 音乐 / 字幕 / 剪辑）
   ============================================================ */
(function () {
  /* 图片源容错：缺失缩略图时回落透明占位，避免 404 请求 */
  const PH = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1" fill="#EFE7DE"/></svg>');
  const psrc = (p, big) => (big ? (p && (p.big || p.thumb)) : (p && (p.thumb || p.big))) || PH;

  const THEMES = ['旅行', '亲子', '家庭聚会', '节日庆典', '日常生活', '成长纪念', '四季风景', '朋友相聚'];
  const STYLES = [
    { id: 'warm', n: '温馨', music: 'warm', sub: 'round', filter: 'warm' },
    { id: 'fashion', n: '时尚', music: 'lively', sub: 'clean', filter: 'none' },
    { id: 'retro', n: '复古', music: 'retro', sub: 'warm', filter: 'retro' },
    { id: 'fresh', n: '清新', music: 'fresh', sub: 'mint', filter: 'fresh' },
    { id: 'cinema', n: '电影感', music: 'cinema', sub: 'gold', filter: 'fade' },
    { id: 'festive', n: '节日', music: 'festive', sub: 'gold', filter: 'warm' }
  ];
  const P = {
    albums: () => Store.get('b.albums', []),
    setAlbums: (v) => Store.set('b.albums', v)
  };

  function bingoPhotos() {
    return DB.all('photos').then((a) => (a || []).filter((p) => p.src === 'bingo').sort((x, y) => (x.day < y.day ? -1 : 1)));
  }
  async function importBingo(onProg) {
    const files = await Files.pick(true, 'image/*');
    const ids = [];
    let n = 0;
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      try {
        const date = await Files.shotDate(f);
        const id = uid();
        await DB.put('photos', {
          id, name: f.name, date: D.fmt(date, 'time'), day: D.fmt(date),
          thumb: await Files.thumb(f, 420), big: await Files.thumb(f, 1024),
          topic: '', tags: [], people: '', src: 'bingo'
        });
        ids.push(id);
        n++;
      } catch (e) { }
      onProg && onProg((i + 1) / files.length);
    }
    return { n, ids };
  }

  /* ---------- 创建影集 ---------- */
  async function createFlow(ctx) {
    const body = el('div', { class: 'stack' });
    let picked = [];
    const prog = el('div');
    body.innerHTML = `
      <div class="field"><label>影集名称</label><input class="input" id="an" placeholder="如：2026 全家旅行"></div>
      <div class="field"><label>主题</label>
        <div class="chips" id="th">${THEMES.map((t, i) => `<button class="chip mini${i === 0 ? ' on' : ''}" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      </div>
      <div class="field"><label>风格</label>
        <div class="chips" id="st">${STYLES.map((s, i) => `<button class="chip${i === 0 ? ' on' : ''}" data-s="${s.id}">${esc(s.n)}</button>`).join('')}</div>
      </div>
      <div class="field"><label>背景音乐（可覆盖风格默认值）</label>
        <div class="chips" id="mu">${Music.STYLES.map((s, i) => `<button class="chip mini${i === 0 ? ' on' : ''}" data-m="${s.id}">${esc(s.name)}</button>`).join('')}</div>
        <button class="btn sm ghost" id="pv" style="margin-top:8px">试听</button>
      </div>
      <div class="field"><label>字幕风格</label>
        <div class="chips" id="su">${VideoMaker.SUB_STYLES.map((s, i) => `<button class="chip mini${i === 0 ? ' on' : ''}" data-b="${s.id}">${esc(s.n)}</button>`).join('')}</div>
      </div>
      <div class="field"><label>剪辑风格</label>
        <div class="chips" id="cl">${VideoMaker.CLIPS.map((s, i) => `<button class="chip mini${i === 1 ? ' on' : ''}" data-c="${s.id}">${esc(s.n)}</button>`).join('')}</div>
      </div>
      <div class="field"><label>画面尺寸</label>
        <div class="chips" id="sz">${VideoMaker.SIZES.map((s, i) => `<button class="chip mini${i === 0 ? ' on' : ''}" data-z="${s.id}">${esc(s.n)}</button>`).join('')}</div>
      </div>
      <div class="field"><label>照片</label>
        <div id="pbox"><div class="loading"><span class="spin"></span>读取中…</div></div>
        <div class="btn-row" style="margin-top:10px">
          <button class="btn" id="imp">导入新照片</button>
          <button class="btn ghost" id="selAll">全选</button>
        </div>
      </div>
      <button class="btn primary block" id="go">创建影集</button>`;
    body.appendChild(prog);
    const s = Sheet.open({ title: '创建影集', body });

    const one = (sel) => body.querySelector(sel + ' .chip.on');
    ['th', 'st', 'mu', 'su', 'cl', 'sz'].forEach((id) => {
      body.querySelectorAll('#' + id + ' .chip').forEach((b) => b.onclick = () => {
        body.querySelectorAll('#' + id + ' .chip').forEach((x) => x.classList.remove('on'));
        b.classList.add('on');
        if (id === 'st') {
          const st = STYLES.find((x) => x.id === b.dataset.s);
          body.querySelectorAll('#mu .chip').forEach((m) => m.classList.toggle('on', m.dataset.m === st.music));
          body.querySelectorAll('#su .chip').forEach((m) => m.classList.toggle('on', m.dataset.b === st.sub));
        }
      });
    });
    body.querySelector('#pv').onclick = () => { Music.preview(one('#mu').dataset.m, 8); toast('试听中…'); };

    async function drawPhotos() {
      const ps = await bingoPhotos();
      const box = body.querySelector('#pbox');
      if (!ps.length) { box.innerHTML = `<div class="empty"><p>还没有照片，点上方「导入新照片」</p></div>`; return; }
      box.innerHTML = `<div class="photo-grid">${ps.map((p) => `
        <div class="ph${picked.indexOf(p.id) >= 0 ? ' on' : ''}" data-id="${p.id}"><img src="${psrc(p)}"><span class="pick"></span></div>`).join('')}</div>
        <div class="tiny muted" style="margin-top:8px">已选 <b id="pc">${picked.length}</b> 张</div>`;
      box.querySelectorAll('.ph').forEach((n) => n.onclick = () => {
        const id = n.dataset.id, i = picked.indexOf(id);
        if (i >= 0) { picked.splice(i, 1); n.classList.remove('on'); }
        else { picked.push(id); n.classList.add('on'); }
        box.querySelector('#pc').textContent = picked.length;
      });
    }
    drawPhotos();
    body.querySelector('#imp').onclick = async () => {
      prog.innerHTML = `<div class="bar"><i id="pb"></i></div>`;
      const r = await importBingo((p) => { const b = prog.querySelector('#pb'); if (b) b.style.width = (p * 100) + '%'; });
      prog.innerHTML = '';
      toast('导入 ' + r.n + ' 张');
      const done = () => drawPhotos();
      if (r.ids && r.ids.length && window.Traces && window.Traces.pickBatchTags) {
        window.Traces.pickBatchTags(r.ids, done);
      } else done();
    };
    body.querySelector('#selAll').onclick = async () => {
      const ps = await bingoPhotos();
      picked = ps.map((p) => p.id); drawPhotos();
    };
    body.querySelector('#go').onclick = async () => {
      if (!picked.length) { toast('请至少选择一张照片'); return; }
      const name = body.querySelector('#an').value.trim() || one('#th').dataset.t + '影集';
      const style = STYLES.find((x) => x.id === one('#st').dataset.s);
      const alb = {
        id: uid(), name, theme: one('#th').dataset.t, style: style.id,
        music: one('#mu').dataset.m, sub: one('#su').dataset.b,
        clip: one('#cl').dataset.c, size: one('#sz').dataset.z,
        photos: picked.slice(), created: D.fmt(new Date(), 'time')
      };
      const list = P.albums(); list.unshift(alb); P.setAlbums(list);
      s.close(); Haptics.ok(); toast('影集已创建');
      ctx.root.innerHTML = ''; home(ctx);
    };
  }

  /* ---------- 影集详情 ---------- */
  function openAlbum(alb, ctx) {
    View.open({
      title: alb.name, build(c) {
        const box = el('div', { class: 'stack' });
        c.root.appendChild(box);
        box.innerHTML = `<div class="card">
          <b style="font-size:16px">${esc(alb.name)}</b>
          <div class="tiny muted" style="margin:6px 0 12px">
            ${esc(alb.theme)} · ${esc((STYLES.find((s) => s.id === alb.style) || {}).n || '')} · ${alb.photos.length} 张
          </div>
          <div class="btn-row">
            <button class="btn primary" id="mk">生成视频</button>
            <button class="btn" id="ex">导出</button>
          </div></div>
          <div id="out"></div>
          <div class="photo-grid"></div>`;
        const grid = box.querySelector('.photo-grid');
        DB.all('photos').then((ps) => {
          const map = {}; (ps || []).forEach((p) => map[p.id] = p);
          grid.innerHTML = alb.photos.map((id) => map[id] ? `<div class="ph"><img src="${psrc(map[id])}"></div>` : '').join('');
        });
        const out = box.querySelector('#out');
        box.querySelector('#mk').onclick = async () => {
          const ps = await DB.all('photos');
          const map = {}; (ps || []).forEach((p) => map[p.id] = p);
          const items = alb.photos.map((id) => map[id]).filter(Boolean)
            .map((p) => ({ src: p.big || p.thumb, caption: p.topic || '' }));
          if (!items.length) { toast('照片数据缺失'); return; }
          const style = STYLES.find((s) => s.id === alb.style) || STYLES[0];
          out.innerHTML = `<div class="progress-wrap"><div class="loading"><span class="spin"></span>合成中…</div>
            <div class="bar"><i id="pb"></i></div><div class="tiny muted" id="pt" style="margin-top:8px">0%</div></div>`;
          try {
            const r = await VideoMaker.render({
              items, music: alb.music, subStyle: alb.sub, clip: alb.clip, size: alb.size,
              filter: style.filter, title: alb.name, subtitle: alb.theme,
              endText: '把日子过成值得收藏的样子',
              onProgress: (p) => {
                const b = out.querySelector('#pb'), t = out.querySelector('#pt');
                if (b) b.style.width = (p * 100).toFixed(0) + '%';
                if (t) t.textContent = (p * 100).toFixed(0) + '%';
              }
            });
            out.innerHTML = `<div class="card"><b>视频已生成</b>
              <div class="tiny muted" style="margin:6px 0 12px">${(r.blob.size / 1048576).toFixed(1)} MB</div>
              <video src="${r.url}" controls playsinline style="width:100%;border-radius:14px"></video>
              <button class="btn primary block" id="sh" style="margin-top:12px">保存 / 分享</button></div>`;
            out.querySelector('#sh').onclick = () => Exp.panel({
              title: '导出视频', desc: '保存到本地相册，或分享到微信、朋友圈',
              blob: r.blob, name: `${alb.name}.${r.ext}`
            });
          } catch (e) {
            out.innerHTML = `<div class="empty"><p>生成失败：${esc(e.message)}</p></div>`;
          }
        };
        box.querySelector('#ex').onclick = () => {
          const b = el('div', { class: 'stack' });
          b.innerHTML = `<button class="btn primary block" data-a="web">导出网页相册（HTML）</button>
            <button class="btn block" data-a="pdf">导出 PDF 影集</button>
            <button class="btn ghost block danger" data-a="del">删除这个影集</button>`;
          const s = Sheet.open({ title: '导出', body: b });
          b.querySelector('[data-a=web]').onclick = async () => {
            s.close();
            const ps = await DB.all('photos'); const map = {}; (ps || []).forEach((p) => map[p.id] = p);
            const list = alb.photos.map((id) => map[id]).filter(Boolean);
            const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">
              <meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(alb.name)}</title>
              <style>body{margin:0;background:#FDF7EC;font-family:-apple-system,"PingFang SC",sans-serif;color:#4A3626}
              header{padding:44px 20px;text-align:center}h1{margin:0;font-size:26px;letter-spacing:.08em}
              .sub{color:#A08A70;font-size:13px;margin-top:10px}
              .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;padding:14px}
              .g img{width:100%;border-radius:12px;display:block;box-shadow:0 8px 22px rgba(190,150,95,.2)}
              footer{text-align:center;font-size:11px;color:#B59E84;padding:26px}</style></head>
              <body><header><h1>${esc(alb.name)}</h1><div class="sub">${esc(alb.theme)} · ${list.length} 张 · 家庭工作台</div></header>
              <div class="g">${list.map((p) => `<img src="${psrc(p,1)}">`).join('')}</div>
              <footer>${esc(D.fmt(new Date(), 'cn'))}</footer></body></html>`;
            Exp.panel({ title: '网页相册', desc: '单个 HTML 文件，可直接用浏览器打开', blob: new Blob([html], { type: 'text/html;charset=utf-8' }), name: alb.name + '.html' });
          };
          b.querySelector('[data-a=pdf]').onclick = async () => {
            s.close();
            const ps = await DB.all('photos'); const map = {}; (ps || []).forEach((p) => map[p.id] = p);
            const list = alb.photos.map((id) => map[id]).filter(Boolean);
            Exp.pdf(Exp.reportHtml({
              title: alb.name, subtitle: alb.theme, meta: [`共 ${list.length} 张`],
              sections: [{ title: '影集', html: `<div style="column-count:2;column-gap:12px">${list.map((p) => `<figure style="margin:0 0 10px;page-break-inside:avoid"><img src="${psrc(p,1)}" style="width:100%;border-radius:6px"></figure>`).join('')}</div>` }]
            }), { title: alb.name });
          };
          b.querySelector('[data-a=del]').onclick = async () => {
            s.close();
            if (await Modal.confirm('删除影集「' + alb.name + '」？（不会删除原照片）', '确认', '删除')) {
              P.setAlbums(P.albums().filter((x) => x.id !== alb.id));
              View.close(); ctx.root.innerHTML = ''; home(ctx);
            }
          };
        };
      }
    });
  }

  /* ---------- 模块主页 ---------- */
  function home(ctx) {
    const wrap = el('div', { class: 'stack' });
    ctx.root.appendChild(wrap);
    const albums = P.albums();
    const top = el('div', { class: 'card' });
    top.innerHTML = `<b style="font-size:15px">制作一个影集</b>
      <p class="tiny muted" style="margin:6px 0 12px;line-height:1.7">选择主题与风格，配上音乐与字幕，一键生成短视频与可打印影集。全部在本地完成。</p>
      <button class="btn primary block" id="new">+ 创建影集</button>`;
    wrap.appendChild(top);
    top.querySelector('#new').onclick = () => createFlow(ctx);

    if (!albums.length) {
      wrap.appendChild(el('div', { class: 'empty' }, `<div class="ico">🎬</div><p>还没有影集<br>点击上方按钮开始</p>`));
      return;
    }
    const sec = el('div', { class: 'sec' });
    sec.innerHTML = `<h3>我的影集</h3><span class="sub">${albums.length} 个</span>`;
    wrap.appendChild(sec);
    const list = el('div', { class: 'list' });
    DB.all('photos').then((ps) => {
      const map = {}; (ps || []).forEach((p) => map[p.id] = p);
      albums.forEach((a) => {
        const cover = map[a.photos[0]];
        const it = el('button', { class: 'item', style: 'text-align:left;width:100%' });
        it.innerHTML = `<div style="width:52px;height:52px;border-radius:14px;overflow:hidden;flex:none;background:var(--chip)">
            ${cover ? `<img src="${psrc(cover)}" style="width:100%;height:100%;object-fit:cover">` : ''}
          </div>
          <div class="it-main"><div class="it-t">${esc(a.name)}</div>
          <div class="it-s">${esc(a.theme)} · ${a.photos.length} 张 · ${esc((STYLES.find((s) => s.id === a.style) || {}).n || '')}</div></div>
          <span class="feat-arrow">${Icons.chev}</span>`;
        it.onclick = () => openAlbum(a, ctx);
        list.appendChild(it);
      });
    });
    wrap.appendChild(list);
  }

  App.register('bingo', {
    id: 'album', rn: 'b.album', title: '相册制作', icon: 'cam',
    desc: '多主题多风格影集 · 音乐字幕自定义 · 输出 MP4 / PDF / 网页',
    open: home
  });

  window.BingoAlbum = { STYLES, THEMES };
})();
