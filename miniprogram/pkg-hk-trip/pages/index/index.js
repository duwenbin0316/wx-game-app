const {
  TABS,
  HOTEL_INFO,
  TAXI_CARDS,
  T5_PARKING_LOC,
  NYE_SPOTS,
  DAY4_EVENING,
  DAYS,
  PARKING_OPTIONS,
  FOOD_GROUPS,
  HK_QUICK_TIPS,
  PRICE_REFS,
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

    hotelInfo: HOTEL_INFO,
    taxiCards: TAXI_CARDS,
    activeTaxiId: 'hotel',
    activeTaxiCard: TAXI_CARDS[0],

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
    hkQuickTips: HK_QUICK_TIPS,
    priceRefs: PRICE_REFS,
    budgetItems: BUDGET_ITEMS,

    checklist: DEFAULT_CHECKLIST,
    doneCount: 0,
    totalStepsDone: 0,
    totalStepsAll: 0,

    // 弹层：多目的地打车卡 / 双向汇率算盘 / 全屏看图灯箱
    showTaxiModal: false,
    showCalcModal: false,
    calcDirection: 'hkd2rmb',
    calcInput: '100',
    calcOutput: '93.0',

    lightboxSrc: '',
    lightboxCaption: ''
  },

  onLoad(options) {
    this._scrollTopNow = 0;
    this._initCustomNav();
    this._loadState(options || {});
  },

  _initCustomNav() {
    let navTop = 48;
    let navHeight = 32;
    let windowWidth = 375;
    try {
      const sys = wx.getSystemInfoSync();
      if (sys && sys.windowWidth) {
        windowWidth = sys.windowWidth;
      }
      const rect = wx.getMenuButtonBoundingClientRect();
      if (rect && rect.top > 0) {
        navTop = rect.top;
        navHeight = rect.height;
      }
    } catch (e) {
      // fallback defaults
    }
    this._heroCollapseScrollPx = Math.max(120, Math.round((500 * windowWidth) / 750 - (navTop + navHeight + 10)));
    const pages = getCurrentPages();
    this.setData({
      navTop,
      navHeight,
      navBarHeight: navTop + navHeight + 10,
      canGoBack: pages.length > 1
    });
  },

  onPageScroll(e) {
    this._scrollTopNow = e.scrollTop;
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

    // 支持从分享卡片 URL 同步对方的方案选择（nye / d4 / park / checks）
    let syncedFromShare = false;
    let selectedNyeId = NYE_SPOTS.some(s => s.id === savedPrefs.nyeId) ? savedPrefs.nyeId : 'harbour';
    if (options.nye && NYE_SPOTS.some(s => s.id === options.nye) && options.nye !== selectedNyeId) {
      selectedNyeId = options.nye;
      syncedFromShare = true;
    }

    let day4Mode = savedPrefs.day4Mode === 'busFirst' ? 'busFirst' : 'peakFirst';
    if (options.d4 && (options.d4 === 'busFirst' || options.d4 === 'peakFirst') && options.d4 !== day4Mode) {
      day4Mode = options.d4;
      syncedFromShare = true;
    }

    let parkingNote = typeof savedPrefs.parkingNote === 'string' ? savedPrefs.parkingNote : '';
    if (options.park) {
      const decodedPark = decodeURIComponent(options.park);
      if (decodedPark && decodedPark !== parkingNote) {
        parkingNote = decodedPark;
        syncedFromShare = true;
      }
    }

    if (options.chk) {
      const ids = options.chk.split(',').filter(Boolean);
      ids.forEach(cid => {
        if (!savedChecklist[cid]) {
          savedChecklist[cid] = true;
          syncedFromShare = true;
        }
      });
      wx.setStorageSync(STORAGE_CHECKLIST, savedChecklist);
    }

    if (syncedFromShare) {
      this._savePrefs({ nyeId: selectedNyeId, day4Mode, parkingNote });
    }

    const checklist = DEFAULT_CHECKLIST.map(item => ({
      ...item,
      done: typeof savedChecklist[item.id] === 'boolean' ? savedChecklist[item.id] : false
    }));
    const doneCount = checklist.filter(item => item.done).length;

    const banner = computeTripBanner();
    const initTab = options.tab && TABS.some(t => t.id === options.tab)
      ? options.tab
      : (banner.liveDayId || 'overview');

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

    if (syncedFromShare) {
      setTimeout(() => {
        wx.showToast({ title: '已同步分享方案', icon: 'none' });
      }, 300);
    }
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
      // ignore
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
    const patch = { activeTab: id };
    if (dayIdx >= 0) {
      patch.currentDay = this.data.daysView[dayIdx];
      patch.currentDayIndex = dayIdx;
    }
    this.setData(patch);

    // 若用户已经向下滚动越过封面，则切换 Tab 时停留在吸顶导航栏正下方，不突兀弹回最顶封面
    const targetTop = this._scrollTopNow > this._heroCollapseScrollPx
      ? this._heroCollapseScrollPx
      : 0;
    if (Math.abs(this._scrollTopNow - targetTop) > 16) {
      wx.pageScrollTo({ scrollTop: targetTop, duration: 160 });
    }
  },

  // ── 行程节点打卡 ──
  onToggleStep(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    this._haptic();
    this._doneStepsMap[id] = !this._doneStepsMap[id];
    wx.setStorageSync(STORAGE_STEPS, this._doneStepsMap);
    this._rebuildDays(this.data.activeTab);
  },

  // ── 12.31 跨年机位切换 ──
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

  // ── Day 4 落日顺序切换 ──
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

  // ── 一键精准 GCJ-02 微信地图导航 ──
  onNavigate(e) {
    const loc = e.currentTarget.dataset.loc;
    if (!loc || !loc.latitude || !loc.longitude) return;
    this._haptic();
    wx.openLocation({
      latitude: Number(loc.latitude),
      longitude: Number(loc.longitude),
      name: loc.name || '目的地',
      address: loc.address || '',
      scale: 17
    });
  },

  // ── 一键拨打龙堡国际前台电话 ──
  onCallHotel() {
    this._haptic();
    wx.makePhoneCall({
      phoneNumber: HOTEL_INFO.phone,
      fail: () => {}
    });
  },

  // ── 多目的地繁体打车卡 ──
  onOpenTaxiCard(e) {
    const id = (e && e.currentTarget && e.currentTarget.dataset && e.currentTarget.dataset.id) || 'hotel';
    const card = TAXI_CARDS.find(c => c.id === id) || TAXI_CARDS[0];
    this._haptic();
    this.setData({
      activeTaxiId: card.id,
      activeTaxiCard: card,
      showTaxiModal: true
    });
  },

  onSelectTaxiDest(e) {
    const id = e.currentTarget.dataset.id;
    const card = TAXI_CARDS.find(c => c.id === id) || TAXI_CARDS[0];
    this._haptic();
    this.setData({
      activeTaxiId: card.id,
      activeTaxiCard: card
    });
  },

  onCloseTaxiCard() {
    this.setData({ showTaxiModal: false });
  },

  onCopyText(e) {
    const text = e.currentTarget.dataset.text;
    const tip = e.currentTarget.dataset.tip || '已复制';
    if (!text) return;
    this._haptic();
    wx.setClipboardData({
      data: text,
      success: () => {
        wx.showToast({ title: tip, icon: 'success' });
      }
    });
  },

  // ── 双向港币 ⇄ 人民币随手算 ──
  onOpenCalcModal() {
    this._haptic();
    this.setData({ showCalcModal: true });
  },

  onCloseCalcModal() {
    this.setData({ showCalcModal: false });
  },

  onSwapCalcDir() {
    this._haptic();
    const nextDir = this.data.calcDirection === 'hkd2rmb' ? 'rmb2hkd' : 'hkd2rmb';
    this.setData({ calcDirection: nextDir });
    this._recomputeCalc(this.data.calcInput, nextDir);
  },

  onCalcInput(e) {
    this._recomputeCalc(e.detail.value, this.data.calcDirection);
  },

  onCalcPreset(e) {
    const val = e.currentTarget.dataset.val;
    this._haptic();
    this.setData({ calcDirection: 'hkd2rmb' });
    this._recomputeCalc(val, 'hkd2rmb');
  },

  _recomputeCalc(raw, dir) {
    const num = parseFloat(raw);
    let out = '0.0';
    if (Number.isFinite(num) && num >= 0) {
      out = dir === 'hkd2rmb'
        ? (num * HKD_RATE).toFixed(1)
        : (num / HKD_RATE).toFixed(1);
    }
    this.setData({
      calcInput: raw,
      calcOutput: out
    });
  },

  // ── 全屏离线看图灯箱（支持双指缩放） ──
  onPreviewPhoto(e) {
    const src = e.currentTarget.dataset.src;
    const caption = e.currentTarget.dataset.caption || '';
    if (!src) return;
    this._haptic();
    this.setData({
      lightboxSrc: src,
      lightboxCaption: caption
    });
  },

  onCloseLightbox() {
    this.setData({
      lightboxSrc: '',
      lightboxCaption: ''
    });
  },

  noop() {},

  onShareAppMessage() {
    const checkedIds = this.data.checklist
      .filter(it => it.done)
      .map(it => it.id)
      .join(',');
    const params = [
      `tab=${this.data.activeTab}`,
      `nye=${this.data.selectedNyeId}`,
      `d4=${this.data.day4Mode}`
    ];
    if (this.data.parkingNote) {
      params.push(`park=${encodeURIComponent(this.data.parkingNote)}`);
    }
    if (checkedIds) {
      params.push(`chk=${checkedIds}`);
    }
    return {
      title: '香港跨年 5 天 4 晚双人行攻略（含路线导航 & 打车卡）',
      path: `/pkg-hk-trip/pages/index/index?${params.join('&')}`,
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
