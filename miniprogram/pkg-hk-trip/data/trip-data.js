const TABS = [
  { id: 'overview', label: '总览' },
  { id: 'd1', label: 'D1 12.30' },
  { id: 'd2', label: 'D2 12.31' },
  { id: 'd3', label: 'D3 01.01' },
  { id: 'd4', label: 'D4 01.02' },
  { id: 'd5', label: 'D5 01.03' },
  { id: 'tips', label: '工具箱' }
];

const HOTEL_INFO = {
  cnTitle: '龍堡國際（童軍中心）',
  cnAddress: '九龍尖沙咀柯士甸道 8 號',
  enName: 'B P International',
  enAddress: '8 Austin Road, Tsim Sha Tsui, Kowloon',
  mtrTip: '去迪士尼走 柯士甸站 F 口（4分钟）｜过海走 佐敦站 D 口（6分钟）',
  loc: {
    name: '香港龙堡国际 B P International',
    address: '香港九龙尖沙咀柯士甸道8号',
    latitude: 22.30289,
    longitude: 114.16954
  }
};

const T5_PARKING_LOC = {
  name: '西安咸阳国际机场T5停车楼',
  address: '西安咸阳国际机场T5航站楼东侧P5A/P5B停车楼',
  latitude: 34.454812,
  longitude: 108.782326
};

const NYE_SPOTS = [
  {
    id: 'harbour',
    name: '海港城 · 海运观点',
    badge: '最省力推荐',
    arriveTime: '21:00–21:45 凭券入场',
    ticket: '12月中旬抢限量慈善券（HKD 150–300/人）',
    pros: '270° 三面环海不遮挡，商场内有洗手间和热饮，最体面轻松。',
    walkBack: '散场沿全封闭广东道向北直走 900 米 → 戏曲中心右转入柯士甸道，15 分钟直回酒店（勿穿九龙公园）。',
    loc: {
      name: '海港城海运观点',
      address: '香港尖沙咀广东道3-27号海运大厦顶层',
      latitude: 22.2951,
      longitude: 114.1669
    }
  },
  {
    id: 'westk',
    name: '西九文化区 · 艺术公园',
    badge: '免费最松弛',
    arriveTime: '20:00–20:45 到场占位',
    ticket: '免费开放（满员后实施单向限流）',
    pros: '海滨大草坪宽敞不窒息，维港烟花 + 港岛天际线 + ICC 同框，可带野餐垫。',
    walkBack: '别挤圆方天桥！沿地面博物馆道向东北接柯士甸道西 → 过广东道直入柯士甸道，15 分钟回酒店。',
    loc: {
      name: '西九文化区艺术公园',
      address: '香港九龙西九文化区博物馆道',
      latitude: 22.3008,
      longitude: 114.1563
    }
  },
  {
    id: 'avenue',
    name: '文化中心 / 星光大道',
    badge: '免费正 C 位',
    arriveTime: '19:00 前进场（前排需更早）',
    ticket: '免费开放（铁马分区管理）',
    pros: '正对湾仔会展中心倒数大屏与主烟花趸船，现场倒数氛围最震撼。',
    walkBack: '顺人流上全封闭弥敦道一路向北 900 米 → 恒丰中心左转入柯士甸道，20 分钟回酒店（路过 24h 十八座狗仔粉）。',
    loc: {
      name: '香港文化中心露天广场',
      address: '香港尖沙咀梳士巴利道10号',
      latitude: 22.2938,
      longitude: 114.1702
    }
  }
];

