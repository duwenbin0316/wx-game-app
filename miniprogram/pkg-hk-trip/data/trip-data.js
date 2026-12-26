// 地图与 wx.openLocation 共用 GCJ-02 坐标。
const TABS = [
  { id: 'overview', top: '总览', sub: '5天' },
  { id: 'd1', top: 'D1', sub: '12.30' },
  { id: 'd2', top: 'D2', sub: '12.31' },
  { id: 'd3', top: 'D3', sub: '01.01' },
  { id: 'd4', top: 'D4', sub: '01.02' },
  { id: 'd5', top: 'D5', sub: '01.03' },
  { id: 'tips', top: '锦囊', sub: '工具' }
];

const HOTEL_INFO = {
  cnTitle: '龍堡國際（香港童軍中心）',
  cnAddress: '九龍尖沙咀柯士甸道 8 號',
  enName: 'B P International',
  enAddress: '8 Austin Road, Tsim Sha Tsui, Kowloon',
  phone: '+85223761111',
  phoneDisplay: '+852 2376 1111',
  loc: {
    name: '香港龙堡国际 B P International',
    address: '香港九龙尖沙咀柯士甸道8号（香港童军中心）',
    latitude: 22.300174,
    longitude: 114.174466
  },
  compass: [
    {
      dir: '出门左转 6 分钟',
      target: '佐敦站 D 口 & 美食街',
      detail: '去港岛（坚尼地城/铜锣湾/中环）坐地铁；吃澳牛、麦文记、佳佳甜品、逛庙街全部往左走',
      loc: {
        name: '港铁佐敦站 D 出口',
        address: '香港九龙弥敦道近柯士甸道',
        latitude: 22.30213,
        longitude: 114.17669
      }
    },
    {
      dir: '出门右转 4 分钟',
      target: '柯士甸站 F 口',
      detail: '过广东道见戏曲中心即达；Day 3 去香港迪士尼唯一最快起点（5站35分钟），去西九也往右走',
      loc: {
        name: '港铁柯士甸站 F 出口',
        address: '香港九龙柯士甸道西戏曲中心旁',
        latitude: 22.300819,
        longitude: 114.171903
      }
    },
    {
      dir: '正对面穿公园 12 分钟',
      target: '海港城 & 天星码头',
      detail: '仅限白天（05:00–24:00）穿九龙公园林荫道直达海防道；注意跨年午夜 24:00 锁园勿走',
      loc: {
        name: '尖沙咀天星码头',
        address: '香港九龙尖沙咀梳士巴利道天星码头',
        latitude: 22.290778,
        longitude: 114.174036
      }
    }
  ]
};

const KOWLOON_STATION_LOC = {
  name: '港铁九龙站（机场快线市区预办登机）',
  address: '香港九龙尖沙咀柯士甸道西1号九龙站',
  latitude: 22.304029,
  longitude: 114.166458
};

// T1 旁的机场快线机场站，WGS-84 22.3160, 113.9366（Wikidata Q2828748）转 GCJ-02。
const HK_AIRPORT_LOC = {
  name: '香港国际机场 T1（机场快线机场站）',
  address: '香港赤鱲角香港国际机场一号客运大楼',
  latitude: 22.312992,
  longitude: 113.941455
};

const TAXI_CARDS = [
  {
    id: 'hotel',
    tab: '回酒店',
    cnTitle: '龍堡國際（香港童軍中心）',
    cnAddress: '尖沙咀 柯士甸道 8 號（近廣東道／戲曲中心）',
    enText: 'B P International, 8 Austin Road, Tsim Sha Tsui',
    fareTip: '九龙站打车至此约 5 分钟 / HKD 35–45（后备箱行李每件 +HKD 6，备百元港币现金）',
    loc: HOTEL_INFO.loc
  },
  {
    id: 'kowloon',
    tab: '去九龙站托运',
    cnTitle: '機場快綫 九龍站',
    cnAddress: '市區預辦登機 落客區（唔該唔好去高鐵站）',
    enText: 'Airport Express Kowloon Station (In-Town Check-in Drop-off)',
    fareTip: 'Day 5 退房打车约 5 分钟 / HKD 35–45；提醒师傅去「机场快线预办登机」别误送高铁西九龙站',
    loc: KOWLOON_STATION_LOC
  },
  {
    id: 'peak',
    tab: '去山顶缆车',
    cnTitle: '中環 山頂纜車總站',
    cnAddress: '中環 花園道 33 號（聖約翰大廈旁）',
    enText: 'Peak Tram Lower Terminus, 33 Garden Road, Central',
    fareTip: '从中环码头/大馆打车约 8 分钟 / HKD 30–40，省去上坡路体力',
    loc: {
      name: '山顶缆车中环总站',
      address: '香港中环花园道33号',
      latitude: 22.27499,
      longitude: 114.164202
    }
  },
  {
    id: 'westk',
    tab: '去西九看海',
    cnTitle: '西九文化區 藝術公園',
    cnAddress: '博物館道 藝術公園落客區（近 M+ 海濱）',
    enText: 'Art Park, West Kowloon Cultural District (Museum Drive)',
    fareTip: '从酒店步行仅 15 分钟，累了打车约 5 分钟 / HKD 30–35（12.31 晚封路时段请步行）',
    loc: {
      name: '西九文化区艺术公园',
      address: '香港九龙西九文化区博物馆道',
      latitude: 22.296997,
      longitude: 114.162737
    }
  }
];

