const {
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
} = require('../../data/trip-data.js');

const STORAGE_CHECKLIST = 'hk_trip_checklist_v1';
const STORAGE_STEPS = 'hk_trip_steps_v1';
const STORAGE_PREFS = 'hk_trip_prefs_v1';
const HKD_RATE = 0.93;

function computeTripBanner() {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const start = new Date(2026, 11, 30).getTime();
  const end = new Date(2027, 0, 3).getTime();
  const dayMs = 24 * 3600 * 1000;

  if (today < start) {
    const left = Math.round((start - today) / dayMs);
    return { text: `距出发还有 ${left} 天`, liveDayId: '' };
  }
  if (today <= end) {
    const idx = Math.round((today - start) / dayMs);
    return { text: `正在香港 · Day ${idx + 1}`, liveDayId: `d${idx + 1}` };
  }
  return { text: '2026.12.30 – 2027.01.03', liveDayId: '' };
}

Page({
  data: {
    navTop: 48,
    navHeight: 32,
    navBarHeight: 88,
    isScrolled: false,
    canGoBack: true,
    tripBadgeText: '2026.12.30 – 2027.01.03',
    liveDayId: '',

    tabs: TABS,
    activeTab: 'overview',
    tabScrollInto: 'tab-overview',

    hotelInfo: HOTEL_INFO,
    t5ParkingLoc: T5_PARKING_LOC,
    daysView: [],
    currentDay: null,
    currentDayIndex: 0,

    nyeSpots: NYE_SPOTS,
    selectedNyeId: 'harbour',
    selectedNyeSpot: NYE_SPOTS[0],

    day4Mode: 'peakFirst',
    parkingNote: '',

    parkingOptions: PARKING_OPTIONS,
    foodGroups: FOOD_GROUPS,
    budgetItems: BUDGET_ITEMS,

    checklist: DEFAULT_CHECKLIST,
    doneCount: 0,
    totalStepsDone: 0,
    totalStepsAll: 0,

    // 快捷弹层：酒店打车卡 / 汇率随手算
    showTaxiModal: false,
    showCalcModal: false,
    calcHkd: '100',
    calcRmb: '93.0',
    calcPresets: ['50', '100', '200', '500', '1000']
  },

  onLoad(options) {
    this._initCustomNav();
    this._loadState(options);
  },

  _initCustomNav() {
    let navTop = 48;
    let navHeight = 32;
    try {
      const rect = wx.getMenuButtonBoundingClientRect();
      if (rect && rect.top > 0) {
        navTop = rect.top;
        navHeight = rect.height;
      }
    } catch (e) {
      // keep safe defaults
    }
    const pages = getCurrentPages();
    this.setData({
      navTop,
      navHeight,
      navBarHeight: navTop + navHeight + 10,
      canGoBack: pages.length > 1
    });
  },

  onPageScroll(e) {
    const scrolled = e.scrollTop > 140;
    if (scrolled !== this.data.isScrolled) {
      this.setData({ isScrolled: scrolled });
    }
  },

  _loadState(options) {
    const savedChecklist = wx.getStorageSync(STORAGE_CHECKLIST) || {};
    const savedSteps = wx.getStorageSync(STORAGE_STEPS) || {};
    const savedPrefs = wx.getStorageSync(STORAGE_PREFS) || {};

    this._doneStepsMap = savedSteps;

    const checklist = DEFAULT_CHECKLIST.map(item => ({
      ...item,
      done: typeof savedChecklist[item.id] === 'boolean' ? savedChecklist[item.id] : false
    }));
    const doneCount = checklist.filter(item => item.done).length;

    const selectedNyeId = NYE_SPOTS.some(s => s.id === savedPrefs.nyeId)
      ? savedPrefs.nyeId
      : 'harbour';
    const day4Mode = savedPrefs.day4Mode === 'busFirst' ? 'busFirst' : 'peakFirst';
    const parkingNote = typeof savedPrefs.parkingNote === 'string' ? savedPrefs.parkingNote : '';

    const banner = computeTripBanner();
    const initTab = options && options.tab && TABS.some(t => t.id === options.tab)
      ? options.tab
      : 'overview';

    this.setData({
      checklist,
      doneCount,
      selectedNyeId,
      selectedNyeSpot: NYE_SPOTS.find(s => s.id === selectedNyeId) || NYE_SPOTS[0],
      day4Mode,
      parkingNote,
      tripBadgeText: banner.text,
      liveDayId: banner.liveDayId
    });

    this._rebuildDays(initTab);
  },

  _rebuildDays(targetTab) {
    const mode = this.data.day4Mode;
    const stepsMap = this._doneStepsMap || {};
    let totalStepsDone = 0;
    let totalStepsAll = 0;

    const daysView = DAYS.map(day => {
      const rawItems = day.id === 'd4'
        ? day.items.concat(DAY4_EVENING[mode])
        : day.items;
      const items = rawItems.map(it => ({
        ...it,
        done: !!stepsMap[it.id]
      }));
      const done = items.filter(it => it.done).length;
      const total = items.length;
      const percent = total > 0 ? Math.round((done / total) * 100) : 0;
      totalStepsDone += done;
      totalStepsAll += total;
      return {
        ...day,
        items,
        doneCount: done,
        totalCount: total,
        percent
      };
    });

    const activeTab = targetTab || this.data.activeTab;
    const dayIdx = daysView.findIndex(d => d.id === activeTab);
    const resolvedIdx = dayIdx >= 0 ? dayIdx : this.data.currentDayIndex;

    this.setData({
      daysView,
      activeTab,
      tabScrollInto: `tab-${activeTab}`,
      currentDay: daysView[resolvedIdx] || daysView[0],
      currentDayIndex: resolvedIdx >= 0 ? resolvedIdx : 0,
      totalStepsDone,
      totalStepsAll
    });
  },

  _savePrefs(partial) {
    const prev = wx.getStorageSync(STORAGE_PREFS) || {};
    wx.setStorageSync(STORAGE_PREFS, { ...prev, ...partial });
  },

  _haptic() {
    try {
      wx.vibrateShort({ type: 'light' });
    } catch (e) {
      // ignore on unsupported devices
    }
  },

  onNavBack() {
    if (this.data.canGoBack) {
      wx.navigateBack();
    } else {
      wx.reLaunch({ url: '/pages/home/index' });
    }
  },

  onSelectTab(e) {
    const id = e.currentTarget.dataset.id;
    if (!id || id === this.data.activeTab) return;
    this._haptic();
    this._switchTab(id);
  },

  onOpenDay(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    this._haptic();
    this._switchTab(id);
  },

  onPrevDay() {
    const idx = this.data.currentDayIndex;
    if (idx > 0) {
      this._haptic();
      this._switchTab(this.data.daysView[idx - 1].id);
    }
  },

  onNextDay() {
    const idx = this.data.currentDayIndex;
    this._haptic();
    if (idx < this.data.daysView.length - 1) {
      this._switchTab(this.data.daysView[idx + 1].id);
    } else {
      this._switchTab('tips');
    }
  },

  _switchTab(id) {
    const dayIdx = this.data.daysView.findIndex(d => d.id === id);
    const patch = {
      activeTab: id,
      tabScrollInto: `tab-${id}`
    };
    if (dayIdx >= 0) {
      patch.currentDay = this.data.daysView[dayIdx];
      patch.currentDayIndex = dayIdx;
    }
    this.setData(patch);
    wx.pageScrollTo({ scrollTop: 0, duration: 180 });
  },

  // ── 行程步骤打卡 ──
  onToggleStep(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    this._haptic();
    this._doneStepsMap[id] = !this._doneStepsMap[id];
    wx.setStorageSync(STORAGE_STEPS, this._doneStepsMap);
    this._rebuildDays(this.data.activeTab);
  },

  // ── 12.31 烟花观赏位切换 ──
  onSelectNyeSpot(e) {
    const id = e.currentTarget.dataset.id;
    if (!id || id === this.data.selectedNyeId) return;
    this._haptic();
    const spot = NYE_SPOTS.find(s => s.id === id) || NYE_SPOTS[0];
    this._savePrefs({ nyeId: id });
    this.setData({
      selectedNyeId: id,
      selectedNyeSpot: spot
    });
  },

  // ── Day 4 落日动线切换 ──
  onSelectDay4Mode(e) {
    const mode = e.currentTarget.dataset.mode;
    if (!mode || mode === this.data.day4Mode) return;
    this._haptic();
    this._savePrefs({ day4Mode: mode });
    this.setData({ day4Mode: mode });
    this._rebuildDays(this.data.activeTab);
  },

  // ── 西安 T5 停车位号备忘 ──
  onParkingInput(e) {
    const val = e.detail.value;
    this._savePrefs({ parkingNote: val });
    this.setData({ parkingNote: val });
  },

  // ── 行前清单勾选 ──
  onToggleCheck(e) {
    const id = e.currentTarget.dataset.id;
    this._haptic();
    const checklist = this.data.checklist.map(item => (
      item.id === id ? { ...item, done: !item.done } : item
    ));
    const doneCount = checklist.filter(item => item.done).length;
    const map = {};
    checklist.forEach(item => {
      map[item.id] = item.done;
    });
    wx.setStorageSync(STORAGE_CHECKLIST, map);
    this.setData({ checklist, doneCount });
  },

  // ── 一键调用微信地图导航 ──
  onNavigate(e) {
    const loc = e.currentTarget.dataset.loc;
    if (!loc || !loc.latitude || !loc.longitude) return;
    this._haptic();
    wx.openLocation({
      latitude: Number(loc.latitude),
      longitude: Number(loc.longitude),
      name: loc.name || '目的地',
      address: loc.address || '',
      scale: 16
    });
  },

  // ── 酒店繁体打车卡 ──
  onOpenTaxiCard() {
    this._haptic();
    this.setData({ showTaxiModal: true });
  },

  onCloseTaxiCard() {
    this.setData({ showTaxiModal: false });
  },

  onCopyText(e) {
    const text = e.currentTarget.dataset.text;
    if (!text) return;
    wx.setClipboardData({
      data: text,
      success: () => {
        wx.showToast({ title: '已复制地址', icon: 'success' });
      }
    });
  },

  // ── 港币 ⇄ 人民币随手算 ──
  onOpenCalcModal() {
    this._haptic();
    this.setData({ showCalcModal: true });
  },

  onCloseCalcModal() {
    this.setData({ showCalcModal: false });
  },

  onCalcInput(e) {
    const raw = e.detail.value;
    this._updateCalc(raw);
  },

  onCalcPreset(e) {
    const val = e.currentTarget.dataset.val;
    this._haptic();
    this._updateCalc(val);
  },

  _updateCalc(raw) {
    const num = parseFloat(raw);
    const rmb = Number.isFinite(num) && num >= 0 ? (num * HKD_RATE).toFixed(1) : '0.0';
    this.setData({
      calcHkd: raw,
      calcRmb: rmb
    });
  },

  noop() {},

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