const DAY4_EVENING = {
  peakFirst: [
    {
      id: 'd4-4',
      time: '15:40',
      title: '第六代山顶缆车登太平山顶',
      tag: '交通',
      tagType: 'blue',
      desc: '步行至花园道缆车总站（单程 HKD 82），16:00 前避开傍晚排队高峰。上山必坐右侧三人座，看摩天楼倾斜视觉。',
      loc: {
        name: '山顶缆车中环总站',
        address: '香港中环花园道33号',
        latitude: 22.2777,
        longitude: 114.1592
      }
    },
    {
      id: 'd4-5',
      time: '16:45',
      title: '免费卢吉道承包 17:48 日落与夜景',
      tag: '高潮',
      tagType: 'red',
      desc: '出凌霄阁顺路牌走 15 分钟平坦卢吉道即达悬崖观景台（免费无玻璃反光），一次看齐落日、蓝调与万家灯火；天黑后原路返回。',
      loc: {
        name: '卢吉道观景台',
        address: '香港山顶卢吉道',
        latitude: 22.2747,
        longitude: 114.1476
      }
    },
    {
      id: 'd4-6',
      time: '18:25',
      title: '城巴 15 路下山 → 19:30 H2K 飞车回尖沙咀',
      tag: '体验',
      tagType: 'gold',
      desc: '山顶广场地下坐城巴 15 路（HKD 13）回中环码头总站，乘 H2K 敞篷巴士（刷卡 HKD 47.6，抢二层左侧靠窗）穿红隧、庙街与维港，在「半岛酒店站」下车晚餐回房。',
      loc: {
        name: '中环天星码头 H2K 巴士总站',
        address: '香港中环民光街7号码头外',
        latitude: 22.2870,
        longitude: 114.1610
      }
    }
  ],
  busFirst: [
    {
      id: 'd4-4b',
      time: '16:35',
      title: '中环码头排队坐 17:05 首班 H2K 落日飞车',
      tag: '高潮',
      tagType: 'red',
      desc: '在中环 7 号码头总站提前排 17:05 首班车（刷卡 HKD 47.6，抢二层左侧靠窗），正好在红隧与尖沙咀海旁撞上 17:48 橘粉晚霞！环线约 18:15 回到中环码头。',
      loc: {
        name: '中环天星码头 H2K 巴士总站',
        address: '香港中环民光街7号码头外',
        latitude: 22.2870,
        longitude: 114.1610
      }
    },
    {
      id: 'd4-5b',
      time: '18:30',
      title: '乘缆车或城巴 15 路上太平山顶看纯夜景',
      tag: '体验',
      tagType: 'gold',
      desc: '避开 17:00 日落上山洪峰，直接在中环码头乘城巴 15 路（HKD 13）或去花园道坐第六代缆车（HKD 82）登顶。',
      loc: {
        name: '山顶缆车中环总站',
        address: '香港中环花园道33号',
        latitude: 22.2777,
        longitude: 114.1592
      }
    },
    {
      id: 'd4-6b',
      time: '19:15',
      title: '卢吉道万家灯火 + 山顶餐厅晚餐',
      tag: '美食',
      tagType: 'orange',
      desc: '走 15 分钟卢吉道俯瞰灯火全亮的维多利亚港，之后可在百年古迹「太平山餐厅」或「阿甘虾」吃晚餐，饭后乘城巴 15 路下山转港铁回佐敦。',
      loc: {
        name: '卢吉道观景台',
        address: '香港山顶卢吉道',
        latitude: 22.2747,
        longitude: 114.1476
      }
    }
  ]
};