const T5_PARKING_LOC = {
  city: 'xiy',
  name: '西安咸阳国际机场T5停车楼',
  address: '西安咸阳国际机场T5航站楼东侧GTC综合交通中心P5A/P5B停车楼',
  navKeyword: '西安咸阳国际机场T5航站楼-P5B停车楼',
  latitude: 34.454031,
  longitude: 108.784845
};

const NYE_SPOTS = [
  {
    id: 'harbour',
    mapLabel: '海港城',
    name: '海港城 · 海运观点',
    badge: '最省力首选',
    arriveTime: '21:00–21:45 凭券从容入场',
    ticket: '12月中旬在 Klook / Trip.com 抢限量慈善券（HKD 150–300/人）',
    pros: '270° 三面环海居高临下无遮挡，商场内有干净洗手间和热饮，不用吹冷风苦等 5 小时。',
    walkBack: '出海港城顺北向人流沿全封闭无车的广东道一路向北直走 900 米 → 见戏曲中心右转入柯士甸道 150 米抵酒店（15 分钟，禁走锁门的九龙公园）。',
    loc: {
      name: '海港城海运观点',
      address: '香港尖沙咀广东道3-27号海运大厦顶层',
      latitude: 22.292509,
      longitude: 114.173009
    }
  },
  {
    id: 'westk',
    mapLabel: '艺术公园',
    name: '西九文化区 · 艺术公园',
    badge: '免费最松弛',
    arriveTime: '20:00–20:45 到场草坪占位',
    ticket: '免费公众开放（满员后警方实施单向限流）',
    pros: '海滨大草坪开阔不拥挤，一次同框维港烟花、港岛天际线与 ICC，旁边有餐车与洗手间。',
    walkBack: '切勿去挤圆方天桥！沿地面博物馆道向东北平路接柯士甸道西 → 过广东道马路直入柯士甸道 150 米抵酒店（15 分钟）。',
    loc: {
      name: '西九文化区艺术公园',
      address: '香港九龙西九文化区博物馆道',
      latitude: 22.296997,
      longitude: 114.162737
    }
  },
  {
    id: 'avenue',
    mapLabel: '文化中心',
    name: '文化中心 / 星光大道',
    badge: '免费正 C 位',
    arriveTime: '19:00 前进场（前排栏杆需更早）',
    ticket: '免费公众开放（分铁马区围封，出区极难重回）',
    pros: '正对湾仔会展中心倒数巨幕与主烟花趸船，礼花在头顶绽放，全场万人倒数声浪最震撼。',
    walkBack: '顺疏散主通道汇入全封闭六车道弥敦道向北走 900 米 → 恒丰中心路口左转入柯士甸道 350 米抵酒店（20 分钟，路过 24h 十八座狗仔粉）。',
    loc: {
      name: '香港文化中心露天广场',
      address: '香港尖沙咀梳士巴利道10号',
      latitude: 22.291175,
      longitude: 114.175413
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
      chips: ['💺 上山必坐右侧', '💳 刷八达通单程 HKD 82'],
      desc: '步行至花园道 33 号缆车总站，16:00 前上山完美避开傍晚 90 分钟长龙。27° 陡坡攀升时右手边窗外摩天楼呈倾斜奇观。',
      loc: {
        name: '山顶缆车中环总站',
        address: '香港中环花园道33号',
        latitude: 22.27499,
        longitude: 114.164202
      }
    },
    {
      id: 'd4-5',
      time: '16:45',
      title: '免费卢吉道承包 17:48 日落与万家灯火',
      tag: '高潮',
      tagType: 'red',
      chips: ['🌅 17:48 日落亮灯', '🎫 免费无玻璃反光'],
      desc: '出凌霄阁面对旧缆车旁「卢吉道」路牌走平坦步道 15 分钟即达悬崖观景台，一次看齐夕阳、蓝调与璀璨夜景；18:15 天黑后原路折返。',
      loc: {
        name: '太平山顶卢吉道观景台',
        address: '香港山顶卢吉道27号附近',
        latitude: 22.274561,
        longitude: 114.152652
      }
    },
    {
      id: 'd4-6',
      time: '18:25',
      title: '城巴 15 路下山 → 19:30 H2K 飞车回尖沙咀',
      tag: '体验',
      tagType: 'gold',
      chips: ['🚌 15路 HKD 13 下山', '💺 H2K 抢二层左侧靠窗'],
      desc: '山顶广场地下坐城巴 15 路直达中环码头总站，换乘 H2K 敞篷双层巴士（直接刷卡 HKD 47.6），迎风穿红隧、庙街与维港海旁，在「半岛酒店站」下车吃晚餐。',
      loc: {
        name: '中环7号天星码头（H2K巴士总站）',
        address: '香港中环民光街7号天星码头外',
        latitude: 22.284203,
        longitude: 114.166626
      }
    }
  ],
  busFirst: [
    {
      id: 'd4-4b',
      time: '16:35',
      title: '中环码头坐 17:05 首班 H2K 落日飞车追晚霞',
      tag: '高潮',
      tagType: 'red',
      chips: ['💺 抢二层左侧靠窗', '💳 直接刷卡 HKD 47.6'],
      desc: '在中环 7 号码头总站提前排 17:05 首班车，正好在红磡海底隧道与尖沙咀海旁撞上 17:48 橘粉晚霞！环线约 18:15 回到中环码头。',
      loc: {
        name: '中环7号天星码头（H2K巴士总站）',
        address: '香港中环民光街7号天星码头外',
        latitude: 22.284203,
        longitude: 114.166626
      }
    },
    {
      id: 'd4-5b',
      time: '18:30',
      title: '乘缆车或城巴 15 路上太平山顶看纯夜景',
      tag: '体验',
      tagType: 'gold',
      chips: ['🚌 15路 HKD 13 直达', '🚠 或花园道缆车 HKD 82'],
      desc: '完美错开 17:00 日落上山拥堵，从中环码头直接坐城巴 15 路盘山俯瞰灯火，或去花园道坐第六代缆车登顶。',
      loc: {
        name: '山顶缆车中环总站',
        address: '香港中环花园道33号',
        latitude: 22.27499,
        longitude: 114.164202
      }
    },
    {
      id: 'd4-6b',
      time: '19:15',
      title: '卢吉道万家灯火 + 山顶古迹晚餐',
      tag: '美食',
      tagType: 'orange',
      chips: ['🌃 维港三大夜景', '🍽️ 太平山餐厅 / 阿甘虾'],
      desc: '走 15 分钟平坦卢吉道俯瞰灯火全亮的维多利亚港，之后可在山顶餐厅用晚餐，饭后乘 15 路下山转港铁回佐敦。',
      loc: {
        name: '太平山顶卢吉道观景台',
        address: '香港山顶卢吉道27号附近',
        latitude: 22.274561,
        longitude: 114.152652
      }
    }
  ]
};

