// 只在列表使用短标题，展开后仍可查看完整路线与原始说明。
const dayTitles = {
  d1: '抵港，夜游佐敦',
  d2: '港岛漫游与维港跨年',
  d3: '迪士尼乐园',
  d4: '天星小轮与山顶日落',
  d5: '机场早茶与返程'
};

const stops = {
  'd1-1': '出发去机场', 'd1-2': '机场值机', 'd1-3': '抵港 · 入住酒店', 'd1-4': '佐敦宵夜与庙街',
  'd2-1': '坚尼地城早茶', 'd2-2': '西环海边散步', 'd2-3': '叮叮车去铜锣湾',
  'd2-4': '铜锣湾午餐与逛街', 'd2-5': '返回九龙', 'd2-6': '维港倒数',
  'd3-1': '澳洲牛奶公司', 'd3-2': '搭港铁去乐园', 'd3-3': '灰熊山与迷离大宅',
  'd3-4': '魔雪奇缘世界', 'd3-5': '城堡光影秀',
  'd4-1': '佐敦早茶', 'd4-2': '天星小轮', 'd4-3': '中环散步',
  'd4-4': '山顶缆车', 'd4-5': '卢吉道日落', 'd4-6': '敞篷巴士夜游',
  'd4-4b': '敞篷巴士看晚霞', 'd4-5b': '前往太平山顶', 'd4-6b': '卢吉道夜景与晚餐',
  'd5-1': '退房，前往九龙站', 'd5-2': '市区预办登机', 'd5-3': '机场早茶', 'd5-4': '乘机返程'
};

const sheetTitles = {
  hotel: '住宿', flights: '往返航班', prep: '行前清单', parking: '机场停车',
  food: '附近美食', notes: '出行提示', budget: '双人预算', taxi: '打车卡',
  calc: '汇率换算', brief: '今日提示', nye: '跨年观赏位', order: '傍晚路线'
};

function concise(text) {
  return (text || '').replace(/^[^\u4e00-\u9fa5a-zA-Z0-9]+/, '').trim();
}

function present(days, mode, spot) {
  return days.map((day, index) => {
    const [date, weekday] = day.date.split(' ');
    const title = day.id === 'd4' && mode === 'busFirst' ? '落日巴士与山顶夜景' : dayTitles[day.id];
    const items = day.items.map(it => ({
      ...it,
      shortTitle: it.id === 'd2-6' ? '跨年 · ' + spot.name.split(/[ ·/]/)[0] : stops[it.id] || it.title,
      hints: (it.chips || []).map(concise).filter(Boolean)
    }));
    return { ...day, items, title, weekday, number: date.split('.')[1], dateLabel: date.replace('.', ' / '), ordinal: '0' + (index + 1) };
  });
}

module.exports = { present, sheetTitles };