const DAYS = [
  {
    id: 'd1',
    dateStr: '2026-12-30',
    dayLabel: 'Day 1',
    date: '12.30 周三',
    title: '延平门出发 · 抵港佐敦宵夜',
    shortDesc: '自驾 T5 停车 → 国泰 CX947 → 龙堡国际 → 麦文记、佳佳甜品、庙街',
    photo: '/pkg-hk-trip/images/harbour.jpg',
    photoCaption: '维多利亚港夕阳与天星小轮',
    items: [
      {
        id: 'd1-1',
        time: '12:15',
        title: '延平门自驾出发去西安机场 T5',
        tag: '自驾',
        tagType: 'blue',
        desc: '走西三环 → 绕城高速 → 机场高速 S1，约 40 分钟直达 T5 东侧停车楼（P5A/P5B）。停好后顺手在下方记下车位号，走室内连廊进值机大厅。',
        loc: T5_PARKING_LOC
      },
      {
        id: 'd1-2',
        time: '13:15',
        title: 'T5 航站楼 G 岛办国泰值机',
        tag: '航班',
        tagType: 'gold',
        desc: '国泰 CX947（14:55 截载，15:55 起飞，19:15 抵香港 T1）。核查港澳通行证有效签注，充电宝随身带，保留入境小白条。'
      },
      {
        id: 'd1-3',
        time: '20:10',
        title: '香港机场 → 龙堡国际入住',
        tag: '交通',
        tagType: 'blue',
        desc: '【省心 35 分】窗口买机场快线九龙站二人行套票（HKD 150）+ 打的士 5 分钟抵店（约 HKD 40 现金）；【省钱 65 分】城巴 A21（HKD 34.6/人）至「恒丰中心」走 6 分钟。',
        loc: HOTEL_INFO.loc
      },
      {
        id: 'd1-4',
        time: '21:30',
        title: '麦文记云吞面 + 佳佳甜品 + 庙街夜市',
        tag: '美食',
        tagType: 'orange',
        desc: '酒店步行 6 分钟吃麦文记全虾云吞面（只收现金）→ 拐角佳佳甜品（浓姜番薯/芝麻糊）→ 庙街牌坊夜景散步，早点养精蓄锐。',
        loc: {
          name: '麦文记面家（白加士街）',
          address: '香港佐敦白加士街51号地下',
          latitude: 22.3046,
          longitude: 114.1704
        }
      }
    ]
  },
  {
    id: 'd2',
    dateStr: '2026-12-31',
    dayLabel: 'Day 2',
    date: '12.31 周四',
    title: '坚尼地城 · 铜锣湾 · 维港跨年烟花',
    shortDesc: '西环蓝海 → 叮叮车逛铜锣湾 → 17:00 前回酒店 → 维港零点跨年烟花',
    photo: '/pkg-hk-trip/images/fireworks.jpg',
    photoCaption: '维多利亚港跨年烟花夜景',
    items: [
      {
        id: 'd2-1',
        time: '09:15',
        title: '坚尼地城 · 新兴食家手工早茶',
        tag: '美食',
        tagType: 'orange',
        desc: '佐敦站 D 口乘港铁至坚尼地城 B 口，吃现蒸流沙包、炸鲜奶（仅开至 16:00）。注意澳洲牛奶公司周四公休，改到明天吃。',
        loc: {
          name: '新兴食家',
          address: '香港西环坚尼地城士美菲路8号地下',
          latitude: 22.2820,
          longitude: 114.1282
        }
      },
      {
        id: 'd2-2',
        time: '10:55',
        title: '坚尼地城顺光看海拍照',
        tag: '打卡',
        tagType: 'green',
        desc: '科士街石墙树 → 篮球场铁丝网拍克莱因蓝大海（上午顺光最通透）→ % Arabica 喝咖啡 → 卑路乍湾海滨长廊吹海风。',
        loc: {
          name: '坚尼地城篮球场海景（科士街游乐场）',
          address: '香港西环坚尼地城科士街游乐场',
          latitude: 22.2816,
          longitude: 114.1277
        }
      },
      {
        id: 'd2-3',
        time: '12:35',
        title: '复古叮叮车慢游去铜锣湾',
        tag: '体验',
        tagType: 'gold',
        desc: '坚尼地城总站后门上车（统一 HKD 3.3），始发站稳抢二层车头第一排，一路晃 45 分钟穿过上环中环直达铜锣湾。'
      },
      {
        id: 'd2-4',
        time: '13:25',
        title: '铜锣湾逛吃：蛋挞 · 粉面 · 糖水',
        tag: '逛吃',
        tagType: 'orange',
        desc: '启超道买 Bakehouse 酸种蛋挞（HKD 12.5）→ 午饭荣记粉面或华姐清汤腩 → 逛希慎诚品、SOGO、白沙道 → 聪嫂龙眼椰果冰。',
        loc: {
          name: 'Bakehouse 铜锣湾店',
          address: '香港铜锣湾启超道16号',
          latitude: 22.2797,
          longitude: 114.1846
        }
      },
      {
        id: 'd2-5',
        time: '16:45',
        title: '赶在封路前坐港铁回龙堡国际',
        tag: '重点',
        tagType: 'red',
        desc: '除夕 17:30 起尖沙咀分阶段封路，务必 17:00 前回九龙侧。回房躺歇充电、换防风外套与围巾，酒店旁吃晚饭。',
        loc: HOTEL_INFO.loc
      },
      {
        id: 'd2-6',
        time: '20:00',
        title: '维港跨年倒数烟花盛典（至 00:15）',
        tag: '高潮',
        tagType: 'red',
        desc: '23:00 起每 15 分钟许愿流星，00:00 零点 12 分钟跨年主烟花！散场免挤地铁，按下方选定机位的步行路线 15–20 分钟直接走回酒店。'
      }
    ]
  },
  {
    id: 'd3',
    dateStr: '2027-01-01',
    dayLabel: 'Day 3',
    date: '01.01 周五',
    title: '睡饱畅玩香港迪士尼',
    shortDesc: '09:00 吃澳牛 → 柯士甸站 35 分钟直达 → 魔雪奇缘与夜间烟花秀',
    photo: '/pkg-hk-trip/images/disneyland.jpg',
    photoCaption: '香港迪士尼奇妙梦想城堡实景',
    items: [
      {
        id: 'd3-1',
        time: '09:00',
        title: '自然醒 + 澳洲牛奶公司早餐',
        tag: '美食',
        tagType: 'orange',
        desc: '熬夜跨年后睡饱再出门。步行 6 分钟吃炒蛋多士 + 蛋白炖鲜奶（周五元旦照常营业，只收现金，翻台极快）。',
        loc: {
          name: '澳洲牛奶公司',
          address: '香港佐敦白加士街47-49号地下',
          latitude: 22.3045,
          longitude: 114.1704
        }
      },
      {
        id: 'd3-2',
        time: '09:55',
        title: '柯士甸站 F 口 35 分钟直达迪士尼',
        tag: '交通',
        tagType: 'blue',
        desc: '酒店右转走 4 分钟进柯士甸站 F 口 → 南昌 → 欣澳 → 迪士尼线（HKD 25.5），10:35 丝滑入园避开首波安检排队。',
        loc: {
          name: '港铁柯士甸站 F 出口',
          address: '香港九龙柯士甸道西戏曲中心旁',
          latitude: 22.3045,
          longitude: 114.1666
        }
      },
      {
        id: 'd3-3',
        time: '11:00',
        title: '左进逆时针：灰熊山矿车 + 迷离大宅',
        tag: '必玩',
        tagType: 'green',
        desc: '趁早间大部队涌向幻想世界，先刷西区双王牌：灰熊山极速矿车（倒退惊喜）与港迪独占 TOP1 迷离大宅！',
        loc: {
          name: '香港迪士尼乐园',
          address: '香港大屿山竹篙湾香港迪士尼乐园',
          latitude: 22.3130,
          longitude: 114.0413
        }
      },
      {
        id: 'd3-4',
        time: '12:30',
        title: '魔雪奇缘世界 + 童话园林城堡机位',
        tag: '必玩',
        tagType: 'green',
        desc: '穿反斗奇兵进阿伦黛尔玩魔雪奇幻之旅（排超 60 分钟可 App 单买该项 DPA）；午后去童话园林小桥拍无遮挡城堡全景，看花车巡游。'
      },
      {
        id: 'd3-5',
        time: '17:45',
        title: '阿伦黛尔飘雪 + 星梦光影烟花秀',
        tag: '高潮',
        tagType: 'red',
        desc: '黄昏重返雪山看人工飘雪 → 18:15 圣诞树亮灯 → 19:00 前买完纪念品 → 20:30/21:00 站美国小镇大街中段看全街投影 + 无人机烟花秀，散场最快！'
      }
    ],
    tipBox: '小贴士：提前网购「1 张三合一 + 1 张二合一」餐券两人分吃刚好；带空水杯园内可免费接直饮水；安检禁带可伸缩自拍杆。'
  },
  {
    id: 'd4',
    dateStr: '2027-01-02',
    dayLabel: 'Day 4',
    date: '01.02 周六',
    title: '天星小轮 · 太平山顶 · 落日飞车',
    shortDesc: '天星小轮上层 → 中环古迹 → 山顶卢吉道日落夜景 → H2K 飞车回尖沙咀',
    photo: '/pkg-hk-trip/images/peak.jpg',
    photoCaption: '太平山顶俯瞰维多利亚港万家灯火',
    items: [
      {
        id: 'd4-1',
        time: '10:00',
        title: '佐敦点点心早茶 + 九龙公园散步',
        tag: '美食',
        tagType: 'orange',
        desc: '睡到自然醒吃虾饺皇、脆皮鲜虾肠，饭后穿过九龙公园林荫道走 12 分钟去海港城海滨台阶与钟楼。',
        loc: {
          name: '点点心点心专门店（佐敦）',
          address: '香港佐敦文汇街28号地下',
          latitude: 22.3065,
          longitude: 114.1674
        }
      },
      {
        id: 'd4-2',
        time: '12:35',
        title: '天星小轮上层横渡维多利亚港',
        tag: '体验',
        tagType: 'gold',
        desc: '尖沙咀天星码头走「上层（Upper Deck）」通道（周末 HKD 6.5），吹海风 9 分钟直抵中环 7 号码头。',
        loc: {
          name: '尖沙咀天星码头',
          address: '香港尖沙咀天星码头',
          latitude: 22.2936,
          longitude: 114.1687
        }
      },
      {
        id: 'd4-3',
        time: '13:10',
        title: '中环复古街区轻松漫步',
        tag: '打卡',
        tagType: 'green',
        desc: '中环街市 → 半山扶梯（顺路泰昌蛋挞 / 兰芳园奶茶）→ 大馆百年红砖古迹与圣诞树 → 艺穗会红白转角拍照。',
        loc: {
          name: '大馆 Tai Kwun',
          address: '香港中环荷李活道10号',
          latitude: 22.2814,
          longitude: 114.1541
        }
      }
    ]
  },
  {
    id: 'd5',
    dateStr: '2027-01-03',
    dayLabel: 'Day 5',
    date: '01.03 周日',
    title: '市区预办登机 · 平安自驾回家',
    shortDesc: '九龙站托运行李 → 机场吃何洪记 → CX946 飞西安 → 16:15 到延平门',
    photo: '/pkg-hk-trip/images/food.jpg',
    photoCaption: '香港地道酥皮蛋挞与丝袜奶茶',
    items: [
      {
        id: 'd5-1',
        time: '07:50',
        title: '退房打车 5 分钟赴九龙站',
        tag: '交通',
        tagType: 'blue',
        desc: '龙堡国际门口打红色的士直达机场快线九龙站（约 HKD 40，付现金）。',
        loc: {
          name: '港铁机场快线九龙站',
          address: '香港九龙雅翔道九龙站（国泰市区预办登机）',
          latitude: 22.3049,
          longitude: 114.1615
        }
      },
      {
        id: 'd5-2',
        time: '08:05',
        title: '国泰航空九龙站市区预办登机',
        tag: '省心',
        tagType: 'gold',
        desc: '窗口买机场快线二人行套票（HKD 150），刷票进国泰柜台免费托运大箱并领登机牌，空手轻松去机场！'
      },
      {
        id: 'd5-3',
        time: '08:25',
        title: '22 分钟抵香港 T1 · 禁区吃何洪记',
        tag: '美食',
        tagType: 'orange',
        desc: '直接过安检，在 T1 禁区吃米其林一星何洪记（干炒牛河、及第粥），顺逛免税店和机场迪士尼商店补遗。'
      },
      {
        id: 'd5-4',
        time: '11:05',
        title: 'CX946 返西安 → 取车回延平门',
        tag: '返程',
        tagType: 'green',
        desc: '14:35 落地西安 T5，取行李经 GTC 连廊回 P5 停车楼缴费出库（约 RMB 296 元），自驾 45 分钟约 16:15 回到延平门家中。',
        loc: T5_PARKING_LOC
      }
    ]
  }
];

