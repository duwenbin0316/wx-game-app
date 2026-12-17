const CHECKLIST_STORAGE_KEY = 'hk_trip_checklist_v1';

const TABS = [
  { id: 'overview', label: '总览' },
  { id: 'd1', label: 'D1 12.30' },
  { id: 'd2', label: 'D2 12.31' },
  { id: 'd3', label: 'D3 01.01' },
  { id: 'd4', label: 'D4 01.02' },
  { id: 'd5', label: 'D5 01.03' },
  { id: 'tips', label: '实用' }
];

const DAYS = [
  {
    id: 'd1',
    dayLabel: 'Day 1',
    date: '12.30 周三',
    title: '出发抵港 · 佐敦宵夜',
    shortDesc: '延平门自驾 T5 → 国泰 CX947 抵港 → 麦文记、佳佳甜品、庙街',
    photo: '/pkg-hk-trip/images/harbour.jpg',
    photoCaption: '维多利亚港夕阳与天星小轮实拍',
    items: [
      {
        time: '12:15',
        title: '延平门自驾出发去西安机场 T5',
        tag: '自驾',
        tagType: 'blue',
        desc: '走西三环 → 绕城高速 → 机场高速 S1，约 40 分钟直达 T5 东侧停车楼（P5A/P5B）。停好后拍张车位柱号，走 GTC 室内连廊进值机大厅。'
      },
      {
        time: '13:15',
        title: '西安机场 T5 航站楼 G 岛值机',
        tag: '航班',
        tagType: 'gold',
        desc: '国泰航空 CX947（14:55 截载，15:55 起飞，19:15 落地香港 T1）。带好港澳通行证及有效签注，充电宝随身勿托运。'
      },
      {
        time: '20:10',
        title: '香港机场 → 龙堡国际（二选一）',
        tag: '交通',
        tagType: 'blue',
        desc: '【省心 35 分钟】窗口买机场快线九龙站二人行套票（HKD 150）+ 下车打的士 5 分钟到酒店（约 HKD 40 现金）；【省钱 65 分钟】城巴 A21（HKD 34.6/人）至「恒丰中心」步行 6 分钟。'
      },
      {
        time: '21:30',
        title: '佐敦老牌宵夜 + 庙街夜市',
        tag: '美食',
        tagType: 'orange',
        desc: '放好行李步行 6 分钟吃麦文记全虾云吞面（只收现金）→ 拐角佳佳甜品（浓姜番薯/芝麻糊）→ 逛庙街牌坊夜市，早点休息。'
      }
    ]
  },
  {
    id: 'd2',
    dayLabel: 'Day 2',
    date: '12.31 周四',
    title: '坚尼地城 · 铜锣湾 · 维港跨年烟花',
    shortDesc: '西环看海 → 叮叮车逛铜锣湾 → 17:00 前回酒店 → 维港零点烟花',
    photo: '/pkg-hk-trip/images/fireworks.jpg',
    photoCaption: '维多利亚港跨年烟花夜景实拍',
    items: [
      {
        time: '09:15',
        title: '过海去坚尼地城 · 新兴食家早茶',
        tag: '美食',
        tagType: 'orange',
        desc: '酒店步行 6 分钟到佐敦站 D 口乘港铁至坚尼地城 B 口，先吃新兴食家手工早茶（流沙包、炸鲜奶，仅营业至 16:00）。'
      },
      {
        time: '10:55',
        title: '坚尼地城顺光看海漫步',
        tag: '打卡',
        tagType: 'green',
        desc: '科士街石墙树 → 篮球场铁丝网拍克莱因蓝海（上午顺光最通透）→ % Arabica 喝咖啡 → 卑路乍湾海滨长廊吹风。'
      },
      {
        time: '12:35',
        title: '复古叮叮车慢游至铜锣湾',
        tag: '体验',
        tagType: 'gold',
        desc: '在坚尼地城始发总站上车（统一 HKD 3.3），稳抢二层车头第一排，一路穿过上环中环晃 45 分钟到铜锣湾。'
      },
      {
        time: '13:25',
        title: '铜锣湾潮流逛吃',
        tag: '逛吃',
        tagType: 'orange',
        desc: '买 Bakehouse 酸种蛋挞（HKD 12.5）→ 午饭荣记粉面或华姐清汤腩 → 逛希慎诚品、SOGO、白沙道 → 聪嫂龙眼椰果冰。'
      },
      {
        time: '16:45',
        title: '赶在封路前坐港铁回龙堡国际',
        tag: '重点',
        tagType: 'red',
        desc: '除夕 17:30 起尖沙咀分阶段封路，务必 17:00 前回到九龙侧。回房休整充电、换上防风外套与围巾，在酒店旁吃晚饭。'
      },
      {
        time: '20:00',
        title: '维港跨年倒数烟花盛典（至 00:15）',
        tag: '高潮',
        tagType: 'red',
        desc: '23:00 起每 15 分钟发射许愿流星，00:00 零点 12 分钟主烟花。散场免挤地铁，沿外围大马路步行 15–20 分钟直回酒店（注意九龙公园 24:00 锁门勿穿行）。'
      }
    ],
    extraTitle: '九龙侧跨年烟花 3 大观赏位对比',
    extraList: [
      {
        name: '① 海港城「海运观点」',
        badge: '最省力',
        detail: '12 月中旬抢限量慈善券（HKD 150–300/人），21:00 入场不挤、有洗手间。散场沿广东道向北直走 15 分钟回酒店。'
      },
      {
        name: '② 西九文化区草坪',
        badge: '免费松弛',
        detail: '免费开放、草坪宽敞视野开阔，建议 20:00 前到。散场沿博物馆道 → 柯士甸道西步行 15 分钟回酒店。'
      },
      {
        name: '③ 文化中心 / 星光大道',
        badge: '免费正C位',
        detail: '正对会展中心倒数巨幕最震撼，需 19:00 前占位。散场沿弥敦道向北转柯士甸道步行 20 分钟回酒店。'
      }
    ]
  },
  {
    id: 'd3',
    dayLabel: 'Day 3',
    date: '01.01 周五',
    title: '睡饱畅玩香港迪士尼',
    shortDesc: '09:00 吃澳牛 → 柯士甸站 35 分钟直达 → 魔雪奇缘与夜间烟花秀',
    photo: '/pkg-hk-trip/images/disneyland.jpg',
    photoCaption: '香港迪士尼奇妙梦想城堡实景',
    items: [
      {
        time: '09:00',
        title: '自然醒 + 澳洲牛奶公司早餐',
        tag: '美食',
        tagType: 'orange',
        desc: '跨年熬夜后不赶早。下楼走 6 分钟吃澳牛炒蛋多士 + 炖奶（只收现金，翻台极快；周四公休，周五元旦正常开）。'
      },
      {
        time: '09:55',
        title: '柯士甸站 F 口 35 分钟直达迪士尼',
        tag: '交通',
        tagType: 'blue',
        desc: '出酒店右转走 4 分钟进柯士甸站 F 口 → 南昌 → 欣澳 → 米奇专列迪士尼线（HKD 25.5），10:35 丝滑入园避开首波安检长龙。'
      },
      {
        time: '11:00',
        title: '左进逆时针：先刷西区双王牌',
        tag: '必玩',
        tagType: 'green',
        desc: '先冲灰熊山极速矿车（双向倒退矿车）+ 迷离大宅（港迪全球独占必玩），早间西区排队最短。'
      },
      {
        time: '12:30',
        title: '魔雪奇缘世界 + 幻想世界巡游',
        tag: '必玩',
        tagType: 'green',
        desc: '穿反斗奇兵进阿伦黛尔玩魔雪奇幻之旅（排超 60 分钟可在 App 单买该项 DPA）；午后去童话园林小桥拍无遮挡城堡合照，看日间花车巡游。'
      },
      {
        time: '17:45',
        title: '阿伦黛尔亮灯飘雪 + 星梦光影烟花秀',
        tag: '高潮',
        tagType: 'red',
        desc: '黄昏回雪山看人工飘雪 → 18:15 圣诞树亮灯 → 19:00 前买完纪念品 → 20:30/21:00 看城堡烟花秀（站美国小镇大街中段，视野全且散场最快）。'
      }
    ],
    tipBox: '小贴士：提前网购「1 张三合一 + 1 张二合一」餐券两人分吃最划算；带空水杯园内可免费接直饮水；安检禁带可伸缩自拍杆。'
  },
  {
    id: 'd4',
    dayLabel: 'Day 4',
    date: '01.02 周六',
    title: '天星小轮 · 太平山顶 · 落日飞车',
    shortDesc: '天星小轮上层 → 中环古迹 → 山顶卢吉道日落夜景 → H2K 飞车回尖沙咀',
    photo: '/pkg-hk-trip/images/peak.jpg',
    photoCaption: '太平山顶俯瞰维多利亚港万家灯火实拍',
    items: [
      {
        time: '10:00',
        title: '佐敦早茶 + 九龙公园海滨散步',
        tag: '美食',
        tagType: 'orange',
        desc: '酒店旁吃点点心早茶，饭后穿过九龙公园林荫道步行 12 分钟到海港城海滨台阶与钟楼。'
      },
      {
        time: '12:35',
        title: '天星小轮上层横渡维港',
        tag: '体验',
        tagType: 'gold',
        desc: '尖沙咀码头认准上层（Upper Deck，周末 HKD 6.5），吹着海风 9 分钟直抵中环 7 号码头。'
      },
      {
        time: '13:10',
        title: '中环复古街区轻松漫步',
        tag: '打卡',
        tagType: 'green',
        desc: '中环街市 → 半山扶梯（顺路泰昌蛋挞 / 兰芳园奶茶）→ 大馆百年红砖古迹与圣诞树 → 艺穗会红白转角拍照。'
      },
      {
        time: '15:40',
        title: '第六代山顶缆车登太平山顶',
        tag: '交通',
        tagType: 'blue',
        desc: '步行至花园道缆车总站（单程 HKD 82），16:00 前上山避开长队。上山必坐右侧座位，俯瞰倾斜摩天楼奇观。'
      },
      {
        time: '16:45',
        title: '免费卢吉道承包 17:48 日落与万家灯火',
        tag: '高潮',
        tagType: 'red',
        desc: '出凌霄阁走 15 分钟平坦卢吉道即达开阔悬崖观景台（免费无玻璃反光），一次看完落日、蓝调与璀璨夜景，天黑后原路返回。'
      },
      {
        time: '18:25',
        title: '城巴 15 路下山 → 19:30 H2K 落日飞车回尖沙咀',
        tag: '体验',
        tagType: 'gold',
        desc: '山顶广场地下坐城巴 15 路（HKD 13）回中环码头总站，换乘城巴 H2K 敞篷巴士（直接刷卡 HKD 47.6，抢二层左侧靠窗），穿红隧、庙街与维港海旁，在「半岛酒店站」下车吃晚餐回酒店。'
      }
    ],
    tipBox: '备选翻转顺序：如果更想在敞篷巴士上看黄昏晚霞，可改为 17:05 先坐首班 H2K 追晚霞，18:30 再上太平山顶看纯夜景并吃晚餐。'
  },
  {
    id: 'd5',
    dayLabel: 'Day 5',
    date: '01.03 周日',
    title: '市区预办登机 · 平安返程西安',
    shortDesc: '九龙站托运行李 → 机场吃何洪记 → CX946 飞西安 → 16:15 到延平门',
    photo: '/pkg-hk-trip/images/food.jpg',
    photoCaption: '香港地道酥皮蛋挞与丝袜奶茶实拍',
    items: [
      {
        time: '07:50',
        title: '退房打车 5 分钟赴九龙站',
        tag: '交通',
        tagType: 'blue',
        desc: '龙堡国际门口打红色的士直达机场快线九龙站（约 HKD 40，付现金）。'
      },
      {
        time: '08:05',
        title: '国泰航空九龙站市区预办登机',
        tag: '省心',
        tagType: 'gold',
        desc: '先买机场快线二人行套票（HKD 150），刷票进国泰柜台免费把大箱托运上飞机并领登机牌，彻底空手去机场！'
      },
      {
        time: '08:25',
        title: '22 分钟直达香港 T1 · 何洪记早茶',
        tag: '美食',
        tagType: 'orange',
        desc: '持登机牌直接过安检，在 T1 禁区吃米其林一星何洪记（干炒牛河、及第粥），顺逛免税店和机场迪士尼商店补伴手礼。'
      },
      {
        time: '11:05',
        title: '国泰 CX946 返西安 → 取车回延平门',
        tag: '返程',
        tagType: 'green',
        desc: '14:35 落地西安 T5，取行李经 GTC 室内连廊回 P5 停车楼缴费出库（约 RMB 296 元），自驾 45 分钟约 16:15 回到延平门家中。'
      }
    ]
  }
];

