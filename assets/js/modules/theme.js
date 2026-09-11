/* ============================================================
   theme.js · 主题风格（女宝 4 款 / 男宝 4 款 + 默认）
   通过 body[data-style] 覆盖配色变量，并用 Store 持久化
   ============================================================ */
(function () {
  const KEY = 'app.style';

  const AUTO = {
    id: 'auto', n: '默认（跟随栏目）', d: '三栏目各自原有配色',
    bg: '#FDF3EC', sw: ['#FDF3EC', '#FF7A85', '#F3F1ED']
  };
  const GIRL = [
    { id: 'peach', n: '蜜桃初恋', d: '柔粉 · 甜暖', bg: '#FDF1F3', sw: ['#FDF1F3', '#F2789B', '#FFC9B3'] },
    { id: 'cream', n: '奶油杏', d: '奶白 · 温润', bg: '#FDF6EE', sw: ['#FDF6EE', '#E3A063', '#FADFB6'] },
    { id: 'lavender', n: '薰衣草梦', d: '雾紫 · 安静', bg: '#F6F2FB', sw: ['#F6F2FB', '#9B7FD4', '#DCC9F2'] },
    { id: 'mint', n: '薄荷奶绿', d: '清绿 · 透气', bg: '#F0F8F4', sw: ['#F0F8F4', '#6FBFA0', '#C4EBDA'] }
  ];
  const BOY = [
    { id: 'sky', n: '晴空蓝', d: '天蓝 · 明亮', bg: '#F0F5FB', sw: ['#F0F5FB', '#5B9BD5', '#B8DDF2'] },
    { id: 'matcha', n: '抹茶绿', d: '抹茶 · 自然', bg: '#F4F7EE', sw: ['#F4F7EE', '#7FA655', '#CBE0A8'] },
    { id: 'sunset', n: '日落橙', d: '暖橙 · 活力', bg: '#FDF4EC', sw: ['#FDF4EC', '#E08A45', '#FBD3A4'] },
    { id: 'navy', n: '星夜蓝', d: '深蓝 · 沉稳', bg: '#EEF1F7', sw: ['#EEF1F7', '#4A6FA5', '#A9BBD8'] }
  ];
  const ALL = [AUTO].concat(GIRL, BOY);

  function current() { return Store.get(KEY, 'auto'); }

  function apply(id, silent) {
    const t = ALL.find((x) => x.id === id) || AUTO;
    const b = document.body;
    if (!b) return;
    if (t.id === 'auto') delete b.dataset.style;
    else b.dataset.style = t.id;
    Store.set(KEY, t.id);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta && t.bg) meta.setAttribute('content', t.bg);
    if (!silent && window.Haptics) Haptics.ok();
    if (window.bus) bus.emit('style', t.id);
  }

  /* ---------- 模块主页 ---------- */
  function home(ctx) {
    const wrap = el('div', { class: 'stack' });
    ctx.root.appendChild(wrap);
    const cur = current();

    const top = el('div', { class: 'card' });
    top.innerHTML = `<b style="font-size:15px">选择主题风格</b>
      <p class="tiny muted" style="margin:6px 0 0;line-height:1.75">
        女宝、男宝各 4 款配色，另可回到「默认」。切换后<b>全站配色立即生效并记住</b>，
        各栏目原有的版式与字体气质保持不变。</p>`;
    wrap.appendChild(top);

    function group(title, sub, list) {
      const sec = el('div', { class: 'sec' });
      sec.innerHTML = `<h3>${esc(title)}</h3><span class="sub">${esc(sub)}</span>`;
      wrap.appendChild(sec);
      const box = el('div', { class: 'list' });
      list.forEach((t) => {
        const on = t.id === cur;
        const it = el('button', { class: 'item', style: 'text-align:left;width:100%' });
        it.innerHTML = `
          <div class="theme-sw">${t.sw.map((c) => `<i style="background:${c}"></i>`).join('')}</div>
          <div class="it-main">
            <div class="it-t">${esc(t.n)}${on ? ' <span class="tiny" style="color:var(--accent)">· 使用中</span>' : ''}</div>
            <div class="it-s">${esc(t.d)}</div>
          </div>
          ${on ? '<span style="color:var(--accent);font-size:16px">✓</span>'
            : `<span class="feat-arrow">${Icons.chev}</span>`}`;
        it.onclick = () => {
          apply(t.id);
          toast('已切换：' + t.n);
          ctx.root.innerHTML = '';
          home(ctx);
        };
        box.appendChild(it);
      });
      wrap.appendChild(box);
    }

    group('默认', '跟随栏目原有配色', [AUTO]);
    group('女宝 · 4 款', '柔粉 / 奶油 / 薰衣草 / 薄荷', GIRL);
    group('男宝 · 4 款', '晴空 / 抹茶 / 日落 / 星夜', BOY);
  }

  /* 启动时立即应用已保存的风格 */
  try { apply(current(), true); } catch (e) { }

  App.register('daughter', {
    id: 'theme', rn: 'd.theme', title: '主题风格', icon: 'spark',
    desc: '女宝 / 男宝各 4 款配色 · 一键切换并记住',
    open: home
  });

  window.AppTheme = { apply, current, GIRL, BOY, AUTO };
})();
