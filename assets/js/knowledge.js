/* ============================================================
   knowledge.js · 知识与引用库
   所有分析与建议均以此为据，并附可核查来源链接
   ============================================================ */
window.KB = (function () {
  /* ---------------- 权威来源索引 ---------------- */
  const REF = {
    who_std: { n: 'WHO Child Growth Standards（生长标准）', u: 'https://www.who.int/tools/child-growth-standards' },
    who_breast: { n: 'WHO · 婴幼儿喂养指南', u: 'https://www.who.int/news-room/fact-sheets/detail/infant-and-young-child-feeding' },
    who_motor: { n: 'WHO · 儿童运动发育里程碑（Multicentre Growth Reference Study）', u: 'https://www.who.int/tools/child-growth-standards/standards' },
    cdc_growth: { n: 'CDC 2000 Growth Charts（LMS 参数）', u: 'https://www.cdc.gov/growthcharts/percentile_data_files.htm' },
    cdc_milestone: { n: 'CDC · 儿童发育里程碑（Milestone Tracker）', u: 'https://www.cdc.gov/ncbddd/actearly/milestones/index.html' },
    aap: { n: 'American Academy of Pediatrics（AAP）健康儿童指南', u: 'https://www.healthychildren.org/' },
    aap_sleep: { n: 'AAP / National Sleep Foundation 儿童睡眠时长共识', u: 'https://www.healthychildren.org/English/healthy-living/sleep/Pages/Healthy-Sleep-Habits.aspx' },
    cn_wst423: { n: '中国卫生行业标准 WS/T 423-2013《5岁以下儿童生长状况判定》', u: 'http://www.nhc.gov.cn/' },
    cn_immune: { n: '中国疾病预防控制中心 · 国家免疫规划疫苗儿童免疫程序（2021年版）', u: 'https://www.chinacdc.cn/jkzt/ymyjz/' },
    acog_postpartum: { n: 'ACOG · 产后恢复与 Optimizing Postpartum Care', u: 'https://www.acog.org/clinical/clinical-guidance/committee-opinion/articles/2018/05/optimizing-postpartum-care' },
    acog_exercise: { n: 'ACOG · 孕期与产后运动（FAQ）', u: 'https://www.acog.org/womens-health/faqs/exercise-during-pregnancy' },
    mayo: { n: 'Mayo Clinic · 产后恢复（Postpartum care）', u: 'https://www.mayoclinic.org/healthy-lifestyle/labor-and-delivery/in-depth/postpartum-care/art-20047234' },
    tcm_constitution: { n: '中华中医药学会《中医体质分类与判定》（ZYYXH/T 157-2009，九种体质）', u: 'http://www.cacm.org.cn/' },
    tcm_qixue: { n: '中医基础理论：气血津液学说与经络学说', u: 'https://www.who.int/publications/i/item/9789241546799' },
    harvard_child: { n: 'Harvard University · Center on the Developing Child（Serve & Return / Executive Function）', u: 'https://developingchild.harvard.edu/' },
    apa: { n: 'American Psychological Association（APA）儿童发展研究', u: 'https://www.apa.org/topics/children' },
    stanford: { n: 'Stanford Graduate School of Education · 儿童与青少年发展', u: 'https://ed.stanford.edu/' },
    gottman: { n: 'Gottman Institute · 婚姻关系研究（四骑士、情感账户）', u: 'https://www.gottman.com/' },
    chapman: { n: 'Gary Chapman · 爱的五种语言', u: 'https://www.5lovelanguages.com/' },
    seligman: { n: 'Martin Seligman · 积极心理学 PERMA 模型', u: 'https://ppc.sas.upenn.edu/' },
    neff: { n: 'Kristin Neff · 自我关怀（Self-Compassion）三要素', u: 'https://self-compassion.org/' },
    cbt: { n: 'Aaron Beck / Albert Ellis · 认知行为疗法（CBT）', u: 'https://www.apa.org/ptsd-guideline/patients-and-families/cognitive-behavioral' },
    sdt: { n: 'Deci & Ryan · 自我决定理论（自主/胜任/关系）', u: 'https://selfdeterminationtheory.org/' },
    attachment: { n: 'Bowlby & Ainsworth · 依恋理论', u: 'https://www.apa.org/topics/parenting/attachment' },
    lazarius: { n: 'Lazarus & Folkman · 压力-应对（Transactional）模型', u: 'https://www.apa.org/topics/stress' },
    mindfulness: { n: 'Jon Kabat-Zinn · 正念减压（MBSR）', u: 'https://www.umassmed.edu/cfm/mindfulness-based-programs/' },
    baduanjin: { n: '国家体育总局 · 健身气功·八段锦（官方教学）', u: 'https://www.sport.gov.cn/' },
    yoga: { n: 'Yoga Journal / ACOG 产后运动建议', u: 'https://www.yogajournal.com/' },
    bf_est: { n: 'Deurenberg 等（1991）· 基于 BMI 的年龄/性别体脂率估算公式；ACE 体脂分类标准', u: 'https://pubmed.ncbi.nlm.nih.gov/?term=Deurenberg+body+fat+BMI+age+sex' }
  };
  const refList = (ids) => ids.map((i) => REF[i]).filter(Boolean);

  /* ---------------- 疫苗程序（中国 2021 版，以月龄计） ---------------- */
  const VACCINES = [
    { age: 0, label: '出生时', items: ['乙肝疫苗 第1剂', '卡介苗'] },
    { age: 1, label: '1月龄', items: ['乙肝疫苗 第2剂'] },
    { age: 2, label: '2月龄', items: ['脊灰灭活疫苗（IPV）第1剂'] },
    { age: 3, label: '3月龄', items: ['脊灰灭活疫苗 第2剂', '百白破 第1剂'] },
    { age: 4, label: '4月龄', items: ['脊灰减毒活疫苗（bOPV）第3剂', '百白破 第2剂'] },
    { age: 5, label: '5月龄', items: ['百白破 第3剂'] },
    { age: 6, label: '6月龄', items: ['乙肝疫苗 第3剂', 'A群流脑多糖疫苗 第1剂'] },
    { age: 8, label: '8月龄', items: ['麻腮风联合疫苗 第1剂', '乙脑减毒活疫苗 第1剂（或乙脑灭活 第1、2剂）'] },
    { age: 9, label: '9月龄', items: ['A群流脑多糖疫苗 第2剂'] },
    { age: 18, label: '18月龄', items: ['麻腮风联合疫苗 第2剂', '甲肝减毒活疫苗 第1剂', '百白破 第4剂'] },
    { age: 24, label: '2岁', items: ['甲肝减毒活疫苗 第2剂', '乙脑减毒活疫苗 第2剂'] },
    { age: 36, label: '3岁', items: ['A群C群流脑多糖疫苗 第1剂'] },
    { age: 48, label: '4岁', items: ['脊灰减毒活疫苗（bOPV）第4剂'] },
    { age: 72, label: '6岁', items: ['A群C群流脑多糖疫苗 第2剂', '白破疫苗 第1剂'] }
  ];

  /* ---------------- 发育里程碑（WHO / CDC / AAP 综合） ---------------- */
  const MILESTONES = [
    { m: 1, gross: '俯卧短暂抬头', fine: '握拳、抓握反射', lang: '发出喉音', social: '注视人脸' },
    { m: 2, gross: '俯卧抬头45°', fine: '手偶尔张开', lang: '咿呀发声', social: '社交性微笑' },
    { m: 3, gross: '抬头90°、翻身准备', fine: '主动抓握摇铃', lang: '咕咕发声', social: '追视、回应微笑' },
    { m: 4, gross: '翻身（俯→仰）', fine: '双手相握玩', lang: '大声笑', social: '认生萌芽' },
    { m: 6, gross: '独坐（双手支撑）', fine: '换手传递玩具', lang: '发出辅音 b/p/m', social: '认生明显' },
    { m: 8, gross: '手膝爬行', fine: '拇指食指捏取', lang: '重复音节 baba/mama', social: '互动游戏（躲猫猫）' },
    { m: 10, gross: '扶站、扶走', fine: '放开物品', lang: '听懂"不"', social: '挥手再见' },
    { m: 12, gross: '独站、学步', fine: '翻书、乱涂', lang: '有意识叫爸爸妈妈', social: '配合穿衣' },
    { m: 18, gross: '独走、小跑', fine: '搭3-4块积木', lang: '词汇20个左右', social: '指认身体部位' },
    { m: 24, gross: '跑、踢球', fine: '搭6块积木、翻书页', lang: '双词句', social: '平行游戏' },
    { m: 36, gross: '骑三轮车、单脚站', fine: '画圆、用剪刀', lang: '三词句、可理解', social: '轮流、假装游戏' },
    { m: 48, gross: '单脚跳', fine: '画人、写简单字', lang: '讲述故事', social: '合作游戏' },
    { m: 60, gross: '跳绳、接球', fine: '画三角、系扣', lang: '语法完整', social: '角色扮演、规则意识' }
  ];

  /* ---------------- 睡眠时长建议（NSF / AAP） ---------------- */
  const SLEEP_NEED = [
    { s: '0-3个月', min: 14, max: 17 },
    { s: '4-11个月', min: 12, max: 15 },
    { s: '1-2岁', min: 11, max: 14 },
    { s: '3-5岁', min: 10, max: 13 },
    { s: '6-12岁', min: 9, max: 12 }
  ];

  /* ---------------- 分阶段喂养与早教要点 ---------------- */
  const STAGE_GUIDE = [
    {
      key: '0-3个月', feed: '纯母乳或配方奶，按需喂养（每日 8-12 次）；无需额外补水。出生后数日开始补充维生素 D 400 IU/日。',
      sleep: '昼夜节律尚未建立，单次小睡 0.5-4 小时；仰卧位睡眠、独立婴儿床、避免床上软物（降低 SIDS 风险）。',
      early: '黑白卡追视、俯卧抬头练习（Tummy Time 每日累计 15-30 分钟）、面对面"发球—回球"式互动（Serve & Return）。',
      move: '被动操、抚触；清醒时多变换体位。'
    },
    {
      key: '3-6个月', feed: '仍以奶为主；满 6 月龄起引入辅食，从富铁泥糊（强化铁米粉、肉泥）开始，一次一种、观察 3 天。1 岁前不加盐糖、不吃蜂蜜。',
      sleep: '建立固定睡前程序（洗澡—喂奶—讲故事—放下），逐步培养自主入睡；总睡眠 12-15 小时。',
      early: '抓握玩具、翻身练习、亲子共读（布书/洞洞书）、回应式语言输入。',
      move: '翻身、拉坐、靠坐练习；每日俯卧 30 分钟以上。'
    },
    {
      key: '6-12个月', feed: '奶量 600-800 ml/日 + 2-3 次辅食；引入手指食物锻炼咀嚼；引入蛋黄、鱼、豆制品；避免整颗坚果、果冻、整颗葡萄（呛噎风险）。',
      sleep: '总睡眠 12-15 小时，含 2 次小睡；夜间逐步断夜奶。',
      early: '物体恒存游戏、爬行追逐、指认命名（名词轰炸）、简单指令。',
      move: '爬行、扶站扶走；每日地面自由活动时间 ≥ 60 分钟。'
    },
    {
      key: '1-2岁', feed: '三餐两点 + 奶 400-600 ml/日；食物多样化，鼓励自主进食；控制果汁（≤120 ml/日）。',
      sleep: '总睡眠 11-14 小时，1-2 次小睡过渡到 1 次。',
      early: '平行游戏、绘本共读、简单选择（二选一）培养自主性；屏幕时间 18 月龄前避免（视频通话除外）。',
      move: '独立行走、上下台阶、扔球；每日户外活动 ≥ 90 分钟。'
    },
    {
      key: '2-3岁', feed: '家庭餐为主，清淡少盐；培养餐桌规则与自主进食。',
      sleep: '总睡眠 11-14 小时，午后小睡 1-2 小时。',
      early: '假装游戏、情绪命名（"你很生气"）、简单轮流规则；屏幕时间 ≤1 小时/日且需陪伴共看。',
      move: '跑跳、踢球、骑平衡车；每日中高强度活动 ≥ 60 分钟。'
    },
    {
      key: '3-6岁', feed: '均衡膳食，足量钙与铁；规律三餐，限制游离糖。',
      sleep: '总睡眠 10-13 小时，多数孩子 4-5 岁后不再小睡。',
      early: '执行功能训练（红灯绿灯、记忆游戏）、同伴合作、绘本复述；屏幕时间 ≤1 小时/日。',
      move: '球类、骑行、舞蹈、游泳等结构化运动；每日活动 ≥ 120 分钟。'
    },
    {
      key: '学龄期', feed: '早餐必吃，保证优质蛋白与蔬果，足量饮水。',
      sleep: '6-12 岁 9-12 小时；固定就寝与起床时间。',
      early: '阅读习惯、目标设定与复盘、兴趣深度探索；屏幕娱乐 ≤2 小时/日。',
      move: '每周 ≥3 次中高强度运动，每次 ≥ 60 分钟。'
    }
  ];

  /* ---------------- 生长指标判定规则（WHO / WS/T 423-2013） ---------------- */
  const Z_BANDS = [
    { min: -99, max: -3, k: 'warn', t: '显著低于同龄水平', d: '建议在儿科/儿童保健科进一步评估营养与内分泌状况。' },
    { min: -3, max: -2, k: 'warn', t: '低于正常范围', d: '存在生长迟缓或低体重风险，需关注喂养密度、疾病史与吸收情况。' },
    { min: -2, max: -1, k: 'ok', t: '偏低但正常', d: '处于正常低值，结合遗传靶身高与生长速度综合判断。' },
    { min: -1, max: 1, k: 'ok', t: '中等水平', d: '位于同年龄同性别儿童的中位区间，生长状况良好。' },
    { min: 1, max: 2, k: 'ok', t: '偏高但正常', d: '高于平均水平，注意生长速度是否平稳。' },
    { min: 2, max: 3, k: 'warn', t: '高于正常范围', d: '体重/身高远超同龄水平时（BMI >+1 SD 超重风险、>+2 SD 超重、>+3 SD 肥胖）应调整饮食结构与活动量。' },
    { min: 3, max: 99, k: 'danger', t: '显著高于同龄水平', d: '建议由专业医师评估，排除内分泌或代谢因素。' }
  ];

  /* ---------------- 中医九种体质 ---------------- */
  const TCM = [
    { k: '平和质', t: '精力充沛、睡眠良好、适应力强', adv: '保持规律作息与均衡饮食，顺应四时调养即可。' },
    { k: '气虚质', t: '易疲乏、气短、自汗、易感冒', adv: '宜补气健脾：黄芪、山药、大枣、小米；避免过劳与生冷；推荐八段锦"两手托天理三焦""调理脾胃须单举"。' },
    { k: '阳虚质', t: '畏寒怕冷、手足不温、喜热饮', adv: '温阳散寒：生姜、桂圆、羊肉（适量）；注意腰腹足保暖；避生冷；宜温和有氧、晒太阳。' },
    { k: '阴虚质', t: '手足心热、口燥咽干、失眠多梦', adv: '滋阴润燥：银耳、百合、梨、桑葚；忌辛辣燥热；宜瑜伽阴式、静坐、早睡。' },
    { k: '痰湿质', t: '体型偏胖、身重困倦、口中黏腻', adv: '化痰祛湿：薏米、赤小豆、冬瓜；减少甜腻厚味；增加有氧运动与出汗。' },
    { k: '湿热质', t: '面油多、口苦口臭、易生痤疮', adv: '清热利湿：绿豆、苦瓜、黄瓜；忌油炸辛辣酒；规律作息、避免熬夜。' },
    { k: '血瘀质', t: '面色晦暗、易有瘀斑、痛经', adv: '活血行气：山楂、玫瑰、适度有氧；注意保暖与情绪疏泄。' },
    { k: '气郁质', t: '情绪低落、胸胁胀闷、易叹息', adv: '疏肝解郁：玫瑰花、陈皮、佛手；增加户外日照与社交；宜舒展类运动与正念呼吸。' },
    { k: '特禀质', t: '过敏体质、易起疹、打喷嚏', adv: '规避已知过敏原；固表益气：山药、黄芪（遵医嘱）；居家控湿除螨。' }
  ];

  /* ---------------- 产后运动（西方瑜伽 / 八段锦） ---------------- */
  const YOGA = [
    { n: '猫牛式（Marjariasana-Bitilasana）', g: '放松脊柱、缓解腰背紧张', c: '四足跪位，吸气塌腰抬头，呼气拱背含胸，8-10 组' },
    { n: '桥式（Setu Bandha Sarvangasana）', g: '激活臀肌与核心，改善骨盆前倾', c: '仰卧屈膝，抬臀至肩-髋-膝一线，保持 5 次呼吸，3 组' },
    { n: '婴儿式（Balasana）', g: '舒缓下背与盆底', c: '跪坐前屈，双臂前伸，保持 1-2 分钟' },
    { n: '仰卧束角式（Supta Baddha Konasana）', g: '促进盆腔血液循环', c: '仰卧脚心相对，膝下沉，保持 3-5 分钟' },
    { n: '腹式呼吸 + 横膈呼吸', g: '盆底与腹横肌协同重建', c: '仰卧，吸气腹部 360° 扩张，呼气轻收盆底，10 分钟/日' }
  ];
  const BADUANJIN = [
    { n: '第一式 两手托天理三焦', g: '舒展胸腹、调理气机', c: '双手上托过头，掌心向上，踮脚，重复 6 次' },
    { n: '第二式 左右开弓似射雕', g: '扩胸理气、强健肺气', c: '马步拉弓势，左右各 3 次' },
    { n: '第三式 调理脾胃须单举', g: '健脾和胃、升降气机', c: '一手上举一手下按，交替 6 次' },
    { n: '第四式 五劳七伤往后瞧', g: '缓解颈肩劳损', c: '转头后瞧，左右各 3 次' },
    { n: '第五式 摇头摆尾去心火', g: '降心火、安神志', c: '马步俯身摆尾，左右各 3 次' },
    { n: '第六式 两手攀足固肾腰', g: '固肾强腰', c: '俯身攀足，起身，重复 6 次' },
    { n: '第七式 攒拳怒目增气力', g: '疏肝增力', c: '马步冲拳，左右各 3 次' },
    { n: '第八式 背后七颠百病消', g: '调和气血、收功', c: '提踵震动下落，7 次' }
  ];
  const VIDEO = {
    yoga: 'https://search.bilibili.com/all?keyword=%E4%BA%A7%E5%90%8E%E4%BF%AE%E5%A4%8D%E7%91%9C%E4%BC%BD',
    yoga_en: 'https://www.youtube.com/results?search_query=postpartum+yoga+for+beginners',
    baduanjin: 'https://www.sport.gov.cn/',
    baduanjin_v: 'https://search.bilibili.com/all?keyword=%E5%85%AB%E6%AE%B5%E9%94%A6%E5%AE%98%E6%96%B9%E6%95%99%E5%AD%A6'
  };

  /* ---------------- 运动打卡项目库（含多站点视频入口） ----------------
     说明：外部视频站点（B 站 / YouTube）在 PWA 内无法稳定内嵌播放，
     故采用「多站点直达链接」方式，点击即在浏览器/对应 App 打开，
     既覆盖中文教学也覆盖英文教学与官方权威说明。                     */
  const bili = (k) => 'https://search.bilibili.com/all?keyword=' + encodeURIComponent(k);
  const yt = (k) => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(k);

  const EXERCISES = [
    {
      id: 'baduanjin', n: '八段锦', cat: '中医导引', color: '#C9A227',
      tag: '低强度 · 全身调理',
      fit: '产后普遍适用；气虚、阳虚体质尤其推荐',
      tip: '全套 8 式约 15 分钟，每式 6-8 遍，动作配合呼吸、松静自然。初学可先练第一式（两手托天理三焦）与第三式（调理脾胃须单举）。',
      v: [{ s: '哔哩哔哩 · 中文完整教学', u: bili('八段锦 完整教学 口令版') }, { s: 'YouTube · Baduanjin', u: yt('baduanjin qigong full routine') }, { s: '国家体育总局 · 健身气功', u: 'https://www.sport.gov.cn/' }]
    },
    {
      id: 'kegel', n: '凯格尔训练（盆底肌）', cat: '盆底康复', color: '#7FB5C9',
      tag: '随时可做 · 产后首选',
      fit: '所有产后妈妈；有漏尿或盆底自评偏低者必做',
      tip: '每日 3 组 × 10 次：收缩盆底 5 秒、放松 5 秒。不要憋气，不要用腹肌、臀部代偿。中断尿流仅用于初次定位肌肉，不作日常训练。',
      v: [{ s: '哔哩哔哩 · 产后盆底修复', u: bili('凯格尔运动 产后 盆底肌修复 教程') }, { s: 'YouTube · Kegel', u: yt('postpartum kegel exercises how to do') }, { s: 'Mayo Clinic · 官方说明', u: 'https://www.mayoclinic.org/healthy-lifestyle/womens-health/in-depth/kegel-exercises/art-20045283' }]
    },
    {
      id: 'yoga', n: '产后瑜伽', cat: '柔韧与力量', color: '#9FD3B0',
      tag: '中低强度 · 身心同调',
      fit: '产后 6 周后（顺产恢复良好）/ 剖宫产 8-10 周后',
      tip: '从猫牛式、婴儿式、桥式等温和体式开始，配合腹式呼吸；避免深度扭转、强烈后弯与长时间屏气。',
      v: [{ s: '哔哩哔哩 · 产后修复瑜伽', u: bili('产后修复瑜伽 入门') }, { s: 'YouTube · Postpartum Yoga', u: yt('postpartum yoga for beginners') }]
    },
    {
      id: 'pilates', n: '普拉提', cat: '核心稳定', color: '#8E7CC3',
      tag: '中强度 · 深层核心',
      fit: '腹直肌分离 < 2 指且盆底功能恢复后',
      tip: '强调横向呼吸与深层核心，避免卷腹类屈曲动作；若分离未恢复，先做腹横肌训练再进阶。',
      v: [{ s: '哔哩哔哩 · 普拉提入门', u: bili('普拉提 入门 核心训练') }, { s: 'YouTube · Pilates Core', u: yt('postpartum pilates core safe') }]
    },
    {
      id: 'core', n: '腹横肌 / 核心重建', cat: '核心重建', color: '#D98C6A',
      tag: '低强度 · 分离修复',
      fit: '腹直肌分离者的首选核心训练',
      tip: '仰卧屈膝，吸气腹部 360° 扩张，呼气轻收盆底与下腹（Drawing-in），10 分钟/日。严禁卷腹、仰卧起坐、平板支撑、双足同时抬起。',
      v: [{ s: '哔哩哔哩 · 腹直肌分离修复', u: bili('腹直肌分离 修复 训练') }, { s: 'YouTube · Diastasis Recti', u: yt('diastasis recti safe core exercises') }]
    },
    {
      id: 'bridge', n: '臀桥 / 桥式', cat: '核心重建', color: '#C77D6A',
      tag: '低强度 · 臀与后链',
      fit: '普遍适用；腰背酸痛者友好',
      tip: '仰卧屈膝，呼气时臀部抬起至肩-髋-膝成一线，停 2 秒缓慢落下，12-15 次 × 2 组。',
      v: [{ s: '哔哩哔哩 · 臀桥标准做法', u: bili('臀桥 标准动作 要领') }, { s: 'YouTube · Glute Bridge', u: yt('glute bridge proper form') }]
    },
    {
      id: 'catcow', n: '猫牛式', cat: '柔韧放松', color: '#8FB98A',
      tag: '极低强度 · 舒缓下背',
      fit: '普遍适用，久抱娃后放松首选',
      tip: '四点跪位，吸气塌腰抬头（牛式），呼气拱背低头（猫式），配合呼吸缓慢流动 8-10 轮。',
      v: [{ s: '哔哩哔哩 · 猫牛式', u: bili('猫牛式 瑜伽 要领') }, { s: 'YouTube · Cat Cow', u: yt('cat cow stretch') }]
    },
    {
      id: 'wallsit', n: '靠墙静蹲', cat: '力量', color: '#6A9BC3',
      tag: '低冲击 · 下肢力量',
      fit: '膝关节友好，适合不宜跑跳者',
      tip: '背靠墙，屈膝约 45-60°，保持 20-40 秒 × 3 组；膝盖不超过脚尖，感受大腿前侧发力。',
      v: [{ s: '哔哩哔哩 · 靠墙静蹲', u: bili('靠墙静蹲 正确姿势') }, { s: 'YouTube · Wall Sit', u: yt('wall sit exercise form') }]
    },
    {
      id: 'walk', n: '快走', cat: '有氧', color: '#5BB98C',
      tag: '低冲击 · 最易坚持',
      fit: '产后最早可开始的有氧运动',
      tip: '每周 3-5 次、每次 15-30 分钟，以"能说话不能唱歌"的强度为准；可推婴儿车完成。',
      v: [{ s: '哔哩哔哩 · 快走要点', u: bili('快走 正确姿势 减肥') }, { s: 'YouTube · Brisk Walking', u: yt('brisk walking for beginners') }]
    },
    {
      id: 'running', n: '跑步 / 慢跑', cat: '有氧', color: '#E0913B',
      tag: '中高强度 · 先评估盆底',
      fit: '盆底功能良好、无漏尿且核心恢复后',
      tip: '高冲击运动：若仍有漏尿或盆底不适，先完成盆底康复再开始。起始采用走跑交替（跑 1 分钟走 2 分钟）。',
      v: [{ s: '哔哩哔哩 · 产后跑步恢复', u: bili('产后 跑步 恢复 盆底') }, { s: 'YouTube · Return to Running', u: yt('return to running postpartum pelvic floor') }]
    },
    {
      id: 'cardio', n: '有氧操 / 居家有氧', cat: '有氧', color: '#E86A92',
      tag: '中强度 · 情绪加分',
      fit: '精力尚可时的趣味有氧',
      tip: '每次 15-25 分钟，注意避免跳跃类动作（跳箱、开合跳）直到盆底完全恢复。',
      v: [{ s: '哔哩哔哩 · 低冲击有氧操', u: bili('低冲击有氧操 居家 无跳跃') }, { s: 'YouTube · Low Impact Cardio', u: yt('low impact cardio workout no jumping') }]
    },
    {
      id: 'swim', n: '游泳', cat: '有氧', color: '#4FA3C7',
      tag: '零冲击 · 全身',
      fit: '恶露干净、伤口愈合后',
      tip: '低冲击全身运动，对关节友好；注意水质与保暖，出水后及时补温水与能量。',
      v: [{ s: '哔哩哔哩 · 游泳入门', u: bili('游泳 入门 自由泳 蛙泳') }, { s: 'YouTube · Swimming Basics', u: yt('swimming for beginners') }]
    },
    {
      id: 'bike', n: '骑行', cat: '有氧', color: '#79A87C',
      tag: '低冲击 · 户外可选',
      fit: '会阴/伤口恢复后',
      tip: '调整座垫高度避免腰膝劳损；户外注意安全与防晒，室内动感单车注意循序渐进。',
      v: [{ s: '哔哩哔哩 · 骑行入门', u: bili('骑行 入门 姿势') }, { s: 'YouTube · Cycling Basics', u: yt('cycling for beginners') }]
    },
    {
      id: 'stretch', n: '拉伸放松', cat: '恢复', color: '#A8C2D1',
      tag: '极低强度 · 每日可做',
      fit: '普遍适用；抱娃久坐后的即时缓解',
      tip: '针对胸肩（开胸）、髋屈肌、下背与小腿，每个部位静态保持 20-30 秒，不弹震、不疼痛。',
      v: [{ s: '哔哩哔哩 · 全身拉伸', u: bili('全身拉伸 放松 10分钟') }, { s: 'YouTube · Full Body Stretch', u: yt('full body stretch routine') }]
    },
    {
      id: 'mindful', n: '正念呼吸 / 冥想', cat: '神经恢复', color: '#B69BD6',
      tag: '静息 · 降低压力',
      fit: '睡眠不足、焦虑或情绪波动明显时',
      tip: '每日 10 分钟：4-7-8 呼吸（吸 4 秒、屏 7 秒、呼 8 秒）或身体扫描。对自主神经恢复与睡眠有直接帮助。',
      v: [{ s: '哔哩哔哩 · 正念冥想引导', u: bili('正念冥想 引导 10分钟') }, { s: 'YouTube · Mindfulness', u: yt('guided mindfulness meditation 10 minutes') }]
    }
  ];

  /* ---------------- 心理学理论（母亲模块用） ---------------- */
  const THEORY = {
    attachment: { n: '依恋理论（Bowlby / Ainsworth）', r: REF.attachment, d: '早期照护者的敏感回应形成内部工作模型，安全依恋是探索世界与情绪调节的底座。对母亲：先稳定自身被支持感，才能稳定回应婴儿。' },
    sdt: { n: '自我决定理论（Deci & Ryan）', r: REF.sdt, d: '幸福感来自自主性、胜任感、关系联结三大基本心理需要的满足。产后角色剧变时，三者同时受挤压，是疲惫感的核心来源。' },
    stress: { n: '压力-应对模型（Lazarus & Folkman）', r: REF.lazarius, d: '压力取决于"初级评估（这件事威胁我吗）"与"次级评估（我有资源应对吗）"。干预点在于重构评估 + 增加资源，而非单纯减少事件。' },
    perma: { n: 'PERMA 幸福模型（Seligman）', r: REF.seligman, d: '积极情绪、投入、人际关系、意义、成就五要素共同构成幸福感，可作为产后心理恢复的结构化抓手。' },
    cbt: { n: '认知行为疗法（Beck / Ellis）', r: REF.cbt, d: '识别自动化负性思维（如"我不是好妈妈"），检验证据，生成平衡替代想法，配合行为激活。' },
    selfCompassion: { n: '自我关怀三要素（Kristin Neff）', r: REF.neff, d: '善待自我、共通人性、正念觉察——用对待好友的方式对待自己，比自我批评更可持续地促进行为改变。' },
    mindfulness: { n: '正念减压 MBSR（Kabat-Zinn）', r: REF.mindfulness, d: '以不加评判的当下觉察打断反刍循环；每日 10 分钟呼吸觉察即可显著降低知觉压力。' },
    gottman: { n: '戈特曼婚姻研究', r: REF.gottman, d: '关系恶化的四骑士：批评、蔑视、防御、筑墙；解药是温和开场、修复尝试、接受影响、情感账户持续存款。' },
    chapman: { n: '爱的五种语言（Chapman）', r: REF.chapman, d: '肯定的言语、服务的行动、精心的时刻、身体的接触、接受的礼物——错位表达是"我付出很多，你却没感觉"的根源。' },
    serveReturn: { n: '发球—回球（Serve & Return）', r: REF.harvard_child, d: '儿童发出信号（发球），成人敏感回应（回球），是大脑架构搭建的核心机制，直接预测执行功能与语言发展。' },
    execFunc: { n: '执行功能（Harvard CDF）', r: REF.harvard_child, d: '工作记忆、抑制控制、认知灵活性三项核心能力，可通过游戏化练习训练，是学业与社会适应的强预测因子。' }
  };
  const PHILO = {
    confucian: { n: '儒家 · 中庸与角色平衡', d: '"致中和，天地位焉，万物育焉"（《中庸》）。角色之间不是取舍而是"时中"——在当下情境里找到最恰当的分寸，避免"过"与"不及"。' },
    daoist: { n: '道家 · 顺其自然与无为', d: '"道法自然""为无为"（《道德经》）。"无为"不是躺平，而是不逆规律强行；育儿中对应"减少控制、提供条件、允许节奏"。' },
    buddhist: { n: '佛家 · 正念与放下执念', d: '"应无所住而生其心"（《金刚经》）。觉察当下、不执着于"完美母亲"的相，以慈悲观照自身与他人。' }
  };

  /* ---------------- 未来发展方向（无限可能） ---------------- */
  const TALENT = {
    cognitive: {
      n: '认知发展倾向', dims: [
        { k: '语言与符号', sig: '早发声、词汇积累快、喜欢听故事与重复韵律' },
        { k: '逻辑与因果', sig: '喜欢拆装、分类排序、追问"为什么"、能发现规律' },
        { k: '空间与建构', sig: '偏好积木拼图、方向感好、能记住路线与布局' },
        { k: '观察与细节', sig: '注意到微小变化、偏好匹配游戏、耐心持久' }
      ]
    },
    personality: {
      n: '性格特质倾向', dims: [
        { k: '外向探索型', sig: '主动接近陌生人、恢复快、喜欢新鲜刺激' },
        { k: '内省专注型', sig: '独处时间长、兴趣深入、进入状态慢但专注' },
        { k: '高敏感共情型', sig: '易被声音/光线影响、察觉他人情绪、容易被感动' },
        { k: '行动实践型', sig: '偏好身体活动、动手先于语言、喜欢规则与竞技' }
      ]
    },
    potential: {
      n: '潜能方向', dims: [
        { k: '艺术（音乐/美术/舞蹈）', sig: '对节奏敏感、听到音乐有身体反应、喜欢涂画、色彩与造型偏好明显' },
        { k: '体育（协调/耐力/爆发）', sig: '大运动发展领先、平衡感好、喜欢攀爬跳跃、运动中情绪高涨' },
        { k: '学术（语言/数理/自然观察）', sig: '提问密集、喜欢数数与比较、对动植物或机械表现出持续好奇' },
        { k: '社交与领导', sig: '主动组织同伴、会分配角色、能安抚他人、在群体中影响力强' }
      ]
    }
  };
  const STAGE_PLAN = [
    {
      s: '0-3岁', goal: '安全感与感官—运动基础',
      acts: ['稳定照护者与回应式互动（Serve & Return）', '每日亲子共读 ≥15 分钟', '自由地面活动 ≥90 分钟', '提供多元感官素材，避免过早结构化训练', '屏幕时间：18 月龄前基本为零（视频通话除外）']
    },
    {
      s: '3-6岁', goal: '执行功能、语言爆发与社会性',
      acts: ['假装游戏与规则游戏（红灯绿灯、角色扮演）', '每日户外 ≥120 分钟，尝试球类/平衡车/舞蹈', '绘本复述与开放式提问（"你觉得接下来会怎样"）', '同伴合作机会（亲子园、社区活动）', '屏幕 ≤1 小时/日且需陪伴共看并讨论']
    },
    {
      s: '学龄期', goal: '自主性、兴趣深度与学习策略',
      acts: ['固定阅读与运动时间，形成习惯回路', '1-2 项兴趣深耕 + 1 项团队活动', '目标设定与周复盘（培养成长型思维）', '家务参与与责任岗位（胜任感来源）', '睡眠优先：6-12 岁保证 9-12 小时']
    }
  ];

  /* ---------------- 散文文风画像 ---------------- */
  const PROSE = {
    luxun: {
      n: '鲁迅风格', tag: '冷峻深刻 · 针砭时弊',
      traits: ['白描与反讽', '短句密集、顿挫有力', '由日常细节切入社会批判', '克制而带锋芒的情感'],
      open: '我家的后院有两棵树，一棵是枣树，另一棵也是枣树。',
      words: ['大约', '未必', '确乎', '向来', '其实', '无端', '然而', '罢了'],
      rhythm: '短句—顿—短句，多用重复与递进制造冷峭感'
    },
    zhuziqing: {
      n: '朱自清风格', tag: '细腻清新 · 情景交融',
      traits: ['通感与叠词', '长句舒缓、画面感强', '以景写情、情在景中', '温柔的怅惘'],
      open: '盼望着，盼望着，东风来了，春天的脚步近了。',
      words: ['悄悄', '渐渐', '蓊蓊郁郁', '淡淡的', '仿佛', '大约是', '脉脉', '静静地'],
      rhythm: '长句铺陈 + 叠词节奏，句尾轻收'
    },
    mopa: {
      n: '莫泊桑风格', tag: '现实主义 · 细节丰富',
      traits: ['客观白描', '细节堆叠塑造人物', '结尾反转或留白', '冷眼旁观的叙事视角'],
      open: '每天上午十一点，那辆驿车便准时从村口驶过。',
      words: ['照例', '一丝不苟', '仿佛', '然而', '整整', '只见', '仍旧'],
      rhythm: '中长句，细节并列推进，结尾突然收束'
    },
    gaook: {
      n: '高尔基风格', tag: '浪漫主义 · 富有激情',
      traits: ['海燕式呼告', '象征意象（风暴、海、太阳）', '排比与咏叹', '昂扬的战斗激情'],
      open: '在苍茫的大海上，狂风卷集着乌云。',
      words: ['燃烧', '呼唤', '翱翔', '怒吼', '黎明', '燃烧般', '勇敢地'],
      rhythm: '短促感叹句成串，层层上扬'
    },
    hemingway: {
      n: '海明威风格', tag: '简洁硬朗 · 冰山理论',
      traits: ['极简对话', '名词与动词为主，删尽形容词', '情感藏在水面之下', '电报式短句'],
      open: '他躺着，看着天，天很蓝。他没有说话。',
      words: ['很', '也好', '就这样', '然后', '没有', '只是'],
      rhythm: '极短句 + 重复结构，留白多'
    },
    zhangailing: {
      n: '张爱玲风格', tag: '细腻苍凉 · 都市情怀',
      traits: ['奇崛比喻', '色彩与气味通感', '对人性的冷透与悲悯', '细节处见荒凉'],
      open: '生命是一袭华美的袍，爬满了蚤子。',
      words: ['苍凉', '惘然', '华丽', '尘埃', '大约是', '然而', '终究', '凄清'],
      rhythm: '长短交错，比喻密集，语气轻而冷'
    },
    laoshe: {
      n: '老舍风格', tag: '京味幽默 · 平民视角',
      traits: ['儿化与口语', '善意的讽刺', '市井生活质感', '温厚的人道主义'],
      open: '院子里那棵枣树，年年结得挺欢实。',
      words: ['挺', '倒是', '甭提了', '一股子', '闹腾', '凑合', '实在', '干脆'],
      rhythm: '口语短句，节奏明快带俏皮'
    },
    bajin: {
      n: '巴金风格', tag: '激情澎湃 · 理想主义',
      traits: ['第一人称抒情', '反复呼告与排比', '对自由与光明的礼赞', '诚恳直白'],
      open: '我常常想，生命究竟是什么？它应当像一条奔流的河。',
      words: ['燃烧', '光明', '应当', '永远', '我要', '相信', '热烈地'],
      rhythm: '排比长句，情感层层推进'
    },
    xiaohong: {
      n: '萧红风格', tag: '质朴诗意 · 女性视角',
      traits: ['童心视角', '散文化句式与重复', '细节即情感', '淡淡的漂泊与温情'],
      open: '呼兰河这小城里边，以前住着我的祖父，现在埋着我的祖父。',
      words: ['就', '又', '还是', '也许', '慢慢地', '一直', '还'],
      rhythm: '重复句式、童稚口吻，朴素而有余味'
    },
    suzhou: {
      n: '汪曾祺风格', tag: '淡雅从容 · 人间烟火',
      traits: ['白描食物与风物', '短句轻快、留白多', '博识而谦逊', '温润的幽默'],
      open: '家乡的鸭蛋，是双黄的，筷子一扎，红油就冒出来了。',
      words: ['倒是', '倒是好', '不过', '大约', '很有些', '寻常', '清淡'],
      rhythm: '短句连缀，平实中见韵味'
    }
  };

  /* ---------------- 夫妻与家庭场景 ---------------- */
  const COUPLE = [
    {
      id: 'parenting', n: '育儿分歧',
      tension: '双方各自带着原生家庭的教养脚本，"为孩子好"的共识无法转化为一致行动。',
      theory: ['gottman', 'attachment'],
      script: [
        '开场（温和）："我想和你聊聊喂夜奶这件事，我不是要否定你，是想我们一起想个都能睡一会儿的办法。"',
        '复述（接受影响）："你担心的是____，我理解得对吗？"',
        '求同（共同目标）："我们其实都希望孩子____，也都希望我们俩别太累。"',
        '方案（小步试错）："我们试一周：周一三五我负责，周二四六你负责，周日复盘调整，可以吗？"'
      ],
      acts: ['约定"不在孩子面前争执教养方式"，分歧当天内私聊处理', '每周 20 分钟"育儿对齐会"，只谈流程不翻旧账', '各自写下 3 条最在意的教养底线，交换并找出交集', '把分歧写成"试验方案"而非"谁对谁错"，设定复盘日期']
    },
    {
      id: 'communication', n: '沟通不畅',
      tension: '信息在高情绪状态下传递，内容被语气吞没；一方追、一方逃。',
      theory: ['gottman', 'cbt'],
      script: [
        '暂停信号："我现在情绪上来了，给我 20 分钟缓一下，我一定会回来谈。"（避免筑墙）',
        '用"我陈述"替代表达："我感到____，因为____，我希望____。"（避免批评与蔑视）',
        '修复尝试："刚才我说话重了，我收回那句。"',
        '确认："你刚才说的关键点是____，我记下来了吗？"'
      ],
      acts: ['约定 24 小时内必须回到未完成对话，禁止冷处理过夜', '每天 10 分钟"无手机对话"，只聊感受不谈事务', '用共享清单替代口头交代，降低事务性摩擦', '情绪激动时先做 4-7-8 呼吸（吸 4 秒、屏 7 秒、呼 8 秒）再开口']
    },
    {
      id: 'intimacy', n: '亲密关系淡化',
      tension: '育儿分工挤占二人时间，肢体亲密与情感亲密同步下降，被误读为"不爱了"。',
      theory: ['chapman', 'perma'],
      script: [
        '"我很想你，不是因为要你做什么，就是想和你待一会儿。"',
        '"我这周有两次想抱你但没开口，下次我直接说，好吗？"',
        '"我们不谈孩子，只谈我们自己，十分钟就好。"'
      ],
      acts: ['固定每周一次二人时间（哪怕是在家散步 20 分钟），提前排进日历', '确认彼此的主要爱语，按对方的语言存款而非自己的', '每天一次 20 秒拥抱（催产素效应）', '把"谢谢"说出口：具体化感谢比泛泛赞美更有效']
    },
    {
      id: 'finance', n: '家庭财务压力',
      tension: '钱的问题表面是数字，实质是安全感与控制感的争夺。',
      theory: ['stress', 'sdt'],
      script: [
        '"我们先把事实摆出来：收入____，固定支出____，剩余____。"',
        '"我最担心的是____，你最担心的是____，我们的恐惧不一样，这很正常。"',
        '"这个月我们先砍掉一项非必要支出，试试看感受如何。"'
      ],
      acts: ['建立"共同账户 + 各自零用"的双账户结构，减少日常摩擦', '先存后花：发薪日先转固定储蓄，再安排支出', '设定 3-6 个月应急金目标，分批达成', '每月一次 30 分钟家庭财务会，只看数据不互相指责']
    },
    {
      id: 'elders', n: '与长辈相处',
      tension: '长辈的参与既是支持也是边界挑战，核心矛盾是"谁来定义这个家的规则"。',
      theory: ['confucian', 'gottman'],
      script: [
        '"妈，您做的这个____孩子特别喜欢，我们想在____这件事上试试另一个方法，您帮我们看看行不行。"',
        '"这是我们商量后定的，如果有问题我们承担，也请您帮我们守住。"',
        '"您的经验对我们很重要，但最后这一步让我们自己来，好吗？"'
      ],
      acts: ['明确"父母是第一责任人"，祖辈定位为协助者而非决策者', '给长辈保留 1-2 个完全由他们做主的领域（如辅食口味、周末游戏）', '感谢要具体且公开，分歧要具体且私下', '涉及安全底线（睡眠姿势、用药、安全座椅）不退让，用权威来源共同学习']
    },
    {
      id: 'worklife', n: '工作与家庭的拉扯',
      tension: '职场身份与母职身份相互挤压，产生持续性的角色内疚。',
      theory: ['sdt', 'selfCompassion'],
      script: [
        '"我这周有三个晚上必须加班，需要你负责____。"（具体化请求优于情绪化抱怨）',
        '"我今天没能陪孩子，我有点内疚。"（承认情绪，不做自我审判）'
      ],
      acts: ['把"平衡"改为"轮动"：以周为单位分配主责，而非每天都要五五分', '设定"在场质量"指标：每天 15 分钟全身心陪伴优于 2 小时心不在焉', '与雇主明确核心工作时间，形成可预期的边界', '每季度做一次角色盘点：哪些事可以外包/延后/放弃']
    },
    {
      id: 'motheridentity', n: '母亲自我认同的流失',
      tension: '成为母亲后，"我是谁"被"我是谁的妈妈"覆盖。',
      theory: ['sdt', 'selfCompassion', 'perma'],
      script: [
        '"除了妈妈，我还是____，这个部分对我很重要。"',
        '"我每周需要____小时属于自己，这不是自私，是让我能继续给出去的前提。"'
      ],
      acts: ['保留一项与育儿完全无关的活动（每周固定 1-2 小时）', '重拾一项旧兴趣或技能，设定可见的小目标', '建立母亲之外的社会角色联结（同事、朋友、社群）', '每天写下一件"今天我做得不错的事"']
    },
    {
      id: 'postpartum', n: '产后情绪低谷的相互支持',
      tension: '产后情绪波动被误解为"矫情"，导致求助延迟。',
      theory: ['attachment', 'mindfulness', 'cbt'],
      script: [
        '"我看你最近很累，这不是你的错，我们一起想办法。"',
        '"你不需要马上好起来，我在这儿。"'
      ],
      acts: ['学习产后抑郁/焦虑的预警信号（持续两周以上的低落、失眠、兴趣丧失、伤害念头）', '出现预警信号时及时寻求专业帮助，不自行判断', '夜间轮班，保证母亲有连续 4-5 小时睡眠', '分担"隐形劳动"：清单、采购、预约、社交安排']
    }
  ];

  /* ---------------- 背景设定问卷 ---------------- */
  const MOTHER_QUIZ = [
    {
      id: 'postpartum', q: '宝宝现在多大了？', opts: [
        { v: 0, t: '还在孕晚期 / 即将临产' }, { v: 1, t: '0-3个月（月子与新生儿期）' },
        { v: 2, t: '3-6个月' }, { v: 3, t: '6-12个月' }, { v: 4, t: '1-3岁' }, { v: 5, t: '3岁以上' }
      ]
    },
    {
      id: 'support', q: '你目前能获得的支持情况是？', opts: [
        { v: 3, t: '伴侣与长辈都能稳定帮忙' }, { v: 2, t: '伴侣支持较好，长辈有限' },
        { v: 1, t: '主要靠自己，偶尔有人搭把手' }, { v: 0, t: '基本独自承担' }
      ], w: { sdt: 1, stress: 1 }
    },
    {
      id: 'work', q: '你的职业状态是？', opts: [
        { v: 2, t: '产后已恢复工作' }, { v: 1, t: '休假中，计划回归' }, { v: 0, t: '暂时全职带娃' }
      ]
    },
    {
      id: 'stress', q: '最近最主要的压力来源是？（可多选）', multi: true, opts: [
        { v: 'sleep', t: '睡眠不足' }, { v: 'body', t: '身体恢复' }, { v: 'baby', t: '担心宝宝发育' },
        { v: 'relation', t: '伴侣/家庭关系' }, { v: 'money', t: '经济压力' }, { v: 'self', t: '自我价值感' }
      ]
    },
    {
      id: 'emotion', q: '近两周的情绪底色更接近？', opts: [
        { v: 3, t: '总体平和，偶有波动' }, { v: 2, t: '疲惫但还能撑住' },
        { v: 1, t: '经常低落或烦躁' }, { v: 0, t: '持续低落、提不起劲' }
      ], w: { cbt: 1, mindfulness: 1 }
    },
    {
      id: 'character', q: '你更倾向用哪种方式应对困难？', opts: [
        { v: 'action', t: '马上想办法解决' }, { v: 'talk', t: '找人倾诉' },
        { v: 'think', t: '自己想清楚再说' }, { v: 'avoid', t: '先放一放，等它过去' }
      ]
    },
    {
      id: 'body', q: '你对目前身体状态的感受是？', opts: [
        { v: 3, t: '恢复得不错' }, { v: 2, t: '基本可以，但有些部位没力气' },
        { v: 1, t: '明显疲惫、腰背或盆底不适' }, { v: 0, t: '有很多不适，很想改善' }
      ]
    },
    {
      id: 'philo', q: '遇到想不通的事时，哪句话更能安慰你？', opts: [
        { v: 'confucian', t: '“尽人事，而后安之”——把该做的做到，剩下的接受' },
        { v: 'daoist', t: '“顺其自然”——有些事急不来，顺着它的节奏走' },
        { v: 'buddhist', t: '“觉察当下”——先看见情绪，再决定怎么行动' },
        { v: 'western', t: '“我可以一小步一小步地改变”——找到具体可做的事' }
      ]
    },
    {
      id: 'sleep', q: '最近一周的睡眠质量更接近？', opts: [
        { v: 3, t: '基本能睡整段，或白天补觉够' }, { v: 2, t: '睡得浅、易醒但能恢复' },
        { v: 1, t: '经常夜醒、明显睡不够' }, { v: 0, t: '严重失眠或长期缺觉' }
      ]
    },
    {
      id: 'couple', q: '你和伴侣当前的关系质量？', opts: [
        { v: 3, t: '亲密、能互相支持' }, { v: 2, t: '总体还好，偶有摩擦' },
        { v: 1, t: '常因育儿争执' }, { v: 0, t: '冷淡或冲突频繁' }
      ]
    },
    {
      id: 'money', q: '经济压力给你的感受？', opts: [
        { v: 3, t: '基本无压力' }, { v: 2, t: '有一点但可控' },
        { v: 1, t: '比较明显' }, { v: 0, t: '压力很大' }
      ]
    },
    {
      id: 'social', q: '除了家人，你还有可倾诉的朋友或圈子吗？', opts: [
        { v: 3, t: '有稳定的朋友和社交' }, { v: 2, t: '有少数朋友但联系少' },
        { v: 1, t: '很少联系' }, { v: 0, t: '几乎孤立' }
      ]
    },
    {
      id: 'meTime', q: '每天有属于自己的、不被打扰的时间吗？', opts: [
        { v: 3, t: '有，≥1 小时' }, { v: 2, t: '有但不多' },
        { v: 1, t: '偶尔才有' }, { v: 0, t: '几乎没有' }
      ]
    },
    {
      id: 'breast', q: '目前的喂养方式主要是？', opts: [
        { v: 'breast', t: '母乳喂养为主' }, { v: 'mix', t: '混合喂养' },
        { v: 'formula', t: '配方奶为主' }, { v: 'none', t: '已基本离乳 / 其他' }
      ]
    },
    {
      id: 'perfect', q: '你会不会常觉得"自己做得不够好"？', opts: [
        { v: 3, t: '很少，能接纳不完美' }, { v: 2, t: '偶尔' },
        { v: 1, t: '经常' }, { v: 0, t: '几乎总是自责' }
      ]
    },
    {
      id: 'askHelp', q: '遇到困难时，你会主动求助吗？', opts: [
        { v: 2, t: '会，很自然' }, { v: 1, t: '犹豫，但会说' }, { v: 0, t: '很难开口' }
      ]
    },
    {
      id: 'momAge', q: '你的年龄大约？', opts: [
        { v: 0, t: '≤24 岁' }, { v: 1, t: '25-29 岁' },
        { v: 2, t: '30-34 岁' }, { v: 3, t: '35 岁及以上' }
      ]
    },
    {
      id: 'history', q: '孕前或过往，是否有明显的情绪低落 / 焦虑史？', opts: [
        { v: 0, t: '有，且持续过一段时间' }, { v: 1, t: '偶尔波动' }, { v: 2, t: '基本没有' }
      ]
    },
    {
      id: 'spirit', q: '是否有能给你支撑的信念 / 信仰 / 精神寄托？', opts: [
        { v: 2, t: '有，很有支撑' }, { v: 1, t: '有一点' }, { v: 0, t: '几乎没有' }
      ]
    },
    {
      id: 'symptoms', q: '身体上最困扰你的是？（可多选）', multi: true, opts: [
        { v: 'lowback', t: '腰背痛' }, { v: 'leak', t: '漏尿 / 盆底不适' },
        { v: 'dr', t: '腹直肌分离' }, { v: 'fatigue', t: '持续疲乏' },
        { v: 'pain', t: '伤口 / 疼痛' }, { v: 'none', t: '无明显不适' }
      ]
    }
  ];

  return {
    REF, refList, VACCINES, MILESTONES, SLEEP_NEED, STAGE_GUIDE, Z_BANDS, TCM,
    YOGA, BADUANJIN, VIDEO, EXERCISES, THEORY, PHILO, TALENT, STAGE_PLAN, PROSE, COUPLE, MOTHER_QUIZ
  };
})();