const PARKING_OPTIONS = [
  {
    name: 'T5 官方室内停车楼（P5A / P5B）',
    badge: '冬季首选',
    cost: '约 RMB 296 元',
    desc: '24 小时封顶 70 元（停 4 天 + 2.5 小时）。室内不结霜，经 GTC 室内连廊推车直达值机厅，返程取车最快。'
  },
  {
    name: '机场周边第三方合规停车场',
    badge: '省钱备选',
    cost: '约 RMB 75–125 元',
    desc: '淘车位 / 小强停车提前订（约 15–25 元/天），含 24h 摆渡车接送 T5，去程需提前到 11:50 出发。'
  }
];

const FOOD_GROUPS = [
  {
    area: '酒店步行 8 分钟（佐敦）',
    spots: [
      '澳洲牛奶公司（炒蛋多士/炖奶 · 周四休 · 现金）',
      '麦文记面家（全虾云吞面/猪手面 · 现金）',
      '佳佳甜品（浓姜番薯/芝麻糊 · 营业至 01:00）',
      '十八座狗仔粉（24 小时营业 · 跨年宵夜 · 现金）',
      '点点心（精致早茶 · 文汇街步行 7 分钟）'
    ]
  },
  {
    area: '港岛顺路必吃',
    spots: [
      '坚尼地城 · 新兴食家（爆浆流沙包 · 16:00 关门）',
      '铜锣湾 · Bakehouse（酸种蛋挞 HKD 12.5）',
      '铜锣湾 · 聪嫂私房甜品（龙眼椰果冰）',
      '铜锣湾 / 天后 · 荣记粉面 / 华姐清汤腩',
      '铜锣湾 · 桥底辣蟹（避风塘炒蟹 · 预算足可选）'
    ]
  }
];

