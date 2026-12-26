const {
  TABS,
  HOTEL_INFO,
  TAXI_CARDS,
  T5_PARKING_LOC,
  PARKING_OPTIONS,
  FOOD_GROUPS,
  HK_QUICK_TIPS,
  CANTONESE_ORDER,
  PRICE_REFS,
  BUDGET_ITEMS,
  DEFAULT_CHECKLIST
} = require('../../data/trip-data.js');

const { flights, spots: NYE_SPOTS, clock, buildDays, nextStop, routeFor, liveMoment } = require('./plan');
const companion = require('./companion');
const { photoCredits, coverFor, stageCover, resolveCover, panorama, markersFor } = require('./overview');
const { createShow } = require('./fireworks');
const { createMusic } = require('./music');
const HKD_RATE = 0.93;

Page({
  ...companion,
  data: {
    navTop: 48,
    navHeight: 32,
    navBarHeight: 88,
    isScrolled: false,
    musicState: 'off',
    canGoBack: true,
    flights,
    tripBadgeText: '',
    liveDayId: '',
    cover: coverFor(),
    coverLayers: [],
    atlas: null,
    atlasFull: false,

    tabs: TABS,
    activeTab: 'overview',
    route: null,
    next: null,
    moment: null,
    syncStatus: '',
    syncIssue: false,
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
    cantoneseOrder: CANTONESE_ORDER,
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
    lightboxCredit: null,
    lightboxCaption: '',
    showFireworks: false
  },

  onLoad(options) {
    this._coverId = 0;
    this._scrollTopNow = 0;
    this._initCustomNav();
    const params = options || {};
    this._restoreJourney(params);
    if (wx.onNetworkStatusChange && wx.offNetworkStatusChange) {
      this._onNetworkChange = ({ isConnected }) => {
        if (isConnected && this._visible) this._syncJourney();
      };
      wx.onNetworkStatusChange(this._onNetworkChange);
    }
    const tab = TABS.some(t => t.id === params.tab) ? params.tab : clock().liveDayId || 'overview';
    this._renderPlan(tab);
  },

  onShow() {
    this._visible = true;
    if (this._music) this._music.show();
    this._refreshClock();
    this._syncJourney();
    clearInterval(this._poll);
    this._poll = setInterval(() => {
      this._refreshClock();
      this._syncJourney();
    }, 5000);
  },

  onHide() {
    this._visible = false;
    if (this._music) this._music.hide();
    this._stopFireworks();
    clearInterval(this._poll);
    clearTimeout(this._editTimer);
    if (Object.keys(this._session.pending).length) this._syncJourney();
  },

  onUnload() {
    if (this._music) this._music.destroy();
    this._disposed = true;
    if (this._onNetworkChange) wx.offNetworkStatusChange(this._onNetworkChange);
    this._stopFireworks();
    clearInterval(this._poll);
    clearTimeout(this._editTimer);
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
      // fallback defaults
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
    this._scrollTopNow = e.scrollTop;
    const scrolled = e.scrollTop > 140;
    if (scrolled !== this.data.isScrolled) {
      this.setData({ isScrolled: scrolled });
    }
  },

  _renderPlan(activeTab = this.data.activeTab) {
    const state = this._session.state;
    const days = buildDays(state.day4Mode, state.nyeId, state);
    const index = days.findIndex(day => day.id === activeTab);
    const currentDay = days[index >= 0 ? index : 0];
    const checklist = DEFAULT_CHECKLIST.map(item => ({ ...item, done: !!state[item.id] }));
    const now = clock();
    const spot = NYE_SPOTS.find(item => item.id === state.nyeId) || NYE_SPOTS[0];
    const patch = {
      activeTab,
      cover: coverFor(index >= 0 ? currentDay : null, state.day4Mode),
      currentDayIndex: Math.max(index, 0),
      currentDay,
      daysView: days.map(({ items, ...summary }) => summary),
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
      next: nextStop(currentDay, now),
      moment: liveMoment(currentDay, now)
    };
    // 只保留上一次已加载的底图和这次要显示的图。打卡或同步时不重播动画。
    const layers = this.data.coverLayers;
    if (!layers.length || patch.cover.photo !== this.data.cover.photo) {
      patch.coverLayers = stageCover(layers, patch.cover, ++this._coverId);
    }

    // 避免同步打卡等无关操作打断地图缩放、拖动或卡片选择。
    const atlasKey = spot.id + ':' + state.day4Mode;
    if (activeTab === 'overview' && this._atlasKey !== atlasKey) {
      const old = this.data.atlas;
      patch.atlas = panorama(days, spot, now.liveDayId, old && old.stops[old.selected]);
      this._atlasKey = atlasKey;
    }
    if (activeTab !== 'overview') patch.atlasFull = false;
    if (index < 0) {
      patch.route = null;
    } else if (activeTab !== this.data.activeTab || !this.data.route ||
      (activeTab === 'd2' && spot.id !== this.data.selectedNyeId) ||
      (activeTab === 'd4' && state.day4Mode !== this.data.day4Mode)) {
      patch.route = routeFor(currentDay);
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
    this.setData({
      tripBadgeText: now.text,
      liveDayId: now.liveDayId,
      next: nextStop(this.data.currentDay, now),
      moment: liveMoment(this.data.currentDay, now)
    });
  },

  onAtlasPin(event) {
    const id = event.markerId || (event.detail && event.detail.markerId);
    this._selectAtlasStop(Number(id) - 1);
  },

  onAtlasSwipe(event) {
    // 程序切换 current 时也会触发 change，忽略它，避免快速点击时回弹。
    if (event.detail.source === 'touch') this._selectAtlasStop(event.detail.current);
  },

  _selectAtlasStop(index) {
    const atlas = this.data.atlas;
    if (!atlas || !atlas.stops[index] || index === atlas.selected) return;
    this.setData({
      'atlas.selected': index,
      'atlas.markers': markersFor(atlas.stops, index)
    });
  },

  onAtlasReset() {
    this._fitMap('journey-map', this.data.atlas);
  },

  onRouteReset() {
    this._fitMap('day-map', this.data.route);
  },

  _fitMap(id, view) {
    if (!view || !wx.createMapContext) return;
    const map = wx.createMapContext(id, this);
    if (map && map.includePoints) {
      map.includePoints({ points: view.bounds, padding: [22, 16, 22, 16] });
    }
  },

  onAtlasSize() {
    this.setData({ atlasFull: !this.data.atlasFull }, () => {
      wx.nextTick(() => {
        if (this.data.activeTab === 'overview') this.onAtlasReset();
      });
    });
  },

  onMapCity() {
    if (!this.data.route || !this.data.route.crossCity) return;
    const city = this.data.route.city === 'hkg' ? 'xiy' : 'hkg';
    this.setData({ route: routeFor(this.data.currentDay, city) });
  },

  onMarker(event) {
    if (!this.data.route) return;
    const id = event.markerId || (event.detail && event.detail.markerId);
    const loc = this.data.route.stops[Number(id) - 1];
    if (loc) this._openLocation(loc);
  },

  onMusic(e) {
    try {
      if (!this._music) {
        this._music = createMusic(wx, musicState => this.setData({ musicState }));
      }
      if (e.type === 'longpress') this._music.menu();
      else this._music.toggle();
    } catch (error) {
      wx.showToast({ title: '音乐暂时不可用', icon: 'none' });
    }
  },

  onOpenFilm() {
    if (this._music) this._music.pause();
    wx.navigateTo({
      url: '/pkg-hk-film/pages/player/index',
      fail: () => wx.showToast({ title: '视频加载失败，请重试', icon: 'none' })
    });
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
    if (this.data.atlasFull) return this.onAtlasSize();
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
    if (!TABS.some(tab => tab.id === id)) return;
    this._renderPlan(id);

    // 日期改变时带出对应封面，地图跳转和上下天切换使用同一行为。
    if (this._scrollTopNow > 0) wx.pageScrollTo({ scrollTop: 0, duration: 180 });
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
  onCoverLoad(e) {
    this._resolveCover(e, true);
  },

  onCoverError(e) {
    this._resolveCover(e, false);
  },

  _resolveCover(e, success) {
    if (this._disposed) return;
    const layers = this.data.coverLayers;
    const updated = resolveCover(layers, Number(e.currentTarget.dataset.id), success);
    if (updated !== layers) this.setData({ coverLayers: updated });
  },

  onPreviewCover() {
    const current = this.data.coverLayers.slice().reverse().find(layer => layer.ready);
    if (current) this._showPhoto(current.photo, current.caption);
  },

  onPreviewPhoto(e) {
    const src = e.currentTarget.dataset.src;
    const caption = e.currentTarget.dataset.caption || '';
    this._showPhoto(src, caption);
  },

  _showPhoto(src, caption) {
    if (!src) return;
    this._haptic();
    this.setData({
      lightboxSrc: src,
      lightboxCredit: photoCredits[src] || null,
      lightboxCaption: caption
    });
  },

  onCloseLightbox() {
    this.setData({
      lightboxSrc: '',
      lightboxCredit: null,
      lightboxCaption: ''
    });
  },

  // ── 2027 维港跨年烟花 Canvas 2D 互动彩蛋 ──
  onOpenFireworks() {
    this._haptic();
    this.setData({ showFireworks: true }, () => {
      wx.nextTick(() => {
        if (this._disposed || !this.data.showFireworks) return;
        const dpr = wx.getSystemInfoSync().pixelRatio || 2;
        wx.createSelectorQuery()
          .select('#nye-canvas')
          .fields({ node: true, size: true })
          .exec(res => {
            if (!res || !res[0] || !res[0].node || this._disposed || !this.data.showFireworks) return;
            this._stopFireworks();
            this._fireworksShow = createShow(res[0].node, res[0].width, res[0].height, dpr);
          });
      });
    });
  },

  onTapFireworksSky(e) {
    if (!this._fireworksShow) return;
    this._haptic();
    const x = e.detail && typeof e.detail.x === 'number' ? e.detail.x : 180;
    const y = e.detail && typeof e.detail.y === 'number' ? e.detail.y : 200;
    this._fireworksShow.launchAt(x, y);
  },

  onCloseFireworks() {
    this._stopFireworks();
    this.setData({ showFireworks: false });
  },

  _stopFireworks() {
    if (this._fireworksShow) {
      this._fireworksShow.stop();
      this._fireworksShow = null;
    }
  },

  noop() {},

  onShareTimeline() {
    return {
      title: '香港跨年 5 天 4 晚双人行攻略',
      query: 'tab=' + this.data.activeTab,
      imageUrl: coverFor().photo
    };
  }
});
