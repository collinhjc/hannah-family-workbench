/* ============================================================
   aihelper.js · 跨板块共用的「AI 指令辅助 + 外部跳转」
   作用：当本工作台无法完美解答时，依据当前栏目的数据与用户所选标签，
   自动整理好一段精确指令，并提供国内/国外主流 AI App 的打开入口，
   让用户在外部 App 打开后即可直接继续对话。
   ============================================================ */
window.AIHelper = (function () {
  'use strict';

  /* 国内 / 国外主流 AI（均为官方首页，打开后由用户自行提问） */
  const APPS = [
    { n: '豆包', u: 'https://www.doubao.com/', region: '国内' },
    { n: '文心一言', u: 'https://yiyan.baidu.com/', region: '国内' },
    { n: 'Kimi', u: 'https://kimi.moonshot.cn/', region: '国内' },
    { n: '通义千问', u: 'https://tongyi.aliyun.com/', region: '国内' },
    { n: '智谱清言', u: 'https://chatglm.cn/', region: '国内' },
    { n: 'ChatGPT', u: 'https://chat.openai.com/', region: '国外' },
    { n: 'Claude', u: 'https://claude.ai/', region: '国外' },
    { n: 'Gemini', u: 'https://gemini.google.com/', region: '国外' }
  ];

  /* 各板块默认标签（用户在面板里可增删） */
  const TAGS = {
    daughter: ['身高体重', '喂养与辅食', '睡眠作息', '大运动发展', '语言发展', '疫苗与体检', '疾病护理', '情绪与行为', '早教启蒙', '入园适应'],
    future: ['认知发展', '语言与符号', '逻辑与因果', '空间与建构', '身体与动觉', '音乐与美术', '社交与共情', '性格特质', '学业规划', '兴趣培养'],
    mother: ['产后恢复', '体重与体脂', '腹直肌分离', '盆底肌康复', '睡眠与精力', '情绪管理', '伴侣关系', '家庭分工', '职业规划', '中医调养'],
    health: ['体重管理', '体脂率', '运动方案', '饮食搭配', '盆底康复', '腹直肌恢复', '睡眠改善', '精力提升', '西医指标', '中医体质'],
    joy: ['情绪调节', '自我关怀', '伴侣沟通', '家庭和睦', '角色平衡', '职业追求', '压力应对', '正念练习'],
    couple: ['育儿分歧', '沟通不畅', '亲密关系', '财务压力', '长辈相处', '分工协调', '冲突修复'],
    family: ['家庭活动安排', '家务与分工', '家庭仪式感', '亲友往来', '影像与记录', '居家环境', '家庭财务']
  };

  /* 按模块（rn）细分：不同栏目给出对应「该栏目主要内容」的咨询方向 */
  const RN_TAGS = {
    /* ---- 女儿 ---- */
    'd.growth': ['身高体重头围曲线', 'WHO/CDC 百分位解读', '喂养与奶量', '辅食添加节奏', '睡眠作息', '大运动发育', '语言与认知', '出牙与口腔', '疫苗与体检', '常见不适护理'],
    'd.traces': ['照片归类与整理', '成长时间轴', '影集主题选择', '配乐与字幕', '剪辑节奏', '导出与分享', '隐私与备份', '纪念文案撰写'],
    'd.future': TAGS.future,
    'd.theme': ['配色与审美', '女宝 / 男宝适配', '护眼与可读性', '界面一致性', '长期使用舒适度'],
    /* ---- 母亲 ---- */
    'm.profile': ['角色与身份认同', '家庭与工作安排', '精力与休息节奏', '支持系统与求助', '个人目标与阶段重点', '价值观与取舍'],
    'm.health': TAGS.health,
    'm.joy': TAGS.joy,
    'm.couple': TAGS.couple,
    /* ---- 家庭 HAPPY BINGO ---- */
    'b.album': ['影集主题选择', '照片挑选与排序', '背景音乐', '字幕文案', '剪辑节奏', '画面尺寸', '导出格式与分享'],
    'b.essay': ['文风与大师模仿', '素材选取', '结构与节奏', '语言润色', '情感表达', '标题拟定', '导出与排版'],
    'b.finance': ['收支结构分析', '预算与节流', '储蓄与目标', '家庭保障', '大额支出决策', '记账习惯', '财务风险']
  };

  /* 解析咨询方向：优先按模块，其次显式传入，再次按栏目前缀，最后按板块键 */
  function resolveTags(rn, boardKey, fallback) {
    if (rn && RN_TAGS[rn]) return RN_TAGS[rn].slice();
    if (fallback && fallback.length) return fallback.slice();
    const pre = String(rn || '').split('.')[0];
    if (pre === 'd') return TAGS.daughter.slice();
    if (pre === 'm') return TAGS.mother.slice();
    if (pre === 'b') return TAGS.family.slice();
    return (TAGS[boardKey] || TAGS.mother).slice();
  }

  /* 标签 → 关注点（使指令随用户勾选的标签而实际变化，而非固定模板） */
  const TAG_FOCUS = {
    /* 女儿 · 成长数据 */
    '身高体重': '生长趋势比单次数值更重要；请结合同月龄同性别百分位与遗传靶身高判断',
    '身高体重头围曲线': '三条曲线的趋势与相互比例（头围与身长、体重是否协调），以及跨百分位波动的判读',
    'WHO/CDC 百分位解读': '百分位的真实含义（不是"考分"）、何种跨百分位波动需要关注，以及 WHO 与 CDC 标准的适用场景差异',
    '喂养与奶量': '当前月龄的奶量与频次参考、饥饿与饱足信号识别，以及摄入不足或过度的判断',
    '辅食添加节奏': '引入时机、质地进阶、铁强化与过敏观察，以及每餐结构与进食节律',
    '睡眠作息': '该月龄的睡眠总时长与作息框架、入睡方式培养、夜醒处理与并觉过渡',
    '大运动发育': '翻身/坐/爬/站/走的里程碑窗口，以及如何安全地创造练习机会',
    '语言发展': '语言理解先于表达的发展规律、亲子对话与共读的具体做法，何时需做听力或发育评估',
    '语言与认知': '语言理解与认知发展的节奏，以及在日常互动中促进的具体方法',
    '出牙与口腔': '出牙时间与不适缓解、口腔清洁与氟的使用、奶瓶龋的预防',
    '疫苗与体检': '免疫规划程序与时间点、接种禁忌与常见反应处理、各月龄体检项目',
    '疾病护理': '常见病的家庭观察要点、退热与补液的正确做法，以及必须就医的警示信号',
    '常见不适护理': '胀气、湿疹、鼻塞等常见不适的家庭处理与安全边界',
    '情绪与行为': '该月龄情绪表达的特点、哭闹与分离焦虑的应对、行为边界的建立方式',
    '早教启蒙': '适龄的感官、语言与运动游戏，以及"少而精"的亲子互动原则',
    '入园适应': '分离焦虑的渐进适应步骤、与老师的配合方式，以及适应期常见退行表现',
    /* 女儿 · 无限可能 */
    '认知发展': '注意、记忆与问题解决的发展节奏，以及家庭可做的促进方式',
    '语言与符号': '符号理解（图片、手势、文字）的发展脉络与引导方法',
    '逻辑与因果': '因果关系的萌芽表现，以及可通过哪些游戏与对话支持',
    '空间与建构': '空间感知与搭建能力的发展阶段，以及低成本家庭材料支持',
    '身体与动觉': '大肌肉与精细动作的发展节奏，以及安全有趣的活动安排',
    '音乐与美术': '音乐与美术的启蒙方式（重在感受与探索，而非技法训练）',
    '社交与共情': '同伴互动与共情能力的发展节点及引导策略',
    '性格特质': '气质类型的观察维度，以及如何顺应气质而非对抗它',
    '学业规划': '长期学习路径的阶段重点，以及家庭资源投放的节奏与分寸',
    '兴趣培养': '兴趣的发现、试错与坚持之间的平衡，避免过度安排',
    /* 女儿 · 成长痕迹 / 家庭 · 相册 */
    '照片归类与整理': '按时间、主题、人物归类的方法，以及批量整理与去重的效率做法',
    '成长时间轴': '成长里程碑时间轴的编排逻辑与关键节点的取舍',
    '影集主题选择': '影集主题与叙事线索的确定，以及照片筛选的原则',
    '照片挑选与排序': '照片的挑选标准与叙事排序（起承转合）',
    '配乐与字幕': '配乐风格与节奏的选择、字幕文案的写法与出现时长',
    '背景音乐': '背景音乐的风格匹配与版权注意事项',
    '字幕文案': '字幕文案的写法、语气与节奏控制',
    '剪辑节奏': '镜头时长、转场方式与整体节奏的把控',
    '导出与分享': '导出格式、分辨率与分享渠道的选择及隐私考虑',
    '导出格式与分享': '导出格式、分辨率与分享渠道的选择及隐私考虑',
    '画面尺寸': '影集的画面尺寸与宽高比选择（适配手机与电视）',
    '隐私与备份': '儿童影像的隐私风险与本地/云端备份策略',
    '纪念文案撰写': '纪念文案的写法、语气与篇幅控制',
    /* 女儿 · 主题风格 */
    '配色与审美': '配色的和谐原则与婴幼儿视觉偏好',
    '女宝 / 男宝适配': '不同性别偏好的配色差异，以及如何避免刻板化',
    '护眼与可读性': '对比度、字号与亮度对可读性和视力的影响',
    '界面一致性': '视觉元素的一致性与信息层级的清晰表达',
    '长期使用舒适度': '长时间使用的视觉疲劳与操作便利性',
    /* 母亲 · 健康 */
    '产后恢复': '产后各系统的恢复节奏、恶露与伤口观察，以及何时可以恢复运动',
    '体重与体脂': '产后体重与体脂的变化节奏、安全减重速度与饮食运动配合',
    '体重管理': '产后体重管理的节奏、安全能量缺口范围，以及哺乳期的特殊考虑',
    '体脂率': '体脂率的估算方法与局限、健康区间，以及变化趋势的解读',
    '运动方案': '按恢复阶段分期安排运动：盆底与核心优先，有氧与力量的配比',
    '饮食搭配': '哺乳期与非哺乳期的营养结构、关键营养素与进食节奏',
    '盆底康复': '盆底功能自评、凯格尔训练的正确做法与进阶，以及何时需要就医评估',
    '盆底肌康复': '盆底功能自评、凯格尔训练的正确做法与进阶，以及何时需要就医评估',
    '腹直肌分离': '分离的自测与分级、需要避免的禁忌动作，以及分阶段恢复训练路径',
    '腹直肌恢复': '分离的自测与分级、需要避免的禁忌动作，以及分阶段恢复训练路径',
    '睡眠改善': '睡眠碎片化的应对、夜间轮班与白天补眠策略，以及入睡困难的处理',
    '睡眠与精力': '睡眠与精力的相互影響，以及碎片化睡眠下的精力管理',
    '精力提升': '疲劳的原因排查（贫血、甲状腺、睡眠债）与渐进式恢复',
    '情绪管理': '情绪波动的识别与调节，以及产后情绪问题的筛查边界',
    '伴侣关系': '产后亲密关系的维护、沟通方式与分工协商',
    '家庭分工': '显性与隐性劳动的盘点、分工协商与可执行的分担方案',
    '职业规划': '回归职场的时间表、技能维持与职业身份连续性',
    '中医调养': '中医体质的辨识与食养、经络调理与四季调摄',
    '中医体质': '中医体质的辨识要点、兼夹体质的处理，以及食养与起居调摄',
    '西医指标': '需要关注与复查的临床指标（血常规、甲功、血糖等）及其意义',
    /* 母亲 · 背景设定 */
    '角色与身份认同': '母亲角色与自我身份的整合，以及价值感的重建路径',
    '家庭与工作安排': '工作与家庭的安排方式、边界设定与轮班协商',
    '精力与休息节奏': '精力分配与休息节奏的设计，避免过度消耗',
    '支持系统与求助': '支持网络的盘点，以及如何把求助说成具体可执行的请求',
    '个人目标与阶段重点': '阶段性目标的设定与取舍依据',
    '价值观与取舍': '家庭价值观的澄清，以及在冲突时的决策依据',
    /* 母亲 · 快乐 / 夫妻 */
    '情绪调节': '情绪的识别、命名与调节技巧（含生理层面的降噪）',
    '自我关怀': '以自我关怀替代自我批评的具体练习与日常话术',
    '伴侣沟通': '具体化表达、非暴力沟通，以及冲突中的修复尝试',
    '家庭和睦': '家庭关系的维护机制与冲突预防',
    '角色平衡': '多重角色的轮动与边界（以周为单位，而非每日平衡）',
    '职业追求': '职业意义感的维持与"低剂量持续"的策略',
    '压力应对': '压力的评估与应对资源盘点，以及放松训练',
    '正念练习': '正念呼吸与身体扫描的入门做法、频次与常见困难',
    '育儿分歧': '育儿分歧的处理流程，以及不在孩子面前争执的原则',
    '沟通不畅': '沟通模式的问题定位与可操作的改善步骤',
    '亲密关系': '亲密关系的修复步骤与情感账户的持续存款',
    '财务压力': '家庭财务压力的来源、缓解路径与沟通方式',
    '长辈相处': '与长辈在育儿上的边界设定与协作方式',
    '分工协调': '家务与育儿分工的协商机制与定期调整',
    '冲突修复': '冲突后的修复步骤与关系重建',
    /* 家庭 · HAPPY BINGO */
    '家庭活动安排': '家庭活动的类型、频次与低成本的安排方式',
    '家务与分工': '家务清单化与分工的公平感（含隐形劳动）',
    '家庭仪式感': '家庭仪式的设计与坚持（低成本、高情感收益）',
    '亲友往来': '亲友往来与人情往来的分寸把握',
    '影像与记录': '家庭影像的记录方式与归档策略',
    '居家环境': '居家环境的安全与舒适（含婴幼儿居家安全）',
    '家庭财务': '家庭收支结构与储蓄目标的整体规划',
    '收支结构分析': '收入与支出结构分析、固定与变动支出的合理比例',
    '预算与节流': '预算的制定与执行，以及可持续的节流项',
    '储蓄与目标': '储蓄目标的设定与自动化的存钱机制',
    '家庭保障': '保险与应急金的合理配置顺序',
    '大额支出决策': '大额支出的决策框架与机会成本评估',
    '记账习惯': '记账的简化方法与长期坚持的技巧',
    '财务风险': '家庭财务风险的识别与对冲方式',
    /* 家庭 · 散文 */
    '文风与大师模仿': '文风模仿的方法（句式、节奏、用词）与避免抄袭的边界',
    '素材选取': '写作素材的选取与剪裁原则',
    '结构与节奏': '文章结构的设计与叙事节奏的把控',
    '语言润色': '语言的润色与删减原则（少即是多）',
    '情感表达': '情感表达的分寸与真实感',
    '标题拟定': '标题的拟定技巧与常见类型',
    '导出与排版': '导出格式与排版规范'
  };

  /* 按栏目给出该标签对应的具体提问 */
  function asksFor(rn) {
    const pre = String(rn || '').split('.')[0];
    if (rn === 'm.health') return '①可能的原因与机制 ②分阶段、每天/每周可执行的方案（含饮食、运动、作息） ③中医与西医分别怎么看、如何结合 ④需要就医或检查的警示信号';
    if (pre === 'm') return '①当前状态是否正常、判断依据是什么 ②最优先的 1-2 个可立即执行的动作 ③需要求助或转介专业人员的信号';
    if (pre === 'd') return '①在当前月龄下是否属于常见范围、依据是什么 ②家庭可操作的处理步骤（含频次与时长） ③什么情况需要就医或复查';
    if (pre === 'b') return '①可立即执行的方案（尽量给示例：结构、文案或表格） ②不同做法的取舍与理由 ③常见误区提醒';
    return '①可能原因 ②可执行的分步骤方案 ③需要注意或就医的情况';
  }

  /* 按栏目给出回答要求 */
  function outReq(rn, board) {
    const pre = String(rn || '').split('.')[0];
    if (rn === 'm.health') return '分点给出、可直接执行；涉及身体时请分别给出"中医视角""西医视角"以及"中西医综合建议"；说明依据（指南、研究或权威机构）。';
    if (pre === 'm') return '语气温和、避免说教；分点给出可执行的建议；区分"可以自己做的"与"需要专业帮助的"。';
    if (pre === 'd') return '请结合宝宝当前月龄与 WHO/CDC 等权威标准判断；给出家庭可操作步骤与需要就医的信号。';
    if (pre === 'b') return '给出可立即落地的方案与示例，并说明取舍理由。';
    return '分点给出、可执行，并尽量说明依据（指南或研究）。';
  }

  /* 组装指令文本（随所选标签动态生成） */
  function compose(o) {
    o = o || {};
    const board = o.board || '家庭工作台';
    const mod = o.module || '';
    const rn = o.rn || '';
    const ctx = (o.context || '').trim();
    const tags = (o.tags || []).filter(Boolean);
    const q = (o.question || '').trim();
    const L = [];
    L.push('我是家长，正在使用「' + board + (mod ? ' · ' + mod : '') + '」记录家庭与宝宝的成长数据，需要更专业、个性化的建议。');
    if (ctx) L.push('', '【我已记录的数据背景】', ctx);
    if (q) L.push('', '【我的具体情况】', q);
    if (tags.length) {
      L.push('', '【我希望重点咨询的方向】（共 ' + tags.length + ' 项，请逐项回答）');
      tags.forEach((t, i) => {
        const f = TAG_FOCUS[t] || ('围绕「' + t + '」给出针对性分析与可执行建议');
        L.push('');
        L.push((i + 1) + '）' + t);
        L.push('   关注点：' + f);
        L.push('   请回答：' + asksFor(rn));
      });
    } else {
      L.push('', '【我希望重点咨询的方向】', '整体评估与下一步建议（未细选方向）');
    }
    L.push('', '【回答要求】', outReq(rn, board));
    L.push('', '请基于上述信息作答；若涉及用药、诊断或需要面诊判断的情况，请明确提示以医生面诊意见为准。');
    return L.join('\n');
  }

  /* 复制指令（尽力兼容，失败则弹窗展示） */
  function copyPrompt(text) {
    const done = () => toast('指令已复制，去 AI App 粘贴即可继续提问');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, () => fallback(text));
    } else fallback(text);
  }
  function fallback(text) {
    const layer = $('#modalLayer');
    const mask = el('div', { class: 'modal-mask on' });
    const mb = el('div', { class: 'modal on' });
    mb.innerHTML = `<h3>指令已为你整理好</h3>
      <p class="tiny muted" style="line-height:1.7;margin:0 0 8px">复制下面的指令，粘贴到任意 AI App 中即可精确继续提问：</p>
      <textarea class="textarea" id="cp" style="height:200px;font-size:12px;line-height:1.6">${esc(text)}</textarea>
      <div class="modal-act"><button class="btn primary" data-a="ok">复制</button></div>`;
    layer.appendChild(mask); layer.appendChild(mb);
    const ta = mb.querySelector('#cp');
    const close = () => { mask.remove(); mb.remove(); };
    mask.onclick = close;
    mb.querySelector('[data-a=ok]').onclick = () => { try { ta.select(); document.execCommand('copy'); } catch (e) { } toast('已复制'); close(); };
    setTimeout(() => { ta.focus(); ta.select(); }, 340);
  }

  /* 打开辅助面板 */
  function open(o) {
    o = o || {};
    const board = o.board || '家庭工作台';
    const rn = o.rn || '';
    const modName = o.module || '';
    const defTags = (o.tags && o.tags.length ? o.tags : resolveTags(rn, o.boardKey)).slice();
    const sel = new Set(defTags);
    const scope = modName ? board + ' · ' + modName : board;
    const body = el('div', { class: 'stack' });
    body.innerHTML = `
      <div class="note">本工作台给出的是基于内置知识库与权威标准的科普参考；如需更个性化的连续对话，可把下面的「指令」直接带去专业 AI App 继续问。</div>
      ${o.context ? `<div class="card" style="margin-bottom:10px"><b style="font-size:13.5px">当前数据背景</b><p class="tiny muted" style="margin:6px 0 0;line-height:1.7;white-space:pre-wrap">${esc(o.context)}</p></div>` : ''}
      <div class="field"><label>咨询方向 · 来自「${esc(scope)}」（点选可增删）</label>
        <div class="chips" id="tg">${defTags.map((t) => `<button class="chip on" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>
        <div class="btn-row" style="margin-top:8px">
          <input class="input" id="newTag" placeholder="自定义方向，如：夜醒频繁" style="flex:1">
          <button class="btn sm" id="addTag">添加</button>
        </div>
      </div>
      <div class="field"><label>补充你的具体情况（可选，会并入指令）</label>
        <textarea class="textarea" id="q" style="height:70px;font-size:12.5px;line-height:1.6" placeholder="例如：宝宝最近夜醒频繁，每晚 3-4 次，白天精神尚可…">${esc(o.question || '')}</textarea>
      </div>
      <div class="field"><label>自动整理的指令（可手动修改）</label>
        <textarea class="textarea" id="pr" style="height:170px;font-size:12px;line-height:1.6"></textarea>
      </div>
      <button class="btn primary block" id="copy">复制指令</button>
      <div class="sec" style="margin-top:14px"><h3>打开 AI App 继续咨询</h3><span class="sub">国内 / 国外</span></div>
      <div id="apps"></div>`;
    const s = Sheet.open({ title: o.title || '进一步咨询 AI 助手', body });
    const ta = body.querySelector('#pr');
    const qEl = body.querySelector('#q');
    const tagBox = body.querySelector('#tg');
    const refreshPrompt = () => {
      ta.value = compose({ board, module: modName, rn, context: o.context, tags: [...sel], question: qEl.value });
    };
    const bindChip = (b) => {
      b.onclick = () => {
        if (sel.has(b.dataset.t)) { sel.delete(b.dataset.t); b.classList.remove('on'); }
        else { sel.add(b.dataset.t); b.classList.add('on'); }
        refreshPrompt();
      };
    };
    tagBox.querySelectorAll('.chip').forEach(bindChip);
    qEl.oninput = refreshPrompt;
    body.querySelector('#addTag').onclick = () => {
      const v = (body.querySelector('#newTag').value || '').trim();
      if (!v) return;
      if (!sel.has(v)) {
        sel.add(v);
        const b = el('button', { class: 'chip on' }, esc(v));
        b.dataset.t = v;
        bindChip(b);
        tagBox.appendChild(b);
      }
      body.querySelector('#newTag').value = '';
      refreshPrompt();
    };
    refreshPrompt();
    body.querySelector('#copy').onclick = () => copyPrompt(ta.value);

    // App 入口（分组）
    const appsBox = body.querySelector('#apps');
    ['国内', '国外'].forEach((region) => {
      const g = el('div'); g.style.margin = '8px 0 4px';
      g.innerHTML = `<div class="tiny muted" style="margin:6px 0">${region}</div>`;
      const wrap = el('div', { class: 'chips' });
      APPS.filter((a) => a.region === region).forEach((a) => {
        const b = el('button', { class: 'chip app' }, esc(a.n) + ' ↗');
        b.onclick = () => {
          copyPrompt(ta.value);
          try { window.open(a.u, '_blank', 'noopener'); } catch (e) { location.href = a.u; }
          toast('已复制指令并打开 ' + a.n);
        };
        wrap.appendChild(b);
      });
      g.appendChild(wrap); appsBox.appendChild(g);
    });
    return s;
  }

  /* 便捷：根据当前数据生成各板块 context 片段 */
  function ctxDaughter() {
    const p = Store.get('d.profile', null);
    const recs = Store.get('d.records', []);
    if (!p) return '尚未建立宝宝档案。';
    const days = D.days(p.birth, D.today());
    const last = recs[recs.length - 1];
    const parts = [];
    parts.push(`${p.sex === 'f' ? '女' : '男'}宝，出生 ${D.fmt(p.birth, 'cn')}，当前 ${D.ageText(days)}`);
    if (last) {
      if (last.h) parts.push('身高 ' + last.h + 'cm');
      if (last.w) parts.push('体重 ' + last.w + 'kg');
      if (last.hc) parts.push('头围 ' + last.hc + 'cm');
      if (last.sleep) parts.push('近期睡眠 ' + last.sleep + 'h/日');
    }
    return parts.join('；') + '。';
  }
  function ctxMother() {
    const m = MotherProfile && MotherProfile.get ? MotherProfile.get() : null;
    const h = Store.get('m.health', []);
    const b = Store.get('m.body', {});
    const parts = [];
    if (m && m.a) {
      parts.push('产后阶段：' + (KB.MOTHER_QUIZ.find((q) => q.id === 'postpartum') ? '' : '') + (['孕晚期/临产', '0-3个月', '3-6个月', '6-12个月', '1-3岁', '3岁以上'][m.a.postpartum] || ''));
      if (m.summary) parts.push(m.summary);
    }
    if (b) { if (b.height) parts.push('身高 ' + b.height + 'cm'); if (b.pre) parts.push('孕前体重 ' + b.pre + 'kg'); }
    if (h.length) {
      const last = h[h.length - 1];
      if (last.w) parts.push('最近体重 ' + last.w + 'kg');
      if (last.fat) parts.push('体脂 ' + last.fat + '%');
      if (last.pelvic != null) parts.push('盆底自评 ' + last.pelvic + '/5');
    }
    return parts.join('；') + '。';
  }

  function safeCtx(fn) { try { return fn ? fn() : ''; } catch (e) { return ''; } }

  /* 通用底部入口：每个二级视图末尾附「细化指令并咨询 AI」 */
  function footerFor(rn, title) {
    rn = rn || '';
    let board = '家庭工作台', boardKey = 'mother', context = '';
    if (rn.indexOf('d.') === 0) { board = '女儿成长'; boardKey = 'daughter'; context = safeCtx(ctxDaughter); }
    else if (rn.indexOf('m.') === 0) { board = '母亲身心'; boardKey = 'mother'; context = safeCtx(ctxMother); }
    else if (rn.indexOf('b.') === 0) { board = '家庭 · HAPPY BINGO'; boardKey = 'family'; context = ''; }
    const btn = el('button', { class: 'btn block aihelp-foot', id: 'aihelpFoot' }, '🌐 无法完美解答时 · 细化指令并咨询 AI');
    btn.onclick = () => open({ board, boardKey, rn, module: title || '', context, title: '进一步咨询 AI 助手' });
    return btn;
  }

  return { open, compose, footerFor, resolveTags, APPS, TAGS, RN_TAGS, ctxDaughter, ctxMother };
})();