const BUDGET_ITEMS = [
  { name: '延平门自驾停车 + 过路费', amount: '约 RMB 300–340 元' },
  { name: '香港市内全交通（快线/港铁/小轮/叮叮车）', amount: '约 HKD 660（RMB 615）' },
  { name: '1.1 迪士尼（2 门票 + 餐券 + 小食）', amount: '约 HKD 2,650–2,850' },
  { name: '山顶缆车 + H2K 飞车 + 可选跨年券', amount: '约 HKD 300–800' },
  { name: '5 天吃喝（不含购物）', amount: '约 HKD 2,500–3,400' }
];

const DEFAULT_CHECKLIST = [
  { id: 'pass', text: '港澳通行证 + 有效香港签注（确认未过期）', done: false },
  { id: 'octopus', text: '手机开通八达通 + 买好香港境外流量包', done: false },
  { id: 'cash', text: '银行换 HKD 1,500–2,000 百元现金（别拿千元大钞）', done: false },
  { id: 'disney', text: '买好 1.1 迪士尼门票并绑定官方 App 预约入园', done: false },
  { id: 'nye', text: '12 月中旬蹲海港城「海运观点」跨年入场券', done: false },
  { id: 'gear', text: '2 个英标转换插头 + 充电宝 + 防风外套与围巾', done: false }
];

