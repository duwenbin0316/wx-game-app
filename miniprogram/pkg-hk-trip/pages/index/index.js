const {
  TABS,
  HOTEL_INFO,
  TAXI_CARDS,
  T5_PARKING_LOC,
  PARKING_OPTIONS,
  FOOD_GROUPS,
  HK_QUICK_TIPS,
  PRICE_REFS,
  BUDGET_ITEMS,
  DEFAULT_CHECKLIST
} = require('../../data/trip-data.js');

const { flights, spots: NYE_SPOTS, clock, buildDays, nextStop, routeFor } = require('./plan');
const companion = require('./companion');
const { present, sheetTitles } = require('./presentation');
const HKD_RATE = 0.93;

Page({
  ...companion,
  data: {
    navTop: 48,
    navHeight: 32,
    navBarHeight: 88,
    isScrolled: false,
    canGoBack: true,
    flights,
    tripBadgeText: '',
    liveDayId: '',

    tabs: TABS,
    activeTab: 'overview',
    showMap: false,
    route: null,
    next: null,
    expanded: '',
    sheet: '',
    sheetTitle: '',
    lastDay: '',
    navItems: [
      { id: 'list', label: '行程' },
      { id: 'map', label: '地图' },
      { id: 'wallet', label: '卡包' },
      { id: 'tips', label: '更多' }
    ],
    syncStatus: '',
    canInvite: false,
    hasRoom: false,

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

    // 仅在用户打开工具后显示细节。
    calcDirection: 'hkd2rmb',
    calcInput: '100',
    calcOutput: '93.0',

    lightboxSrc: ''
  },

  onLoad(options) {
    this._initCustomNav();
    const params = options || {};
    this._restoreJourney(params);
    const tab = TABS.some(t => t.id === params.tab) ? params.tab : clock().liveDayId || 'overview';
    this._renderPlan(tab);
  },

  onShow() {
    this._refreshClock();
    this._syncJourney();
    clearInterval(this._poll);
    this._poll = setInterval(() => {
      this._refreshClock();
      this._syncJourney();
    }, 5000);
  },

  onHide() {
    clearInterval(this._poll);
    clearTimeout(this._editTimer);
    if (Object.keys(this._session.pending).length) this._syncJourney();
  },

  onUnload() {
    this._disposed = true;
    clearInterval(this._poll);
    clearTimeout(this._editTimer);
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
    this._coverThreshold = Math.round(245 * windowWidth / 750);
    const pages = getCurrentPages();
    this.setData({
      navTop,
      navHeight,
      navBarHeight: navTop + navHeight + 10,
      canGoBack: pages.length > 1
    });
  },

  onPageScroll(e) {
    const scrolled = e.scrollTop > this._coverThreshold;
    if (scrolled !== this.data.isScrolled) {
      this.setData({ isScrolled: scrolled });
    }
  },

  _renderPlan(activeTab = this.data.activeTab) {
    const state = this._session.state;
    const spot = NYE_SPOTS.find(item => item.id === state.nyeId) || NYE_SPOTS[0];
    const days = present(buildDays(state.day4Mode, state.nyeId, state), state.day4Mode, spot);
    const index = days.findIndex(day => day.id === activeTab);
    const currentDay = days[index >= 0 ? index : 0];
    const checklist = DEFAULT_CHECKLIST.map(item => ({ ...item, done: !!state[item.id] }));
    const now = clock();
    const patch = {
      activeTab,
      lastDay: index >= 0 ? activeTab : this.data.lastDay,
      expanded: activeTab === this.data.activeTab && currentDay.items.some(it => it.id === this.data.expanded)
        ? this.data.expanded : '',
      currentDayIndex: Math.max(index, 0),
      currentDay,
      daysView: days.map(({ id, title, weekday, number, dateLabel, ordinal, photo, doneCount, totalCount }) =>
        ({ id, title, weekday, number, dateLabel, ordinal, photo, doneCount, totalCount })),
      totalStepsDone: days.reduce((total, day) => total + day.doneCount, 0),
      totalStepsAll: days.reduce((total, day) => total + day.totalCount, 0),
      checklist,
      doneCount: checklist.filter(item => item.done).length,
      selectedNyeId: spot.id,
      selectedNyeSpot: spot,
      day4Mode: state.day4Mode,
      parkingNote: state.parkingNote,
      tripBadgeText: now.text,
      liveDayId: now.liveDayId,
      next: nextStop(currentDay, now)
    };
    if (this.data.showMap && index >= 0) {
      const sameDay = activeTab === this.data.activeTab;
      const city = sameDay && this.data.route ? this.data.route.city : 'hkg';
      patch.route = routeFor(currentDay, city);
    } else {
      patch.showMap = false;
    }
    this._clockKey = now.date + ':' + now.minutes;
    this.setData(patch);
  },

  _refreshClock() {
    const now = clock();
    const key = now.date + ':' + now.minutes;
    if (this._clockKey === key) return;
    this._clockKey = key;
    const { liveDayId, activeTab } = this.data;
    if (now.liveDayId && liveDayId !== now.liveDayId && (activeTab === liveDayId || activeTab === 'overview')) {
      this._renderPlan(now.liveDayId);
      return;
    }
    this.setData({ tripBadgeText: now.text, liveDayId: now.liveDayId, next: nextStop(this.data.currentDay, now) });
  },

  onNavItem(event) {
    const id = event.currentTarget.dataset.id;
    const { activeTab, showMap, liveDayId, lastDay } = this.data;
    if (id === 'wallet') return this.onWallet();
    if (id === 'tips') return this._switchTab('tips');
    if (id === 'map') {
      if (activeTab === 'overview' || activeTab === 'tips') {
        this._switchTab(lastDay || liveDayId || 'd1');
      }
      this._setMap(true);
    } else if (showMap) {
      this._setMap(false);
    } else {
      this._switchTab('overview');
    }
  },

  onExpand(event) {
    const id = event.currentTarget.dataset.id;
    if (!this.data.currentDay.items.some(step => step.id === id)) return;
    this.setData({ expanded: this.data.expanded === id ? '' : id });
  },

  onSheet(event) {
    const sheet = event.currentTarget.dataset.sheet;
    if (sheetTitles[sheet]) this.setData({ sheet, sheetTitle: sheetTitles[sheet] });
  },

  onDismiss() {
    this.setData({ sheet: '', sheetTitle: '' });
  },

  onChangeView(event) {
    const showMap = event.currentTarget.dataset.view === 'map';
    this._setMap(showMap);
  },

  _setMap(showMap) {
    this.setData({ showMap, route: showMap ? routeFor(this.data.currentDay, 'hkg') : null });
    wx.pageScrollTo({ scrollTop: 0, duration: 0 });
  },

  onMapCity() {
    const city = this.data.route.city === 'hkg' ? 'xiy' : 'hkg';
    this.setData({ route: routeFor(this.data.currentDay, city) });
  },

  onMarker(event) {
    const id = event.markerId || (event.detail && event.detail.markerId);
    const loc = this.data.route.stops[Number(id) - 1];
    if (loc) this._openLocation(loc);
  },

  onWallet() {
    wx.navigateTo({ url: '/pkg-hk-trip/pages/wallet/index' });
  },

  _haptic() {
    try {
      wx.vibrateShort({ type: 'light' });
    } catch (e) {
      // ignore
    }
  },

  onNavBack() {
    if (this.data.sheet) return this.onDismiss();
    if (this.data.activeTab !== 'overview') return this._switchTab('overview');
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

  _switchTab(id) {
    if (!TABS.some(tab => tab.id === id)) return;
    this._renderPlan(id);
    if (this.data.isScrolled) this.setData({ isScrolled: false });
    if (this.data.sheet) this.onDismiss();
    wx.pageScrollTo({ scrollTop: 0, duration: 0 });
  },

  onToggleStep(e) {
    const id = e.currentTarget.dataset.id;
    if (!this.data.currentDay.items.some(it => it.id === id)) return;
    this._haptic();
    this._editJourney(id, !this._session.state[id]);
  },

  onSelectNyeSpot(e) {
    const id = e.currentTarget.dataset.id;
    if (!NYE_SPOTS.some(s => s.id === id) || id === this.data.selectedNyeId) return;
    this._haptic();
    this._editJourney('nyeId', id);
  },

  onSelectDay4Mode(e) {
    const mode = e.currentTarget.dataset.mode;
    if (!['peakFirst', 'busFirst'].includes(mode) || mode === this.data.day4Mode) return;
    this._haptic();
    this._editJourney('day4Mode', mode);
  },

  onParkingInput(e) {
    this._editJourney('parkingNote', e.detail.value.slice(0, 64));
  },

  onToggleCheck(e) {
    const id = e.currentTarget.dataset.id;
    if (!DEFAULT_CHECKLIST.some(it => it.id === id)) return;
    this._haptic();
    this._editJourney(id, !this._session.state[id]);
  },

  // ── 一键精准 GCJ-02 微信地图导航 ──
  onNavigate(e) {
    this._openLocation(e.currentTarget.dataset.loc);
  },

  _openLocation(loc) {
    if (!loc || !loc.latitude || !loc.longitude) return;
    this._haptic();
    wx.openLocation({
      latitude: Number(loc.latitude),
      longitude: Number(loc.longitude),
      name: loc.name || '目的地',
      address: loc.address || '',
      scale: 17,
      fail: () => wx.showToast({ title: '暂时无法打开地图', icon: 'none' })
    });
  },

  // ── 一键拨打酒店前台电话 ──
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
      sheet: 'taxi', sheetTitle: sheetTitles.taxi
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

  onPreviewPhoto(e) {
    const src = e.currentTarget.dataset.src;
    if (!src) return;
    this.setData({ lightboxSrc: src });
  },

  onCloseLightbox() {
    this.setData({ lightboxSrc: '' });
  },

  noop() {},

  onShareTimeline() {
    return {
      title: '香港跨年 5 天 4 晚双人行攻略',
      query: 'tab=' + this.data.activeTab,
      imageUrl: '/pkg-hk-trip/images/harbour.jpg'
    };
  }
});
