const { DAYS, DAY4_EVENING, NYE_SPOTS, HK_AIRPORT_LOC } = require('../../data/trip-data');

const arrival = { harbour: '21:00', westk: '20:00', avenue: '18:30' };
const spots = NYE_SPOTS.map(spot => ({ ...spot, planTime: arrival[spot.id] }));

// 复用已有攻略里的航班和日期，展示层不再重复存放预订信息。
function flight(day, stepId, returning) {
  const step = day.items.find(item => item.id === stepId);
  const flightNo = step.title.match(/[A-Z]{2}\d{3,4}/);
  const info = step.chips.find(chip => chip.includes(returning ? '落地' : '起飞')) || '';
  const times = info.match(/\d{2}:\d{2}/g) || [];
  return {
    number: flightNo ? flightNo[0] : step.tag,
    date: day.date.split(' ')[0],
    time: returning ? step.time : times[0] || step.time,
    arrival: times[returning ? 0 : 1] || '待确认'
  };
}

const flights = { out: flight(DAYS[0], 'd1-2', false), back: flight(DAYS[4], 'd5-4', true) };

// 按行程所在地 UTC+8 计算日期，避免手机时区影响跨年。
function clock(now = Date.now()) {
  const local = new Date(now + 8 * 3600000);
  const date = local.toISOString().slice(0, 10);
  const today = DAYS.find(day => day.dateStr === date);
  const minutes = local.getUTCHours() * 60 + local.getUTCMinutes();
  const left = (Date.parse(DAYS[0].dateStr) - Date.parse(date)) / 86400000;
  const text = today ? '旅途中 · ' + today.dayLabel
    : left > 0 ? '距出发还有 ' + left + ' 天' : flights.out.date + ' – ' + flights.back.date;
  return { text, minutes, date, liveDayId: today ? today.id : '' };
}

function project(day, mode, spot) {
  if (day.id === 'd2') {
    const items = day.items.map(item => {
      if (item.id === 'd2-5') {
        return { ...item, time: '16:15', title: '返回九龙 · 休整用餐',
          chips: ['预留交通管制时间', '充电与保暖'],
          desc: spot.id === 'avenue' ? '回酒店后提前用餐，预留步行和排队时间，计划 18:30 抵达。'
            : '先回酒店，再在附近吃晚饭。按所选观赏位安排出发，留意当日人流管制。' };
      }
      if (item.id !== 'd2-6') return item;
      return { ...item, time: spot.planTime, loc: spot.loc, mapLabel: spot.mapLabel, title: '跨年倒数 · ' + spot.name,
        chips: [spot.arriveTime, '计划到场时间'], desc: '活动、开放范围和入场要求以当日公告为准。' + spot.walkBack };
    });
    return { ...day, items, highlights: [...day.highlights.slice(0, 2), spot.planTime + ' ' + spot.name],
      shortDesc: '坚尼地城 → 铜锣湾 → ' + spot.name, morningBrief: '计划 ' + spot.planTime + ' 抵达' + spot.name + '。' + day.morningBrief };
  }
  if (day.id !== 'd4') return day;
  const items = day.items.concat(DAY4_EVENING[mode]);
  if (mode === 'peakFirst') return { ...day, items };
  return { ...day, items, title: '天星小轮 · 落日飞车 · 山顶夜景',
    highlights: [day.highlights[0], '17:05 H2K 追晚霞', '卢吉道夜景'],
    shortDesc: '天星小轮 → 中环 → H2K → 太平山顶',
    morningBrief: '先坐敞篷巴士，再上山看夜景。' + day.morningBrief };
}

function buildDays(mode, nyeId, steps) {
  const spot = spots.find(s => s.id === nyeId) || spots[0];
  return DAYS.map(raw => {
    const day = project(raw, mode, spot);
    const photoCaption = day.id === 'd2' ? '维港烟花 · 2012 年春节' : day.photoCaption;
    const items = day.items.map(it => ({ ...it, done: !!steps[it.id] }));
    const doneCount = items.filter(item => item.done).length;
    return { ...day, photoCaption, items, doneCount, totalCount: items.length,
      percent: Math.round(doneCount * 100 / items.length) };
  });
}