Page({
  data: {
    tabs: TABS,
    activeTab: 'overview',
    days: DAYS,
    currentDay: DAYS[0],
    currentDayIndex: 0,
    parkingOptions: PARKING_OPTIONS,
    foodGroups: FOOD_GROUPS,
    budgetItems: BUDGET_ITEMS,
    checklist: DEFAULT_CHECKLIST,
    doneCount: 0
  },

  onLoad(options) {
    const saved = wx.getStorageSync(CHECKLIST_STORAGE_KEY);
    const checklist = DEFAULT_CHECKLIST.map(item => ({
      ...item,
      done: saved && typeof saved[item.id] === 'boolean' ? saved[item.id] : false
    }));
    const doneCount = checklist.filter(item => item.done).length;
    const initTab = options && options.tab && TABS.some(t => t.id === options.tab)
      ? options.tab
      : 'overview';
    this.setData({ checklist, doneCount });
    if (initTab !== 'overview') {
      this._switchTab(initTab);
    }
  },

  onSelectTab(e) {
    const id = e.currentTarget.dataset.id;
    this._switchTab(id);
  },

  onOpenDay(e) {
    const id = e.currentTarget.dataset.id;
    this._switchTab(id);
  },

  onPrevDay() {
    const idx = this.data.currentDayIndex;
    if (idx > 0) {
      this._switchTab(DAYS[idx - 1].id);
    }
  },

  onNextDay() {
    const idx = this.data.currentDayIndex;
    if (idx < DAYS.length - 1) {
      this._switchTab(DAYS[idx + 1].id);
    } else {
      this._switchTab('tips');
    }
  },

  _switchTab(id) {
    const dayIdx = DAYS.findIndex(d => d.id === id);
    const patch = { activeTab: id };
    if (dayIdx >= 0) {
      patch.currentDay = DAYS[dayIdx];
      patch.currentDayIndex = dayIdx;
    }
    this.setData(patch);
    wx.pageScrollTo({ scrollTop: 0, duration: 180 });
  },

  onToggleCheck(e) {
    const id = e.currentTarget.dataset.id;
    const checklist = this.data.checklist.map(item => (
      item.id === id ? { ...item, done: !item.done } : item
    ));
    const doneCount = checklist.filter(item => item.done).length;
    const map = {};
    checklist.forEach(item => {
      map[item.id] = item.done;
    });
    wx.setStorageSync(CHECKLIST_STORAGE_KEY, map);
    this.setData({ checklist, doneCount });
  },

  onShareAppMessage() {
    return {
      title: '香港跨年 5 天 4 晚双人行攻略（12.30–1.3）',
      path: '/pkg-hk-trip/pages/index/index',
      imageUrl: '/pkg-hk-trip/images/harbour.jpg'
    };
  },

  onShareTimeline() {
    return {
      title: '香港跨年 5 天 4 晚双人行攻略（12.30–1.3）',
      imageUrl: '/pkg-hk-trip/images/harbour.jpg'
    };
  }
});
