/* ============================================================
   cats.js · 家庭财务管家 · 分类体系与基础工具
   集采主流记账 App 分类粒度：大类 → 子类两级，可自定义扩展
   ============================================================ */
(function () {
  'use strict';

  /* ---------- 支出：16 大类 / 约 150 子类 ---------- */
  const OUT = [
    { id: 'food', n: '餐饮美食', e: '🍚', subs: ['早餐', '午餐', '晚餐', '外卖', '食材采购', '蔬菜水果', '零食饮品', '咖啡茶饮', '聚餐请客', '调味粮油', '母婴辅食', '其他餐饮'] },
    { id: 'home', n: '居住居家', e: '🏠', subs: ['房租', '房贷', '物业费', '水费', '电费', '燃气费', '宽带网络', '家政保洁', '家具家电', '家居软装', '房屋维修', '搬家', '其他居住'] },
    { id: 'transport', n: '交通出行', e: '🚗', subs: ['公交地铁', '打车网约车', '加油', '停车费', '过路费', '高铁火车', '飞机机票', '汽车保养', '汽车保险', '洗车', '共享单车', '其他交通'] },
    { id: 'shopping', n: '购物消费', e: '🛍️', subs: ['日用百货', '服饰鞋包', '美妆护肤', '数码电子', '图书音像', '母婴用品', '运动户外', '珠宝配饰', '网购杂项', '其他购物'] },
    { id: 'medical', n: '医疗健康', e: '🏥', subs: ['挂号门诊', '药品', '检查检验', '住院手术', '疫苗', '体检', '牙科', '眼科', '康复理疗', '保健品', '心理咨询', '医疗保险', '其他医疗'] },
    { id: 'edu', n: '教育文化', e: '📚', subs: ['学费', '托育幼儿园', '课外培训', '兴趣班', '教材书籍', '在线课程', '考试报名', '学习用品', '其他教育'] },
    { id: 'baby', n: '育儿专项', e: '👶', subs: ['奶粉', '纸尿裤', '童装童鞋', '玩具', '绘本', '早教课', '儿童医疗', '儿童保险', '儿童摄影', '其他育儿'] },
    { id: 'fun', n: '娱乐休闲', e: '🎬', subs: ['电影演出', '旅游景点', '酒店住宿', '游戏充值', '会员订阅', 'KTV桌游', '运动场馆', '展览演出', '摄影写真', '其他娱乐'] },
    { id: 'social', n: '人情社交', e: '🎁', subs: ['红包礼金', '婚礼份子', '生日礼物', '节日送礼', '请客聚餐', '孝敬长辈', '慈善捐赠', '其他人情'] },
    { id: 'finance', n: '金融保险', e: '💳', subs: ['信用卡还款', '贷款利息', '银行手续费', '保险费', '投资亏损', '税费', '其他金融'] },
    { id: 'digital', n: '通讯数码', e: '📱', subs: ['手机话费', '流量宽带', '软件订阅', '云存储', 'App内购', '设备维修', '其他通讯'] },
    { id: 'pet', n: '宠物', e: '🐾', subs: ['宠物食品', '宠物医疗', '宠物用品', '宠物美容', '寄养', '其他宠物'] },
    { id: 'beauty', n: '个人护理', e: '💇', subs: ['理发美发', '美容美体', '化妆品', 'SPA按摩', '美甲', '其他护理'] },
    { id: 'travel', n: '旅行度假', e: '✈️', subs: ['旅行交通', '旅行住宿', '旅行餐饮', '门票', '旅行购物', '签证保险', '其他旅行'] },
    { id: 'work', n: '工作商务', e: '💼', subs: ['办公用品', '商务宴请', '差旅', '培训考证', '专业服务', '其他工作'] },
    { id: 'other', n: '其他支出', e: '📦', subs: ['未分类', '临时支出', '杂项', '其他'] }
  ];

  /* ---------- 收入：9 大类 / 约 50 子类 ---------- */
  const IN = [
    { id: 'salary', n: '工资薪金', e: '💰', subs: ['基本工资', '绩效奖金', '年终奖', '加班费', '提成佣金', '津贴补贴', '其他薪酬'] },
    { id: 'business', n: '经营收入', e: '🏪', subs: ['营业收入', '副业收入', '网店收入', '个体经营', '其他经营'] },
    { id: 'invest', n: '投资收益', e: '📈', subs: ['银行利息', '理财收益', '基金分红', '股票收益', '债券收益', '房租收入', '其他投资'] },
    { id: 'parttime', n: '兼职外快', e: '✍️', subs: ['稿费', '劳务报酬', '咨询费', '讲课费', '佣金', '其他兼职'] },
    { id: 'gift', n: '礼金收入', e: '🧧', subs: ['红包', '礼金', '压岁钱', '生日礼金', '其他礼金'] },
    { id: 'reimburse', n: '报销退款', e: '↩️', subs: ['差旅报销', '医疗报销', '退货退款', '退税', '其他报销'] },
    { id: 'transfer', n: '转移收入', e: '🤝', subs: ['赡养抚养费', '养老金', '公积金提取', '政府补贴', '失业保险', '其他转移'] },
    { id: 'asset', n: '资产变现', e: '📤', subs: ['二手出售', '闲置转卖', '车辆出售', '其他变现'] },
    { id: 'other_in', n: '其他收入', e: '✨', subs: ['偶然所得', '中奖', '其他'] }
  ];

  const DEF_ACCOUNTS = ['现金', '微信', '支付宝', '储蓄卡', '信用卡', '其他账户'];
  const DEF_MEMBERS = ['本人', '配偶', '宝宝', '父母', '全家'];
  const DEF_TAGS = ['固定支出', '必要', '冲动消费', '可优化', '一次性', '投资性', '待报销'];

  /* 分类配色（图表稳定用） */
  const PALETTE = ['#E07A5F', '#81B29A', '#F2CC8F', '#6D9DC5', '#B98EA0', '#8FB8A8',
    '#D9A05B', '#7C9CC4', '#C08497', '#A3B18A', '#E2A17A', '#88AFC3',
    '#C49BBA', '#9DBF9E', '#D7B26E', '#A9A3C9'];
  const SERIES = { out: '#E07A5F', in: '#4E9C81' };

  const colorOf = (type, id) => {
    const list = type === 'in' ? IN : OUT;
    const i = list.findIndex((c) => c.id === id);
    return PALETTE[(i < 0 ? 0 : i) % PALETTE.length];
  };
  const nameOf = (type, id) => {
    const list = type === 'in' ? IN : OUT;
    const c = list.find((x) => x.id === id);
    return c ? c.n : (id || '未分类');
  };
  const iconOf = (type, id) => {
    const list = type === 'in' ? IN : OUT;
    const c = list.find((x) => x.id === id);
    return c ? c.e : '📦';
  };

  /* ---------- 日期工具 ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const D = {
    today() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; },
    parse(s) { if (s instanceof Date) return s; const d = new Date(s + (String(s).length === 10 ? 'T00:00:00' : '')); return isNaN(d) ? null : d; },
    fmt(d) { d = d instanceof Date ? d : D.parse(d); return d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : ''; },
    md(s) { const d = D.parse(s); return d ? `${d.getMonth() + 1}/${d.getDate()}` : ''; },
    cn(s) { const d = D.parse(s); return d ? `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日` : ''; },
    addDays(s, n) { const d = D.parse(s); if (!d) return s; d.setDate(d.getDate() + n); return D.fmt(d); },
    addMonths(s, n) { const d = D.parse(s); if (!d) return s; const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return D.fmt(d); },
    diffDays(a, b) { const x = D.parse(a), y = D.parse(b); return x && y ? Math.round((y - x) / 86400000) : 0; },
    monthKey(s) { const d = D.parse(s); return d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}` : ''; },
    yearKey(s) { const d = D.parse(s); return d ? String(d.getFullYear()) : ''; },
    quarterKey(s) { const d = D.parse(s); return d ? `${d.getFullYear()}-Q${Math.floor(d.getMonth() / 3) + 1}` : ''; },
    /* ISO 周：以周一为起点，返回该周周一日期 */
    weekStart(s) { const d = D.parse(s); if (!d) return ''; const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return D.fmt(d); },
    monthStart(s) { const d = D.parse(s); return d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01` : ''; },
    monthEnd(s) { const d = D.parse(s); if (!d) return ''; return D.fmt(new Date(d.getFullYear(), d.getMonth() + 1, 0)); },
    quarterStart(s) { const d = D.parse(s); if (!d) return ''; const m = Math.floor(d.getMonth() / 3) * 3; return `${d.getFullYear()}-${pad(m + 1)}-01`; },
    quarterEnd(s) { const d = D.parse(s); if (!d) return ''; const m = Math.floor(d.getMonth() / 3) * 3 + 2; return D.fmt(new Date(d.getFullYear(), m + 1, 0)); },
    yearStart(s) { const d = D.parse(s); return d ? `${d.getFullYear()}-01-01` : ''; },
    yearEnd(s) { const d = D.parse(s); return d ? `${d.getFullYear()}-12-31` : ''; },
    weekday(s) { const d = D.parse(s); return d ? ['日', '一', '二', '三', '四', '五', '六'][d.getDay()] : ''; }
  };

  const money = (n) => (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const short = (n) => {
    n = Number(n) || 0;
    if (Math.abs(n) >= 100000000) return (n / 100000000).toFixed(1) + '亿';
    if (Math.abs(n) >= 10000) return (n / 10000).toFixed(n >= 100000 ? 0 : 1) + '万';
    return Math.round(n).toLocaleString('zh-CN');
  };

  window.FinCats = { OUT, IN, DEF_ACCOUNTS, DEF_MEMBERS, DEF_TAGS, PALETTE, SERIES, colorOf, nameOf, iconOf, D, money, short, pad };
})();
