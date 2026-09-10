/* ============================================================
   video.js · 影集短视频合成（Canvas + MediaRecorder，纯本地）
   Ken Burns 推镜 / 交叉转场 / 字幕动画 / 程序化配乐
   ============================================================ */
window.VideoMaker = (function () {

  const FONTS = {
    round: 'bold 42px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif',
    serif: '38px "Songti SC","STSong",Georgia,serif',
    clean: '36px "PingFang SC","Helvetica Neue",sans-serif',
    hand: 'italic 40px "Kaiti SC","STKaiti",serif'
  };
  const SUB_STYLES = [
    { id: 'round', n: '圆润可爱', font: 'round', color: '#FF8FA3', bg: 'rgba(255,255,255,.86)', text: '#5A3B34', anim: 'pop' },
    { id: 'warm', n: '温暖文艺', font: 'serif', color: '#E8B06A', bg: 'rgba(255,250,240,.82)', text: '#5A4230', anim: 'fade' },
    { id: 'clean', n: '简约白色', font: 'clean', color: '#FFFFFF', bg: 'rgba(0,0,0,.34)', text: '#FFFFFF', anim: 'slide' },
    { id: 'gold', n: '暖金电影', font: 'serif', color: '#F0C987', bg: 'rgba(30,22,14,.5)', text: '#FFF2DC', anim: 'fade' },
    { id: 'mint', n: '清新薄荷', font: 'round', color: '#7FD1B9', bg: 'rgba(255,255,255,.8)', text: '#2F5D54', anim: 'pop' }
  ];
  const CLIPS = [
    { id: 'slow', n: '慢叙', per: 4.0, trans: 1.0 },
    { id: 'normal', n: '标准', per: 2.8, trans: .7 },
    { id: 'fast', n: '快剪', per: 1.6, trans: .35 },
    { id: 'story', n: '故事线', per: 3.4, trans: .9 }
  ];
  const SIZES = [{ id: 'portrait', n: '竖屏 720×1280', w: 720, h: 1280 }, { id: 'square', n: '方屏 960×960', w: 960, h: 960 }];

  function pickMime() {
    const list = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    if (!window.MediaRecorder) return null;
    for (const m of list) { try { if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) return m; } catch (e) { } }
    return '';
  }

  function loadImg(src) {
    return new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error('img'));
      i.src = src;
    });
  }

  const FILTERS = {
    none: '',
    warm: 'sepia(.22) saturate(1.12) contrast(1.03)',
    retro: 'sepia(.45) contrast(1.06) saturate(.9) brightness(1.02)',
    fresh: 'saturate(1.16) brightness(1.05) contrast(1.02)',
    fade: 'contrast(1.1) saturate(.82) brightness(.98)',
    bw: 'grayscale(1) contrast(1.06)'
  };

  function drawCover(x, img, W, H, zoom, offsetX, filter) {
    x.save();
    if (filter && FILTERS[filter]) x.filter = FILTERS[filter];
    const r = Math.max(W / img.width, H / img.height) * (zoom || 1);
    const w = img.width * r, h = img.height * r;
    x.drawImage(img, (W - w) / 2 + (offsetX || 0), (H - h) / 2, w, h);
    x.restore();
  }
  function drawBlurBg(x, img, W, H, filter) {
    x.save();
    x.filter = (filter && FILTERS[filter] ? FILTERS[filter] + ' ' : '') + 'blur(28px) brightness(.86)';
    const r = Math.max(W / img.width, H / img.height) * 1.2;
    const w = img.width * r, h = img.height * r;
    x.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
    x.restore();
    x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 0, W, H);
  }
  function wrapText(x, text, maxW) {
    const out = []; let cur = '';
    for (const ch of text) {
      if (x.measureText(cur + ch).width > maxW && cur) { out.push(cur); cur = ch; }
      else cur += ch;
    }
    if (cur) out.push(cur);
    return out;
  }
  function roundRect(x, l, t, w, h, r) {
    if (x.roundRect) { x.beginPath(); x.roundRect(l, t, w, h, r); return; }
    x.beginPath();
    x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r);
    x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath();
  }

  /**
   * @param {Object} o
   *  o.items:[{src, caption}]  o.music  o.subStyle  o.clip  o.size  o.title  o.onProgress
   * @returns {Promise<{blob,url,mime,ext}>}
   */
  async function render(o) {
    const size = SIZES.find((s) => s.id === (o.size || 'portrait')) || SIZES[0];
    const clip = CLIPS.find((c) => c.id === (o.clip || 'normal')) || CLIPS[1];
    const sub = SUB_STYLES.find((s) => s.id === (o.subStyle || 'round')) || SUB_STYLES[0];
    const W = size.w, H = size.h;
    const imgs = [];
    for (const it of o.items) { try { imgs.push({ img: await loadImg(it.src), cap: it.caption || '' }); } catch (e) { } }
    if (!imgs.length) throw new Error('没有可用图片');
    const per = o.per || clip.per, trans = clip.trans;
    const total = +(imgs.length * per + (o.title ? 3 : 0)).toFixed(2);

    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const x = cv.getContext('2d');
    if (!cv.captureStream) throw new Error('当前浏览器不支持 canvas 录制（iOS 需 15+）');
    const fps = 30;
    const stream = cv.captureStream(fps);

    // 配乐
    let track = null;
    try {
      track = Music.build(o.music || 'warm', total + .5);
      track.start();
      track.dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    } catch (e) { console.warn('音乐不可用', e); }

    const mime = pickMime();
    if (mime === null) throw new Error('当前浏览器不支持视频录制（iOS 需 14.3+ / 安卓 Chrome）');
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 6e6 } : undefined);
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };

    const done = new Promise((res) => { rec.onstop = () => res(); });
    rec.start();

    const t0 = performance.now();
    const lead = o.title ? 3 : 0;
    let stopped = false;

    function frame(now) {
      if (stopped) return;
      const el = (now - t0) / 1000;
      if (o.onProgress) o.onProgress(Math.min(1, el / total));
      x.clearRect(0, 0, W, H);

      let idx = Math.max(0, Math.ceil((el - lead) / per) - 1);
      const local = (el - lead) - idx * per;
      if (el < lead) {
        // 封面
        const g = x.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, '#FFE3D0'); g.addColorStop(1, '#FFC9C9');
        x.fillStyle = g; x.fillRect(0, 0, W, H);
        if (imgs[0]) { x.save(); x.globalAlpha = .3; drawCover(x, imgs[0].img, W, H, 1.1, 0, o.filter); x.restore(); }
        x.fillStyle = '#5A3B34'; x.textAlign = 'center';
        x.font = FONTS.round; x.fillText(o.title, W / 2, H / 2 - 20);
        if (o.subtitle) { x.font = '28px "PingFang SC",sans-serif'; x.fillStyle = 'rgba(90,59,52,.7)'; x.fillText(o.subtitle, W / 2, H / 2 + 30); }
      } else if (idx < imgs.length) {
        const cur = imgs[idx];
        // 交叉转场：后一图淡入
        const fade = local < trans && idx + 1 < imgs.length ? local / trans : (local > per - trans && idx + 1 < imgs.length ? 1 : 0);
        drawBlurBg(x, cur.img, W, H, o.filter);
        const p = local / per;
        drawCover(x, cur.img, W, H, 1 + p * .09, (p - .5) * W * .03, o.filter);
        if (local > per - trans && idx + 1 < imgs.length) {
          const nx = imgs[idx + 1];
          const a = (local - (per - trans)) / trans;
          x.save(); x.globalAlpha = a;
          drawBlurBg(x, nx.img, W, H, o.filter);
          drawCover(x, nx.img, W, H, 1, 0, o.filter);
          x.restore();
        }
        void fade;
        // 字幕
        if (cur.cap) drawSub(x, cur.cap, W, H, sub, FONTS[sub.font] || FONTS.round, local, per);
      } else {
        // 结尾
        drawBlurBg(x, imgs[imgs.length - 1].img, W, H);
        x.fillStyle = 'rgba(255,255,255,.86)'; x.textAlign = 'center';
        x.font = FONTS.round; x.fillText(o.endText || '谢谢你，出现在我的生命里', W / 2, H / 2);
      }
      // 进度条
      x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(0, H - 6, W, 6);
      x.fillStyle = sub.color; x.fillRect(0, H - 6, W * Math.min(1, el / total), 6);

      if (el >= total + .2) { stopped = true; try { rec.stop(); } catch (e) { } return; }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    await done;
    if (track) setTimeout(() => track.stop(), 300);
    const type = rec.mimeType || mime || 'video/webm';
    const blob = new Blob(chunks, { type });
    const ext = type.indexOf('mp4') >= 0 ? 'mp4' : 'webm';
    return { blob, url: URL.createObjectURL(blob), mime: type, ext };
  }

  function drawSub(x, text, W, H, sub, font, local, per) {
    const appear = Math.min(1, local / .45);
    const disappear = local > per - .45 ? Math.max(0, (per - local) / .45) : 1;
    const a = Math.min(appear, disappear);
    if (a <= 0.01) return;
    x.save();
    x.globalAlpha = a;
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = font;
    const maxW = W - 100;
    const lines = wrapText(x, text, maxW);
    const lh = 56;
    const boxH = lines.length * lh + 34;
    let boxY = H - boxH - 90, offY = 0;
    if (sub.anim === 'pop') { const s = .9 + appear * .1; offY = (1 - appear) * 24; x.translate(W / 2, boxY + boxH / 2 + offY); x.scale(s, s); x.translate(-W / 2, -(boxY + boxH / 2 + offY)); }
    else if (sub.anim === 'slide') { offY = (1 - appear) * 26; boxY += offY; }
    if (sub.bg && sub.bg !== 'none') {
      x.fillStyle = sub.bg;
      roundRect(x, 40, boxY, W - 80, boxH, 26); x.fill();
    }
    x.fillStyle = sub.text;
    lines.forEach((l, i) => x.fillText(l, W / 2, boxY + 17 + lh * (i + .5)));
    x.restore();
  }

  return { render, SUB_STYLES, CLIPS, SIZES, FONTS, FILTERS, pickMime };
})();
