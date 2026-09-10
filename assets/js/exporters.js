/* ============================================================
   exporters.js · 导出与分享
   PDF（系统打印 → 存储为 PDF）/ DOCX（纯 JS 打包）/ PNG / TXT / HTML
   分享：Web Share API（iOS 可调起微信、朋友圈等）+ 本地保存兜底
   ============================================================ */
window.Exp = (function () {

  /* ---------- 保存 / 分享 ---------- */
  function save(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000);
    return { url, name };
  }

  async function share(opts) {
    const file = opts.blob ? new File([opts.blob], opts.name, { type: opts.blob.type || 'application/octet-stream' }) : null;
    if (navigator.canShare && file) {
      const data = { files: [file] };
      if (opts.title) data.title = opts.title;
      if (opts.text) data.text = opts.text;
      if (navigator.canShare(data)) {
        try { await navigator.share(data); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
      }
    }
    if (navigator.share && !file) {
      try { await navigator.share({ title: opts.title, text: opts.text || '' }); return 'shared'; }
      catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
    }
    if (file) save(opts.blob, opts.name);
    else if (opts.text) copy(opts.text);
    return 'saved';
  }

  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => toast('已复制到剪贴板')).catch(() => fallbackCopy(text));
    } else fallbackCopy(text);
  }
  function fallbackCopy(t) {
    const ta = document.createElement('textarea');
    ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('已复制到剪贴板'); } catch (e) { toast('复制失败'); }
    ta.remove();
  }

  /* ---------- 分享面板（保存 / 分享 / 复制） ---------- */
  function panel(opts) {
    const body = document.createElement('div');
    body.innerHTML = `
      <div class="stack">
        <p class="small muted center">${esc(opts.desc || '选择导出方式')}</p>
        <button class="btn primary block" data-a="share">${Icons.share} 分享到微信 / 朋友圈等</button>
        <button class="btn block" data-a="save">${Icons.down} 保存到本地</button>
        ${opts.text ? '<button class="btn ghost block" data-a="copy">复制文字内容</button>' : ''}
        <p class="tiny muted center" style="margin-top:6px">提示：iPhone 上点“分享”可调起系统分享面板，其中包含微信与朋友圈；电脑端将直接下载。</p>
      </div>`;
    const s = Sheet.open({ title: opts.title || '导出与分享', body });
    body.querySelector('[data-a=share]').onclick = async () => {
      s.close();
      const r = await share(opts);
      if (r === 'saved') toast('已保存到本地（当前环境不支持直接分享）');
      if (r === 'shared') toast('已分享');
    };
    body.querySelector('[data-a=save]').onclick = () => {
      s.close();
      if (opts.blob) { save(opts.blob, opts.name); toast('已保存：' + opts.name); }
      else if (opts.onPdf) { opts.onPdf(); }
    };
    const c = body.querySelector('[data-a=copy]');
    if (c) c.onclick = () => { s.close(); copy(opts.text); };
    return s;
  }

  /* ---------- PDF（打印） ---------- */
  function pdf(html, opts) {
    opts = opts || {};
    const root = document.getElementById('printRoot');
    root.innerHTML = html;
    root.setAttribute('data-title', opts.title || '');
    const before = document.title;
    if (opts.title) document.title = opts.title;
    const done = () => {
      document.title = before;
      window.removeEventListener('afterprint', done);
    };
    window.addEventListener('afterprint', done);
    setTimeout(() => { try { window.print(); } catch (e) { toast('打印失败'); } }, 260);
  }

  /* 生成报告用打印 HTML（含封面、页脚、来源） */
  function reportHtml(o) {
    const cover = o.cover === false ? '' : `
      <div class="p-cover">
        <h1>${esc(o.title)}</h1>
        <div class="sub">${esc(o.subtitle || '')}</div>
        <div class="meta">
          ${o.meta ? o.meta.map((m) => `<div>${esc(m)}</div>`).join('') : ''}
          <div>生成时间：${esc(D.fmt(new Date(), 'time'))}</div>
        </div>
      </div>`;
    const body = o.sections.map((s) => `
      <div class="p-sec">
        <h2>${esc(s.title)}</h2>
        ${s.html}
      </div>`).join('');
    const refs = (o.refs && o.refs.length) ? `
      <div class="p-sec">
        <h2>参考来源</h2>
        <ol class="p-refs">${o.refs.map((r) => `<li>${esc(r.n)}　${esc(r.u)}</li>`).join('')}</ol>
      </div>` : '';
    return `${cover}${body}${refs}
      <div class="p-foot">本报告由「家庭工作台」本地生成，数据仅存储于本机，仅供参考，不构成医疗诊断意见。</div>`;
  }

  /* ---------- PNG ---------- */
  function png(canvas, name) {
    canvas.toBlob((b) => { if (b) save(b, name); }, 'image/png');
  }

  /* ---------- TXT / HTML ---------- */
  function text(str, name) { save(new Blob([str], { type: 'text/plain;charset=utf-8' }), name); }
  function htmlFile(str, name) { save(new Blob([str], { type: 'text/html;charset=utf-8' }), name); }

  /* ---------- DOCX（纯 JS，ZIP store 模式） ---------- */
  const CRC_T = (function () {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[i] = c >>> 0;
    }
    return t;
  })();
  function crc32(buf) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < buf.length; i++) c = CRC_T[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function zipStore(files) {
    const enc = new TextEncoder();
    const parts = [], central = [];
    let offset = 0;
    files.forEach((f) => {
      const name = enc.encode(f.name), data = f.data, crc = crc32(data);
      const lh = new Uint8Array(30 + name.length), dv = new DataView(lh.buffer);
      dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, 20, true); dv.setUint16(6, 0x800, true);
      dv.setUint16(8, 0, true); dv.setUint16(10, 0, true); dv.setUint16(12, 0x2821, true);
      dv.setUint32(14, crc, true); dv.setUint32(18, data.length, true); dv.setUint32(22, data.length, true);
      dv.setUint16(26, name.length, true); dv.setUint16(28, 0, true);
      lh.set(name, 30);
      parts.push(lh, data);
      const ch = new Uint8Array(46 + name.length), cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x800, true); cv.setUint16(10, 0, true); cv.setUint16(12, 0, true);
      cv.setUint16(14, 0x2821, true); cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
      cv.setUint16(28, name.length, true); cv.setUint16(30, 0, true); cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true); cv.setUint16(36, 0, true); cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      ch.set(name, 46);
      central.push(ch);
      offset += lh.length + data.length;
    });
    const cdSize = central.reduce((s, c) => s + c.length, 0);
    const eo = new Uint8Array(22), ev = new DataView(eo.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
    ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [eo]), { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }

  function escXml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
  }
  function para(b) {
    // b: {t:'h1'|'h2'|'p'|'quote'|'li', s:'文本'}
    const t = escXml(b.s || '');
    if (b.t === 'h1') return `<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="480" w:after="320"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="44"/><w:rFonts w:ascii="PingFang SC" w:eastAsia="PingFang SC"/></w:rPr><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
    if (b.t === 'h2') return `<w:p><w:pPr><w:spacing w:before="360" w:after="180"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="32"/><w:color w:val="8A6A4A"/><w:rFonts w:ascii="PingFang SC" w:eastAsia="PingFang SC"/></w:rPr><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
    if (b.t === 'quote') return `<w:p><w:pPr><w:ind w:left="480"/><w:spacing w:before="160" w:after="160"/></w:pPr><w:r><w:rPr><w:i/><w:color w:val="777777"/><w:sz w:val="24"/><w:rFonts w:ascii="Kaiti SC" w:eastAsia="Kaiti SC"/></w:rPr><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
    if (b.t === 'li') return `<w:p><w:pPr><w:ind w:left="480"/><w:spacing w:after="100"/></w:pPr><w:r><w:rPr><w:sz w:val="26"/><w:rFonts w:ascii="PingFang SC" w:eastAsia="PingFang SC"/></w:rPr><w:t xml:space="preserve">· ${t}</w:t></w:r></w:p>`;
    if (b.t === 'page') return `<w:p><w:r><w:br w:type="page"/></w:r></w:p>`;
    return `<w:p><w:pPr><w:spacing w:after="200" w:line="400" w:lineRule="auto"/><w:ind w:firstLine="480"/></w:pPr><w:r><w:rPr><w:sz w:val="26"/><w:rFonts w:ascii="Songti SC" w:eastAsia="Songti SC"/></w:rPr><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
  }
  function docx(title, blocks, name) {
    const body = blocks.map(para).join('');
    const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
${body}
<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>
</w:body></w:document>`;
    const ct = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;
    const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;
    const enc = new TextEncoder();
    const blob = zipStore([
      { name: '[Content_Types].xml', data: enc.encode(ct) },
      { name: '_rels/.rels', data: enc.encode(rels) },
      { name: 'word/document.xml', data: enc.encode(doc) }
    ]);
    if (name) save(blob, name);
    return blob;
  }

  /* 散文→DOCX 块 */
  function proseBlocks(title, subtitle, text, refs) {
    const out = [{ t: 'h1', s: title }];
    if (subtitle) out.push({ t: 'quote', s: subtitle });
    text.split(/\n+/).forEach((p) => { if (p.trim()) out.push({ t: 'p', s: p.trim() }); });
    if (refs && refs.length) {
      out.push({ t: 'page' });
      out.push({ t: 'h2', s: '参考与说明' });
      refs.forEach((r) => out.push({ t: 'li', s: r }));
    }
    return out;
  }

  return { save, share, panel, copy, pdf, reportHtml, png, text, htmlFile, docx, proseBlocks, zipStore, escXml };
})();