const IMG = '/pkg-hk-trip/images/';
const STOP_PHOTOS = {
  petBoarding: IMG + 'cathay.jpg',
  'd1-1': IMG + 'cathay.jpg',
  'd1-2': IMG + 'cathay.jpg',
  'd1-3': IMG + 'tst_night.jpg',
  'd1-4': IMG + 'food.jpg',
  'd2-1': IMG + 'kennedy.jpg',
  'd2-2': IMG + 'kennedy.jpg',
  'd2-3': IMG + 'kennedy.jpg',
  'd2-4': IMG + 'food.jpg',
  'd2-5': IMG + 'tst_night.jpg',
  'd2-6': IMG + 'fireworks.jpg',
  'd3-1': IMG + 'disneyland.jpg',
  'd3-2': IMG + 'disneyland.jpg',
  'd3-3': IMG + 'disneyland.jpg',
  'd3-4': IMG + 'disneyland.jpg',
  'd3-5': IMG + 'disneyland.jpg',
  'd4-1': IMG + 'harbour.jpg',
  'd4-2': IMG + 'harbour.jpg',
  'd4-3': IMG + 'skyline.jpg',
  'd4-4': IMG + 'peak.jpg',
  'd4-5': IMG + 'peak.jpg',
  'd4-6': IMG + 'skyline.jpg',
  'd4-4b': IMG + 'skyline.jpg',
  'd4-5b': IMG + 'peak.jpg',
  'd4-6b': IMG + 'peak.jpg',
  'd5-1': IMG + 'tst_night.jpg',
  'd5-2': IMG + 'cathay.jpg',
  'd5-3': IMG + 'food.jpg',
  'd5-4': IMG + 'cathay.jpg'
};

function photoForStop(item, day) {
  return (item && (STOP_PHOTOS[item.id] || item.inlinePhoto)) || day.photo || IMG + 'skyline.jpg';
}

function nextStop(day, now) {
  if (!day) return null;
  const remaining = day.items.filter(it => !it.done);
  if (!remaining.length) {
    return { complete: true, label: '当天行程已全部打卡', photo: day.photo || IMG + 'skyline.jpg' };
  }
  const live = day.id === now.liveDayId;
  function delta(it) {
    const [hours, minutes] = it.time.split(':').map(Number);
    return hours * 60 + minutes - now.minutes;
  }
  // 寄养没有预约时刻。出发后优先提示值机等定时事项，仍可回到时间线补打卡。
  const timed = day.items.filter(it => !it.beforeDeparture);
  const prep = remaining.find(it => it.beforeDeparture);
  if (prep && (!live || remaining.length === 1 || (timed.length && !timed[0].done && delta(timed[0]) > 0))) {
    return { item: prep, label: '行前待办', photo: photoForStop(prep, day), current: '' };
  }
  const upcoming = live && remaining.find(it => !it.beforeDeparture && delta(it) >= 0);
  const item = upcoming || (live ? remaining[remaining.length - 1] : remaining[0]);
  const wait = delta(item);
  const label = !live ? '下一站' : wait < 0 ? '今天最后一项待打卡' : wait === 0
    ? '已到计划时间' : '距计划时间 ' + (wait >= 60 ? Math.floor(wait / 60) + ' 小时 ' : '') + (wait % 60) + ' 分钟';
  const active = live && timed.filter(it => delta(it) < 0).pop();
  return {
    item,
    label,
    photo: photoForStop(item, day),
    current: active && !active.done && active !== item ? active.title : ''
  };
}

const ROUTE_NAMES = {
  'd1-1': 'T5 停车楼', 'd1-3': '龙堡国际', 'd1-4': '麦文记',
  'd2-1': '新兴食家', 'd2-2': '坚尼地城', 'd2-3': '电车总站', 'd2-4': '铜锣湾', 'd2-5': '龙堡国际',
  'd3-1': '澳洲牛奶公司', 'd3-2': '柯士甸站', 'd3-3': '迪士尼',
  'd4-1': '点点心', 'd4-2': '天星码头', 'd4-3': '大馆',
  'd4-4': '山顶缆车', 'd4-5': '卢吉道', 'd4-6': '中环 H2K',
  'd4-4b': '中环 H2K', 'd4-5b': '山顶缆车', 'd4-6b': '卢吉道',
  'd5-1': '龙堡国际', 'd5-2': '九龙站', 'd5-3': '香港机场', 'd5-4': 'T5 停车楼'
};

// 全日视野下，佐敦和坚尼地城的几站可能只隔几像素。错开编号，保留真实坐标。
const LABEL_OFFSETS = {
  'd1-3': [0, 14], 'd1-4': [0, -14],
  'd2-1': [12, 12], 'd2-2': [-14, 0], 'd2-3': [11, -14],
  'd3-1': [11, -11], 'd3-2': [-11, 11],
  'd5-1': [10, 11], 'd5-2': [-10, -11]
};

function routeMarker(stop, index) {
  const [dx, dy] = LABEL_OFFSETS[stop.key] || [0, 0];
  return {
    id: index + 1, latitude: stop.latitude, longitude: stop.longitude,
    iconPath: '/pkg-hk-trip/images/stop.png', width: 9, height: 9,
    anchor: { x: 0.5, y: 0.5 },
    label: {
      content: String(index + 1), fontSize: 12, color: '#FFFFFF',
      bgColor: '#104C40', borderColor: '#FFFFFF', borderWidth: 1, borderRadius: 12,
      padding: 4, anchorX: dx - 9, anchorY: dy - 11, textAlign: 'center'
    }
  };
}