const PET_BOARDING = {
  id: 'petBoarding',
  time: '出发前',
  beforeDeparture: true,
  title: '送啾咪去宠物店寄养',
  tag: '寄养',
  tagType: 'green',
  desc: '提前确认到店时间，带好啾咪的口粮和日用品。交接时留下联系方式，给去机场留足时间。'
};

const DAYS = [
  {
    id: 'd1',
    dateStr: '2026-12-30',
    dayLabel: 'Day 1',
    date: '12.30 周三',
    title: '延平门出发 · 抵港佐敦宵夜',
    shortDesc: '自驾 T5 停车 → 国泰 CX947 → 龙堡国际 → 麦文记、佳佳甜品、庙街',
    highlights: ['🚗 12:15 自驾T5', '✈️ 19:15 抵港', '🍜 佐敦宵夜'],
    photo: '/pkg-hk-trip/images/tst_night.jpg',
    photoCaption: '尖沙咀海港城与九龙公园蓝调夜色（酒店毗邻九龙公园北侧）',
    morningBrief: '出门检查：港澳通行证（有效签注）、充电宝随身带勿托运、港币百元现金（今晚麦文记和打车只收现金）。',
    items: [
      PET_BOARDING,
      {
        id: 'd1-1',
        time: '12:15',
        title: '延平门自驾出发 → 西安机场 T5 停车楼',
        tag: '自驾',
        tagType: 'blue',
        chips: ['🛣️ 约 40–45 分钟', '🅿️ 停 P5A / P5B 室内楼'],
        desc: '走西三环 → 绕城高速 → 机场高速 S1 直达 T5 东侧停车楼。停好后在下方记好车位柱号，经 GTC 室内连廊推车直达值机厅。',
        loc: T5_PARKING_LOC
      },
      {
        id: 'd1-2',
        time: '13:15',
        title: 'T5 航站楼 G 岛办国泰 CX947 值机',
        tag: '航班',
        tagType: 'gold',
        chips: ['⏰ 14:55 截载', '✈️ 15:55 起飞 → 19:15 抵港T1'],
        desc: '选右侧靠窗位可在高空看云海夕阳；落地入境免填申报表，务必夹好关员给的纸质「入境小白条」（酒店入住需查）。'
      },
      {
        id: 'd1-3',
        time: '20:10',
        title: '香港机场 T1 → 尖沙咀龙堡国际入住',
        tag: '交通',
        tagType: 'blue',
        chips: ['⚡ 快线二人行 HKD 150 + 的士 40', '🚌 或城巴 A21 HKD 34.6/人'],
        desc: '携大箱首选去客务中心窗口买「九龙站二人行套票 HKD 150」（别直接刷闸机），下车打的士 5 分钟直达大堂；省钱选城巴 A21 至「恒丰中心」走 6 分钟。',
        loc: HOTEL_INFO.loc
      },
      {
        id: 'd1-4',
        time: '21:30',
        title: '麦文记云吞面 + 佳佳甜品 + 庙街牌坊',
        tag: '美食',
        tagType: 'orange',
        chips: ['💵 麦文记仅收现金', '🍧 佳佳营业至 01:00'],
        desc: '出酒店左转走 6 分钟到白加士街吃麦文记首创全虾云吞面 + 南乳猪手面 → 拐入宁波街吃佳佳浓姜番薯糖水 → 走 2 分钟拍庙街夜市红灯笼牌坊。',
        loc: {
          name: '麦文记面家',
          address: '香港九龙佐敦白加士街51号地下',
          latitude: 22.301902,
          longitude: 114.175433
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
    shortDesc: '西环蔚蓝海景 → 叮叮车逛铜锣湾 → 17:00 前回酒店 → 维港零点烟花',
    highlights: ['🌊 坚尼地城看海', '🚋 HKD 3.3 叮叮车', '🎆 零点跨年烟花'],
    photo: '/pkg-hk-trip/images/fireworks.jpg',
    photoCaption: '维多利亚港跨年烟花盛典实拍',
    morningBrief: '除夕重点：澳洲牛奶公司周四公休别跑空；17:00 前必须回九龙避封路；傍晚回房把手机与充电宝充至 100%，换厚外套+围巾再去海边。',
    items: [
      {
        id: 'd2-1',
        time: '09:15',
        title: '过海至坚尼地城 · 新兴食家早茶',
        tag: '美食',
        tagType: 'orange',
        chips: ['🚇 佐敦 D口 → 坚尼地城 B口', '🥟 必点爆浆流沙包'],
        desc: '车程约 24 分钟（HKD 13.5）。新兴食家仅开早茶与午市（16:00 关门），现蒸皇牌流沙包与脆皮炸鲜奶必尝，备现金或八达通。',
        loc: {
          name: '新兴食家',
          address: '香港西环坚尼地城士美菲路8号美晖大厦地下',
          latitude: 22.280287,
          longitude: 114.133335
        }
      },
      {
        id: 'd2-2',
        time: '10:55',
        title: '坚尼地城顺光看海漫步',
        tag: '打卡',
        tagType: 'green',
        chips: ['📸 手机 2x/3x 贴铁丝网拍海', '☕ % Arabica 二楼窗景'],
        desc: '顺坡走科士街百年石墙树 → 篮球场铁丝网拍上午顺光克莱因蓝大海 → % Arabica 喝咖啡（勿跨上车行道）→ 卑路乍湾海滨长廊吹海风。',
        inlinePhoto: '/pkg-hk-trip/images/kennedy.jpg',
        inlineCaption: '西环坚尼地城蔚蓝海面与远眺青洲实景',
        loc: {
          name: '% Arabica 坚尼地城店',
          address: '香港西环坚尼地城爹核士街1号新海旁',
          latitude: 22.280538,
          longitude: 114.132208
        }
      },
      {
        id: 'd2-3',
        time: '12:35',
        title: '复古叮叮车全景漫游至铜锣湾',
        tag: '体验',
        tagType: 'gold',
        chips: ['🚋 后门上车 · 前门下车刷卡', '💺 始发站抢二层车头第一排'],
        desc: '在坚尼地城总站上车（认准往铜锣湾/北角/筲箕湾方向，统一 HKD 3.3），慢晃 45 分钟穿过中环摩天楼峡谷至百德新街下车。',
        loc: {
          name: '坚尼地城电车总站（叮叮车）',
          address: '香港西环坚尼地城海旁电车总站',
          latitude: 22.281237,
          longitude: 114.133326
        }
      },
      {
        id: 'd2-4',
        time: '13:25',
        title: '铜锣湾逛吃：蛋挞 · 车仔面 · 龙眼冰',
        tag: '逛吃',
        tagType: 'orange',
        chips: ['🥧 Bakehouse 酸种蛋挞 HKD 12.5', '🍧 聪嫂龙眼椰果冰'],
        desc: '先去启超道买 Bakehouse 蛋挞 → 午饭吃荣记粉面卤水鸡翼尖或华姐清汤腩 → 逛希慎诚品、白沙道潮牌街、SOGO → 耀华街吃聪嫂甜品。',
        loc: {
          name: 'Bakehouse 铜锣湾店',
          address: '香港铜锣湾启超道16号',
          latitude: 22.276683,
          longitude: 114.188965
        }
      },
      {
        id: 'd2-5',
        time: '16:45',
        title: '撤回龙堡国际休整充电 + 暖身晚餐',
        tag: '重点',
        tagType: 'red',
        chips: ['🚧 17:30 起尖沙咀封路', '🔋 手机充电宝充至 100%'],
        desc: '铜锣湾坐港铁 20 分钟稳回佐敦站。躺床歇脚 1 小时回血，穿好防风大衣与围巾，18:30 在酒店旁吃饱热乎晚餐，之后适度控水。',
        loc: HOTEL_INFO.loc
      },
      {
        id: 'd2-6',
        time: '20:00',
        title: '2026–2027 维港跨年倒数烟花盛典',
        tag: '高潮',
        tagType: 'red',
        chips: ['🌠 23:00起每15分许愿流星', '🎆 00:00 零点12分钟主烟花'],
        desc: '在下方点选你们心仪的观赏机位，散场不挤瘫痪港铁、不穿 24:00 锁门的九龙公园，顺外围北向大马路步行 15–20 分钟直接回房洗热水澡！'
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
    highlights: ['🍳 澳牛炒蛋多士', '❄️ 魔雪奇缘飘雪', '🎆 20周年城堡烟花'],
    photo: '/pkg-hk-trip/images/disneyland.jpg',
    photoCaption: '香港迪士尼奇妙梦想城堡实拍',
    morningBrief: '入园必带：空保温杯（每个洗手间旁有免费直饮水）、满电充电宝、最软的运动鞋；严禁携带可伸缩自拍杆（安检必扣）。',
    items: [
      {
        id: 'd3-1',
        time: '09:00',
        title: '自然醒 + 澳洲牛奶公司元旦早餐',
        tag: '美食',
        tagType: 'orange',
        chips: ['💵 仅收港币现金', '⚡ 翻台极快 15 分钟入座'],
        desc: '跨年熬夜后睡足近 8 小时！出酒店左转走 6 分钟吃滑嫩炒蛋多士 + 蛋白炖鲜奶 + 叉烧通粉（人均 HKD 65）。',
        loc: {
          name: '澳洲牛奶公司',
          address: '香港九龙佐敦白加士街47-49号地下',
          latitude: 22.301832,
          longitude: 114.175443
        }
      },
      {
        id: 'd3-2',
        time: '09:55',
        title: '柯士甸站 F 口黄金 5 站直达迪士尼',
        tag: '交通',
        tagType: 'blue',
        chips: ['🚇 柯士甸 → 南昌 → 欣澳 → 迪士尼', '⏱️ 35 分钟 · HKD 25.5'],
        desc: '出酒店右转走 4 分钟进柯士甸站 F 口，避开 10:00 开园首波安检洪峰，10:35 免排长队丝滑刷码入园（先买头箍拍照，大件公仔晚上再买）。',
        loc: {
          name: '港铁柯士甸站 F 出口',
          address: '香港九龙柯士甸道西戏曲中心旁',
          latitude: 22.300819,
          longitude: 114.171903
        }
      },
      {
        id: 'd3-3',
        time: '11:00',
        title: '左进逆时针：灰熊山矿车 + 迷离大宅',
        tag: '必玩',
        tagType: 'green',
        chips: ['🎢 断轨倒退惊喜矿车', '🏛️ 迷离大宅全球独占 TOP1'],
        desc: '早间散客扎堆幻想世界，此时从城堡左侧逆时针先刷西区双王牌，排队往往仅需 15–25 分钟！',
        loc: {
          name: '香港迪士尼乐园',
          address: '香港大屿山竹篙湾香港迪士尼乐园',
          latitude: 22.310268,
          longitude: 114.046374
        }
      },
      {
        id: 'd3-4',
        time: '12:30',
        title: '魔雪奇缘世界 + 童话园林无遮挡机位',
        tag: '必玩',
        tagType: 'green',
        chips: ['🛶 魔雪奇幻之旅木船', '📸 童话园林小桥仰拍空镜城堡'],
        desc: '穿反斗奇兵进阿伦黛尔（若魔雪排超 60 分钟可 App 单买该项 DPA）；午后去潘多拉童话园林深处小桥拍零人头遮挡的城堡全景，顺看花车大巡游。'
      },
      {
        id: 'd3-5',
        time: '17:45',
        title: '阿伦黛尔蓝调飘雪 + 星梦光影烟花秀',
        tag: '高潮',
        tagType: 'red',
        chips: ['❄️ 17:50 湖畔亮灯飘雪', '📍 站小镇大街中段看全街投影'],
        desc: '暮色重返雪山小镇淋冬日飘雪 → 18:15 圣诞树亮灯礼 → 19:50 前逛完百货店买齐纪念品 → 20:30/21:00 站美国小镇大街中段看无人机 + 城堡烟花，谢幕转身 2 分钟出园！'
      }
    ],
    tipBox: '餐饮省钱公式：正餐分量很大，提前在 Klook/携程合买「1 张三合一餐券 + 1 张二合一餐券」两人分吃刚好，留肚子单买雪宝软雪糕拍照！'
  },
  {
    id: 'd4',
    dateStr: '2027-01-02',
    dayLabel: 'Day 4',
    date: '01.02 周六',
    title: '天星小轮 · 太平山顶 · 落日飞车',
    shortDesc: '天星小轮上层 → 中环古迹 → 山顶卢吉道日落夜景 → H2K 飞车回尖沙咀',
    highlights: ['⛴️ 天星小轮上层', '🌅 卢吉道悬崖日落', '🚌 H2K 敞篷穿红隧'],
    photo: '/pkg-hk-trip/images/peak.jpg',
    photoCaption: '太平山顶俯瞰维多利亚港万家灯火实拍',
    morningBrief: '山海防风提醒：山顶悬崖与晚上敞篷巴士二层海风较大，务必带上防风外套和围巾；八达通留足 HKD 150 余额刷船、缆车和飞车。',
    items: [
      {
        id: 'd4-1',
        time: '10:00',
        title: '点点心早茶 + 九龙公园穿行至海旁',
        tag: '美食',
        tagType: 'orange',
        chips: ['🦐 脆皮鲜虾肠 · 真系菠萝包', '🌳 白天穿九龙公园鸟湖'],
        desc: '睡饱步行 7 分钟至文汇街吃点点心早茶，饭后从酒店对面进九龙公园穿林荫道 12 分钟直抵海港城海滨台阶与尖沙咀钟楼。',
        loc: {
          name: '点点心点心专门店（佐敦）',
          address: '香港九龙佐敦文汇街28号文景楼地下',
          latitude: 22.30443,
          longitude: 114.170946
        }
      },
      {
        id: 'd4-2',
        time: '12:35',
        title: '天星小轮上层横渡维多利亚港',
        tag: '体验',
        tagType: 'gold',
        chips: ['⛴️ 认准 Upper Deck 上层通道', '💳 刷卡 HKD 6.5 · 航程 9 分钟'],
        desc: '仅比下层贵 0.9 港币，独享无柴油味露天甲板与复古星星木椅，船头正对 IFC 与中环摩天轮直抵中环 7 号码头。',
        inlinePhoto: '/pkg-hk-trip/images/harbour.jpg',
        inlineCaption: '百年天星小轮横渡维多利亚港实拍',
        loc: {
          name: '尖沙咀天星码头',
          address: '香港九龙尖沙咀梳士巴利道天星码头',
          latitude: 22.290778,
          longitude: 114.174036
        }
      },
      {
        id: 'd4-3',
        time: '13:10',
        title: '中环古迹漫步（扶梯上山零爬坡）',
        tag: '打卡',
        tagType: 'green',
        chips: ['🏛️ 中环街市 → 半山扶梯 → 大馆', '🧱 艺穗会红白转角街拍'],
        desc: '从 7 号码头走空中连廊进中环街市，乘《重庆森林》半山自动扶梯轻松上山（顺买泰昌蛋挞/兰芳园奶茶），免费逛大馆红砖古迹群与圣诞树，再去艺穗会拍转角大片。',
        loc: {
          name: '大馆 Tai Kwun',
          address: '香港中环荷李活道10号',
          latitude: 22.279078,
          longitude: 114.159125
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
    highlights: ['🧳 九龙站空手托运', '🍲 T1 何洪记早茶', '🏠 16:15 返抵延平门'],
    photo: '/pkg-hk-trip/images/cathay.jpg',
    photoCaption: '香港国际机场国泰航空客机实拍',
    morningBrief: '退房检查：床头转换插头、保险箱与港澳通行证；钱包留 HKD 50 现金付酒店去九龙站的士费（上车亮顶部「去九龙站托运」打车卡）。',
    items: [
      {
        id: 'd5-1',
        time: '07:50',
        title: '龙堡国际退房 → 打车 5 分钟赴九龙站',
        tag: '交通',
        tagType: 'blue',
        chips: ['🚕 亮顶部「去九龙站托运」卡', '💵 车费含行李约 HKD 40 现金'],
        desc: '大堂门口直接拦红色的士，给师傅看打车卡指明去「机场快线九龙站市区预办登机落客区」（切勿误去高铁站）。',
        routeLoc: HOTEL_INFO.loc,
        loc: KOWLOON_STATION_LOC
      },
      {
        id: 'd5-2',
        time: '08:05',
        title: '国泰航空九龙站市区预办登机',
        loc: KOWLOON_STATION_LOC,
        tag: '王炸',
        tagType: 'gold',
        chips: ['🎫 先买快线二人行套票 HKD 150', '🧳 直接托运大箱领登机牌'],
        desc: '九龙站国泰柜台 06:00–15:00 开放（起飞前 90 分钟即 09:35 截止）。在此把沉重行李箱直接托运上飞机，一身轻松进快线！'
      },
      {
        id: 'd5-3',
        time: '08:25',
        title: '22 分钟抵香港 T1 · 禁区吃米其林何洪记',
        loc: HK_AIRPORT_LOC,
        tag: '美食',
        tagType: 'orange',
        chips: ['🍜 何洪记干炒牛河 · 及第粥', '🛍️ 奇华饼家 / 迪士尼商店补遗'],
        desc: '到机场无需再去值机柜台排队，持登机牌直接过离境安检，在 T1 禁区吃顿热腾腾的何洪记早茶，顺手花光港币零钱（10:35 登机）。'
      },
      {
        id: 'd5-4',
        time: '11:05',
        title: '国泰 CX946 返西安 → 取车回延平门',
        tag: '返程',
        tagType: 'green',
        chips: ['🛬 14:35 落地西安 T5', '🚗 15:25 取车 → 16:15 到家'],
        desc: '落地取完行李走 GTC 室内连廊回 P5 停车楼扫码缴费出库（约 RMB 296 元），沿机场高速 → 西三环约 45 分钟温暖回到延平门家中。',
        loc: T5_PARKING_LOC
      }
    ]
  }
];

const PARKING_OPTIONS = [
  {
    name: 'T5 官方室内停车楼（P5A / P5B）',
    badge: '约 RMB 296 元',
    desc: '24 小时封顶 70 元（停 4 天 + 2.5 小时）。冬季室内不结霜，走 GTC 室内连廊推车直达值机厅，返程取车零等待。'
  },
  {
    name: '机场周边第三方合规停车场',
    badge: '约 RMB 75–125 元',
    desc: '淘车位 / 小强停车提前订（15–25 元/天），含 24h 摆渡车接送 T5，去程需提前到 11:50 出发。'
  }
];

const FOOD_GROUPS = [
  {
    area: '酒店左转步行 6–8 分钟（佐敦美食圈）',
    spots: [
      {
        name: '澳洲牛奶公司',
        note: '滑嫩炒蛋多士 · 蛋白炖鲜奶（翻台极快）',
        badges: ['周四公休', '仅收现金'],
        loc: { name: '澳洲牛奶公司', address: '香港佐敦白加士街47-49号', latitude: 22.301832, longitude: 114.175443 }
      },
      {
        name: '麦文记面家',
        note: '米其林必比登 · 首创全虾云吞面 · 南乳猪手',
        badges: ['仅收现金', '开至00:30'],
        loc: { name: '麦文记面家', address: '香港佐敦白加士街51号', latitude: 22.301902, longitude: 114.175433 }
      },
      {
        name: '佳佳甜品',
        note: '米其林必比登 · 浓姜番薯糖水 · 芝麻糊拼核桃露',
        badges: ['支持八达通/支付宝', '开至01:00'],
        loc: { name: '佳佳甜品', address: '香港佐敦宁波街29号', latitude: 22.30391, longitude: 114.176072 }
      },
      {
        name: '十八座狗仔粉',
        note: '街头浓汤狗仔粉 · 火鸭翅（跨年散场宵夜救星）',
        badges: ['24小时营业', '仅收现金'],
        loc: { name: '十八座狗仔粉', address: '香港佐敦宁波街27A号', latitude: 22.303881, longitude: 114.175992 }
      },
      {
        name: '点点心专门店',
        note: '脆皮鲜虾肠 · 真系菠萝包 · 虾饺皇',
        badges: ['早茶推荐', '支持电子支付'],
        loc: { name: '点点心（佐敦）', address: '香港佐敦文汇街28号', latitude: 22.30443, longitude: 114.170946 }
      }
    ]
  },
  {
    area: '港岛沿线必吃（坚尼地城 · 铜锣湾）',
    spots: [
      {
        name: '新兴食家（坚尼地城）',
        note: '陈奕迅最爱手工点心 · 爆浆流沙包 · 炸鲜奶',
        badges: ['16:00关门无晚市'],
        loc: { name: '新兴食家', address: '香港坚尼地城士美菲路8号', latitude: 22.280287, longitude: 114.133335 }
      },
      {
        name: '% Arabica（坚尼地城）',
        note: '二楼海景落地窗俯拍海面与红的士',
        badges: ['上午顺光最蓝'],
        loc: { name: '% Arabica 坚尼地城店', address: '香港坚尼地城爹核士街1号', latitude: 22.280538, longitude: 114.132208 }
      },
      {
        name: 'Bakehouse（铜锣湾）',
        note: '手工酸种蛋挞 HKD 12.5/个（焦香酥脆不腻）',
        badges: ['必买外带'],
        loc: { name: 'Bakehouse 铜锣湾店', address: '香港铜锣湾启超道16号', latitude: 22.276683, longitude: 114.188965 }
      },
      {
        name: '聪嫂私房甜品（铜锣湾）',
        note: '招牌龙眼椰果冰 · 榴莲水晶珠',
        badges: ['时代广场后街'],
        loc: { name: '聪嫂私房甜品', address: '香港铜锣湾耀华街3号', latitude: 22.274927, longitude: 114.18708 }
      },
      {
        name: '桥底辣蟹（铜锣湾/湾仔）',
        note: '避风塘金蒜炒肉蟹（仪式感海鲜大餐可选）',
        badges: ['开至01:00'],
        loc: { name: '桥底辣蟹', address: '香港湾仔骆克道391号', latitude: 22.27699, longitude: 114.184936 }
      }
    ]
  }
];

const HK_QUICK_TIPS = [
  { k: '叮叮车规矩', v: '后门上车（不用刷），前门下车才刷八达通/乘车码，不论远近统一 HKD 3.3。' },
  { k: '机场快线省钱', v: '两人别直接刷卡进闸（单刷共 HKD 210），去人工窗口买「九龙站二人行单程票」仅 HKD 150！' },
  { k: '港币现钞避坑', v: '银行换钞务必指定要 HKD 100 / 500 纸币，冰室、7-Eleven 与红色的士普遍拒收 HKD 1,000 金牛大钞。' },
  { k: '港铁禁食红线', v: '入闸后（含站台与车厢）严禁饮食喝水，违者最高罚款 HKD 2,000；坚尼地城海旁拍照切勿跨上机动车道。' },
  { k: '紧急与酒店电话', v: '香港紧急求助 999｜龙堡国际前台 +852 2376 1111｜国泰客服 +852 2747 3333' }
];

const CANTONESE_ORDER = [
  { term: '烘底', pron: 'hung dai', meaning: '澳牛必点！多士烤得外脆内软，配炒蛋绝配' },
  { term: '茶走', pron: 'cha zau', meaning: '丝袜奶茶改加炼奶不加砂糖，更香滑浓郁' },
  { term: '冻柠茶少甜', pron: 'siu tim', meaning: '冰柠檬茶少糖（注意「走冰」常需加 HKD 2–3）' },
  { term: '细蓉', pron: 'sai yung', meaning: '麦文记正宗小碗鲜虾云吞面，面底云吞面' },
  { term: '飞边', pron: 'fei bin', meaning: '三明治或厚多士切掉吐司边，口感更软' },
  { term: '鸳鸯', pron: 'yun yeung', meaning: '港式丝袜奶茶与咖啡混合的经典地道饮品' },
  { term: '唔该埋单', pron: 'm goi maai daan', meaning: '劳驾结账！（冰室吃饭举手喊一句）' },
  { term: '唔该借借', pron: 'm goi ze ze', meaning: '麻烦借过一下（跨年人群与港铁超好用）' }
];

const PRICE_REFS = [
  { label: '叮叮车', hkd: '3.3' },
  { label: '天星小轮', hkd: '6.5' },
  { label: '蛋挞', hkd: '12.5' },
  { label: '的士起步', hkd: '29' },
  { label: '落日飞车', hkd: '47.6' },
  { label: '云吞面', hkd: '65' },
  { label: '山顶缆车', hkd: '82' },
  { label: '快线双人', hkd: '150' }
];

const BUDGET_ITEMS = [
  { name: '延平门自驾停车 + 过路费', amount: '约 RMB 300–340 元' },
  { name: '香港市内全交通（快线/港铁/小轮/叮叮车）', amount: '约 HKD 660（RMB 615）' },
  { name: '1.1 迪士尼（2 门票 + 餐券 + 小食）', amount: '约 HKD 2,650–2,850' },
  { name: '山顶缆车 + H2K 飞车 + 可选跨年券', amount: '约 HKD 300–800' },
  { name: '5 天吃喝（不含购物）', amount: '约 HKD 2,500–3,400' }
];

const DEFAULT_CHECKLIST = [
  { id: PET_BOARDING.id, text: PET_BOARDING.time + PET_BOARDING.title, done: false },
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
  TAXI_CARDS,
  HK_AIRPORT_LOC,
  T5_PARKING_LOC,
  NYE_SPOTS,
  DAY4_EVENING,
  DAYS,
  PARKING_OPTIONS,
  FOOD_GROUPS,
  HK_QUICK_TIPS,
  CANTONESE_ORDER,
  PRICE_REFS,
  BUDGET_ITEMS,
  DEFAULT_CHECKLIST
};