const PARKING_OPTIONS = [
  {
    name: 'T5 官方室内停车楼（P5A / P5B）',
    badge: '约 RMB 296 元',
    desc: '24 小时封顶 70 元（停 4 天 + 2.5 小时）。冬季室内不结霜，经 GTC 室内连廊推车直达值机厅，返程最快。'
  },
  {
    name: '机场周边第三方合规停车场',
    badge: '约 RMB 75–125 元',
    desc: '淘车位 / 小强停车提前订（15–25 元/天），含 24h 摆渡车接送 T5，去程需提早到 11:50 出发。'
  }
];

const FOOD_GROUPS = [
  {
    area: '酒店步行 8 分钟（佐敦）',
    spots: [
      {
        name: '澳洲牛奶公司',
        note: '炒蛋多士 · 炖奶',
        badges: ['周四休', '仅现金'],
        loc: { name: '澳洲牛奶公司', address: '佐敦白加士街47-49号', latitude: 22.3045, longitude: 114.1704 }
      },
      {
        name: '麦文记面家',
        note: '首创全虾云吞面 · 猪手捞面',
        badges: ['仅现金', '至00:30'],
        loc: { name: '麦文记面家', address: '佐敦白加士街51号', latitude: 22.3046, longitude: 114.1704 }
      },
      {
        name: '佳佳甜品',
        note: '浓姜番薯糖水 · 芝麻糊拼核桃露',
        badges: ['米其林', '至01:00'],
        loc: { name: '佳佳甜品', address: '佐敦宁波街29号', latitude: 22.3054, longitude: 114.1700 }
      },
      {
        name: '十八座狗仔粉',
        note: '招牌狗仔粉 · 火鸭翅',
        badges: ['24小时', '仅现金'],
        loc: { name: '十八座狗仔粉', address: '佐敦宁波街27A号', latitude: 22.3054, longitude: 114.1701 }
      },
      {
        name: '点点心专门店',
        note: '脆皮鲜虾肠 · 真系菠萝包',
        badges: ['早茶推荐'],
        loc: { name: '点点心（佐敦）', address: '佐敦文汇街28号', latitude: 22.3065, longitude: 114.1674 }
      }
    ]
  },
  {
    area: '港岛顺路必吃',
    spots: [
      {
        name: '新兴食家（坚尼地城）',
        note: '爆浆皇牌流沙包 · 脆皮炸鲜奶',
        badges: ['16:00关门'],
        loc: { name: '新兴食家', address: '坚尼地城士美菲路8号', latitude: 22.2820, longitude: 114.1282 }
      },
      {
        name: '% Arabica（坚尼地城）',
        note: '海景落地窗咖啡打卡',
        badges: ['顺光绝美'],
        loc: { name: '% Arabica 坚尼地城', address: '坚尼地城爹核士街1号', latitude: 22.2830, longitude: 114.1275 }
      },
      {
        name: 'Bakehouse（铜锣湾）',
        note: '全港人气酸种蛋挞 HKD 12.5',
        badges: ['必买外带'],
        loc: { name: 'Bakehouse 铜锣湾', address: '铜锣湾启超道16号', latitude: 22.2797, longitude: 114.1846 }
      },
      {
        name: '聪嫂私房甜品（铜锣湾）',
        note: '龙眼椰果冰 · 榴莲水晶珠',
        badges: ['港岛甜品'],
        loc: { name: '聪嫂私房甜品', address: '铜锣湾耀华街3号', latitude: 22.2785, longitude: 114.1825 }
      },
      {
        name: '桥底辣蟹（铜锣湾）',
        note: '正宗避风塘炒蟹（预算足可选）',
        badges: ['海鲜大餐'],
        loc: { name: '桥底辣蟹', address: '湾仔骆克道391号', latitude: 22.2799, longitude: 114.1806 }
      }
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
  { id: 'cash', text: '银行换 HKD 1,500–2,000 百元现钞（别拿千元大钞）', done: false },
  { id: 'disney', text: '买好 1.1 迪士尼门票并绑定官方 App 预约入园', done: false },
  { id: 'nye', text: '12 月中旬蹲海港城「海运观点」跨年入场券', done: false },
  { id: 'gear', text: '2 个英标转换插头 + 充电宝 + 防风外套与围巾', done: false }
];

module.exports = {
  TABS,
  HOTEL_INFO,
  T5_PARKING_LOC,
  NYE_SPOTS,
  DAY4_EVENING,
  DAYS,
  PARKING_OPTIONS,
  FOOD_GROUPS,
  BUDGET_ITEMS,
  DEFAULT_CHECKLIST
};
