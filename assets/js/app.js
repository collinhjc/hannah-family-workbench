/* ============================================================
   app.js · 主控：模块注册 / 栏目切换 / 主题过渡 / PWA
   ============================================================ */
window.MODULES = { daughter: [], mother: [], bingo: [] };

(function () {
  const TABS = [
    { k: 'daughter', title: '女儿', sub: '成长 · 陪伴 · 记录', theme: 'daughter' },
    { k: 'mother', title: '母亲', sub: '静雅 · 治愈 · 自洽', theme: 'mother' },
    { k: 'bingo', title: 'HAPPY BINGO', sub: '家 · 影像 · 文字 · 收支', theme: 'bingo' }
  ];
  let current = 'daughter';

  /* ---------- 模块注册 ---------- */
  window.App = {
    register(page, mod) { MODULES[page].push(mod); },
    /* 首页功能卡 */
    renderHome(page) {
      const wrap = document.querySelector(`.page[data-page="${page}"]`);
      wrap.innerHTML = '';
      const grid = el('div', { class: 'feat-grid' });
      MODULES[page].forEach((m) => {
        const card = el('button', { class: 'feat' });
        card.innerHTML = `
          <span class="feat-ico">${Icons.svg(m.icon)}</span>
          <span class="feat-txt">
            <b data-rn="${esc(m.rn)}" data-default="${esc(m.title)}">${esc(Labels.get(m.rn, m.title))}</b>
            <span>${esc(m.desc)}</span>
          </span>
          <span class="feat-arrow">${Icons.chev}</span>`;
        card.onclick = () => {
          Haptics.tap();
          if (m.gate && !m.gate()) return;
          View.open({ title: Labels.get(m.rn, m.title), rn: m.rn, build: m.open, actions: m.actions });
        };
        grid.appendChild(card);
      });
      wrap.appendChild(grid);
      if (MODULES[page].extra) MODULES[page].extra.forEach((f) => { try { f(wrap); } catch (e) { console.warn(e); } });
    },
    /* 顶部提示卡（如：待完善背景设定） */
    banner(page, o) {
      const wrap = document.querySelector(`.page[data-page="${page}"]`);
      if (!wrap || wrap.querySelector('[data-banner=' + o.id + ']')) return;
      const c = el('div', { class: 'card', style: 'margin-bottom:14px' });
      c.setAttribute('data-banner', o.id);
      c.innerHTML = `<div class="row"><div style="flex:1">
          <b style="font-size:14.5px">${esc(o.title)}</b>
          <div class="tiny muted" style="margin-top:4px;line-height:1.6">${esc(o.desc)}</div></div>
        <button class="btn sm primary">${esc(o.btn || '去完善')}</button></div>`;
      c.querySelector('button').onclick = o.onClick;
      wrap.insertBefore(c, wrap.firstChild);
    },
    refresh(page) { App.renderHome(page || current); }
  };

  /* ---------- 栏目切换 ---------- */
  function switchTab(k) {
    if (k === current) return;
    current = k;
    const t = TABS.find((x) => x.k === k);
    document.body.dataset.theme = t.theme;
    const h1 = $('#appbar h1');
    h1.dataset.rn = 'tab.' + k;
    h1.dataset.default = t.title;
    h1.textContent = Labels.get('tab.' + k, t.title);
    $('#abSub').textContent = t.sub;
    $$('.page').forEach((p) => p.classList.toggle('is-active', p.dataset.page === k));
    $$('.tab').forEach((b) => b.classList.toggle('is-active', b.dataset.tab === k));
    window.scrollTo({ top: 0, behavior: 'auto' });
    bus.emit('tab', k);
    if (k === 'mother') setTimeout(() => { if (window.MotherGate) MotherGate.check(); }, 480);
  }

  /* ---------- 启动 ---------- */
  function boot() {
    // 图标注入
    $$('.tab-ico').forEach((n) => { n.innerHTML = Icons.svg(n.dataset.ico); });
    TABS.forEach((t) => { Labels.defaults['tab.' + t.k] = t.title; });
    MODULES.daughter.forEach((m) => Labels.defaults[m.rn] = m.title);
    MODULES.mother.forEach((m) => Labels.defaults[m.rn] = m.title);
    MODULES.bingo.forEach((m) => Labels.defaults[m.rn] = m.title);

    ['daughter', 'mother', 'bingo'].forEach((k) => App.renderHome(k));
    Labels.apply();

    $$('.tab').forEach((b) => b.onclick = () => { Haptics.tap(); switchTab(b.dataset.tab); });

    const h1 = $('#appbar h1');
    h1.dataset.rn = 'tab.daughter'; h1.dataset.default = '女儿';
    $('#abSub').textContent = TABS[0].sub;

    // 顶栏毛玻璃随滚动
    window.addEventListener('scroll', () => {
      $('#appbar').classList.toggle('stuck', window.scrollY > 8);
    }, { passive: true });

    // 安装提示
    setupInstall();

    setTimeout(() => {
      const sp = $('#splash');
      sp.classList.add('gone');
      setTimeout(() => sp.remove(), 600);
      $('#app').hidden = false;
    }, 900);

    // PWA
    if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
      navigator.serviceWorker.register('sw.js').catch(() => { });
    }
  }

  /* ---------- 添加到主屏幕 ---------- */
  let deferred = null;
  function setupInstall() {
    const btn = $('#abAction');
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const standalone = window.navigator.standalone || window.matchMedia('(display-mode: standalone)').matches;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault(); deferred = e;
      btn.hidden = false; btn.innerHTML = Icons.down;
      btn.onclick = () => { deferred.prompt(); };
    });
    if (isIOS && !standalone && !Store.get('installTip', false)) {
      setTimeout(() => {
        Sheet.open({
          title: '像 App 一样使用它',
          body: `<div class="stack"><p class="small" style="line-height:1.9;margin:0">
            在 Safari 中点击底部 <b>分享</b> 按钮 → 选择 <b>「添加到主屏幕」</b>，
            之后即可从桌面图标全屏打开，离线也能使用。</p>
            <button class="btn primary block" id="okInstall">知道了</button></div>`
        });
        document.getElementById('okInstall').onclick = () => { Store.set('installTip', true); document.querySelector('.sheet [data-close]').click(); };
      }, 2200);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