function routeFor(day, city = 'hkg') {
  const points = day.items.filter(it => it.routeLoc || it.loc).map(it => {
    const loc = it.routeLoc || it.loc;
    return { ...loc, key: it.id, label: it.mapLabel || ROUTE_NAMES[it.id] || loc.name,
      time: it.id === 'd5-4' ? flights.back.arrival : it.time };
  });
  // 去程值机在西安，抵港时间单独用于地图，不增加打卡任务。
  if (day.id === 'd1') {
    points.unshift({ ...HK_AIRPORT_LOC, key: 'arrival', label: '香港机场', time: flights.out.arrival });
  }
  const stops = points.filter(p => (p.city || 'hkg') === city);
  if (!stops.length) return null;
  const coords = stops.map(({ latitude, longitude }) => ({ latitude, longitude }));
  const lats = coords.map(p => p.latitude);
  const lngs = coords.map(p => p.longitude);
  const south = Math.min(...lats);
  const north = Math.max(...lats);
  const west = Math.min(...lngs);
  const east = Math.max(...lngs);
  const pad = Math.max((east - west) * 0.15, (north - south) * 0.2, 0.003);
  return {
    key: day.id + '-' + city, city, crossCity: stops.length !== points.length,
    stops, markers: stops.map(routeMarker),
    center: { latitude: (south + north) / 2, longitude: (west + east) / 2 },
    bounds: [
      { latitude: south - pad, longitude: west - pad },
      { latitude: north + pad, longitude: east + pad }
    ],
    lines: coords.length > 1 ? [{ points: coords, color: '#B94F2AFF', width: 4, dottedLine: true }] : []
  };
}

function formatSpan(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return (h > 0 ? h + ' 小时 ' : '') + m + ' 分钟';
}

// Day 2 跨年零点与 Day 4 17:48 太平山顶日落实时提醒
function liveMoment(day, now) {
  if (!day) return null;
  if (day.id === 'd2') {
    const live = now.liveDayId === 'd2';
    const toMidnight = 24 * 60 - now.minutes;
    if (!live) {
      return {
        kind: 'nye',
        badge: '跨年倒数',
        title: '23:00 许愿流星 · 00:00 维港跨年烟花',
        sub: '提前在下方选好机位，散场沿外围大路步行 15 分钟回酒店',
        canFireworks: true
      };
    }
    const meteorOn = now.minutes >= 23 * 60;
    return {
      kind: 'nye',
      badge: meteorOn ? '🌠 流星时段' : '🎆 跨年倒计时',
      title: meteorOn
        ? '距 2027 零点主烟花还有 ' + formatSpan(toMidnight)
        : '距 2027 维港跨年烟花还有 ' + formatSpan(toMidnight),
      sub: meteorOn ? '每 15 分钟发射四色许愿流星，准备好手机录像！' : '17:30 起尖沙咀分阶段封路，记得提前回酒店添衣充电',
      canFireworks: true
    };
  }
  if (day.id === 'd4') {
    const sunsetMin = 17 * 60 + 48; // 17:48 香港冬季精准日落
    const live = now.liveDayId === 'd4';
    if (!live) {
      return {
        kind: 'sunset',
        badge: '日落时刻',
        title: '1 月 2 日香港日落 17:48 · 蓝调亮灯 17:50–18:15',
        sub: '方案 A 建议 16:00 前坐山顶缆车；方案 B 17:05 乘 H2K 追晚霞',
        canFireworks: false
      };
    }
    const diff = sunsetMin - now.minutes;
    if (diff > 120) {
      return {
        kind: 'sunset',
        badge: '🌅 日落倒计时',
        title: '距 17:48 维港日落还有 ' + formatSpan(diff),
        sub: '悠闲逛完中环古迹，建议 15:40 左右到花园道坐山顶缆车',
        canFireworks: false
      };
    }
    if (diff > 0) {
      return {
        kind: 'sunset',
        badge: '🌅 黄金时刻',
        title: '距 17:48 日落仅剩 ' + formatSpan(diff),
        sub: '抓紧上山走 15 分钟卢吉道占悬崖观景位（或准备乘 17:05 H2K）',
        canFireworks: false
      };
    }
    if (diff >= -35) {
      return {
        kind: 'sunset',
        badge: '🌆 蓝调时刻',
        title: '维港两岸万家灯火正在点亮！',
        sub: '拍完蓝调大片后原路返回凌霄阁，乘 15 路下山接 H2K 飞车',
        canFireworks: false
      };
    }
    return {
      kind: 'sunset',
      badge: '🌃 维港夜色',
      title: '夜色已全亮 · 适合敞篷飞车夜游回尖沙咀',
      sub: 'H2K 抢二层左侧靠窗位，红隧与海旁灯光视野最佳',
      canFireworks: false
    };
  }
  return null;
}

module.exports = { flights, spots, clock, buildDays, nextStop, routeFor, liveMoment };
