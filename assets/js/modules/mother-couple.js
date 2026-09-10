/* ============================================================
   mother-couple.js · 夫妻与家庭（多场景专业指导 + 冲突后缓和）
   依据：戈特曼婚姻研究、爱的五种语言、CBT、依恋理论、儒家中和
   ============================================================ */
(function () {

  /* ---------- 冲突后缓和（本地计时 + 关怀提示） ---------- */
  function aftercareCard(root) {
    const c = el('div', { class: 'card' });
    c.innerHTML = `<div class="row">
        <div style="flex:1"><b style="font-size:15px">冲突后缓和</b>
          <div class="tiny muted" style="margin-top:4px;line-height:1.7">争执结束后启动冷静计时，到时会给出关怀语与修复对话脚本。</div>
        </div></div>
      <div class="chips" style="margin-top:12px" id="mins">
        ${[5, 10, 20].map((m, i) => `<button class="chip${i === 1 ? ' on' : ''}" data-m="${m}">${m} 分钟</button>`).join('')}
      </div>
      <button class="btn primary block" id="go" style="margin-top:12px">开始冷静计时</button>
      <div id="timer"></div>`;
    root.appendChild(c);
    c.querySelectorAll('#mins .chip').forEach((b) => b.onclick = () => {
      c.querySelectorAll('#mins .chip').forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
    });
    c.querySelector('#go').onclick = async () => {
      const mins = parseInt(c.querySelector('#mins .chip.on').dataset.m, 10);
      if (window.Notification && Notification.permission === 'default') { try { await Notification.requestPermission(); } catch (e) { } }
      const end = Date.now() + mins * 60000;
      const box = c.querySelector('#timer');
      const tick = () => {
        const left = Math.max(0, Math.round((end - Date.now()) / 1000));
        const mm = String(Math.floor(left / 60)).padStart(2, '0'), ss = String(left % 60).padStart(2, '0');
        box.innerHTML = `<div class="progress-wrap"><div style="font-size:26px;font-weight:700;letter-spacing:.06em">${mm}:${ss}</div>
          <div class="bar"><i style="width:${(1 - left / (mins * 60)) * 100}%"></i></div>
          <div class="tiny muted" style="margin-top:8px">这段时间里，先照顾好自己：喝口水，做 4-7-8 呼吸。</div></div>`;
        if (left <= 0) { clearInterval(iv); finish(); return; }
      };
      const finish = () => {
        try { if (window.Notification && Notification.permission === 'granted') new Notification('冷静时间已到', { body: '需要一杯茶吗？现在可以试着说第一句话了。' }); } catch (e) { }
        try { Music.preview('warm', 6); } catch (e) { }
        box.innerHTML = `<div class="note ok" style="margin-top:12px">
          <div><b>冷静时间已到。</b><br>
          可以先说一句不带指责的话：<br>
          「刚才我说话重了，我收回那一句。我们都累了吧，要不要先喝杯茶？」<br>
          <span class="tiny">修复尝试比谁先认错更重要——戈特曼研究中，成功修复是关系存续的关键变量。</span></div></div>`;
        Haptics.ok();
      };
      tick();
      const iv = setInterval(tick, 1000);
    };
  }

  /* ---------- 场景详情 ---------- */
  function openScenario(sc) {
    View.open({
      title: sc.n, build(ctx) {
        const box = el('div', { class: 'stack' });
        const theory = (sc.theory || []).map((t) => KB.THEORY[t] || KB.PHILO[t]).filter(Boolean);
        box.innerHTML = `
          <div class="note"><div><b>核心张力</b><br>${esc(sc.tension)}</div></div>

          <div class="sec"><h3>心理学依据</h3></div>
          ${theory.map((t) => `<div class="card" style="margin-bottom:10px">
            <b style="font-size:14px">${esc(t.n)}</b>
            <p style="margin:8px 0 0;font-size:13.5px;line-height:1.9;color:var(--fg-2)">${esc(t.d)}</p>
            ${t.r ? `<a href="${esc(t.r.u)}" target="_blank" rel="noopener" class="tiny" style="color:var(--accent)">${esc(t.r.u)}</a>` : ''}
          </div>`).join('')}

          <div class="sec"><h3>可以直接照着说的话</h3></div>
          <div class="card">${sc.script.map((s) => `<p style="margin:0 0 12px;font-size:14px;line-height:1.9">“${esc(s)}”</p>`).join('')}</div>

          <div class="sec"><h3>行动清单</h3></div>
          <div class="card"><ul style="margin:0;padding-left:20px">
            ${sc.acts.map((s) => `<li style="margin-bottom:8px;font-size:13.5px;line-height:1.85">${esc(s)}</li>`).join('')}
          </ul></div>

          <div class="note warn"><div>若涉及辱骂、威胁、肢体冲突或控制行为，请优先保证人身安全，并寻求专业机构或热线帮助——这不属于"沟通技巧可以解决"的范畴。</div></div>

          <button class="btn primary block" id="pdf">导出这一场景的建议 PDF</button>`;
        ctx.root.appendChild(box);
        box.querySelector('#pdf').onclick = () => {
          Exp.pdf(Exp.reportHtml({
            title: sc.n, subtitle: '夫妻与家庭 · 场景指导',
            meta: ['依据：' + theory.map((t) => t.n).join('、')],
            sections: [
              { title: '核心张力', html: `<p>${esc(sc.tension)}</p>` },
              { title: '可以直接照着说的话', html: sc.script.map((s) => `<p>“${esc(s)}”</p>`).join('') },
              { title: '行动清单', html: `<ul>${sc.acts.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` }
            ],
            refs: theory.map((t) => t.r).filter(Boolean)
          }), { title: sc.n });
        };
      }
    });
  }

  /* ---------- 模块 ---------- */
  App.register('mother', {
    id: 'couple', rn: 'm.couple', title: '夫妻与家庭', icon: 'users',
    desc: '育儿分歧/沟通/亲密/财务/长辈等场景 · 可操作的沟通脚本',
    open(ctx) {
      const wrap = el('div', { class: 'stack' });
      ctx.root.appendChild(wrap);

      aftercareCard(wrap);

      const sec = el('div', { class: 'sec' });
      sec.innerHTML = `<h3>选择场景</h3><span class="sub">${KB.COUPLE.length} 个</span>`;
      wrap.appendChild(sec);

      const list = el('div', { class: 'list' });
      KB.COUPLE.forEach((sc) => {
        const it = el('button', { class: 'item', style: 'text-align:left;width:100%' });
        it.innerHTML = `<div class="it-main"><div class="it-t">${esc(sc.n)}</div>
          <div class="it-s ellip">${esc(sc.tension)}</div></div>
          <span class="feat-arrow">${Icons.chev}</span>`;
        it.onclick = () => { Haptics.tap(); openScenario(sc); };
        list.appendChild(it);
      });
      wrap.appendChild(list);

      void openScenario;
    }
  });
})();
