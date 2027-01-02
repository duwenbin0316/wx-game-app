const KEY = 'hk_trip_exchange_v1';
const REFRESH_MS = 30 * 60 * 1000;
// 首次离线也能换算。中行当日折算价为 100 港币兑 85.42 元，展示原始发布日期。
const OFFLINE = { date: '2027-01-02', rate: '0.854200', source: 'BOC' };
const SCALE = 1000000;

function normalize(value, isRate = false) {
  let text = String(value).trim().replace(/[０-９]/g, digit => String(digit.charCodeAt(0) - 65296))
    .replace(/，/g, ',').replace(/．/g, '.');
  // 严格区分千位分组和逗号小数键，不能像 parseFloat 那样只读取逗号前面的部分。
  if (isRate && /^\d*,\d*$/.test(text)) text = text.replace(',', '.');
  else if (/^[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/.test(text)) text = text.replace(/,/g, '');
  else if (/^\d*,\d{0,2}$/.test(text)) text = text.replace(',', '.');
  return text.replace(/^\./, '0.');
}

function validRate(rate) {
  return typeof rate === 'string' && /^\d(\.\d{1,6})?$/.test(rate) && +rate > 0.1 && +rate < 5;
}

function conversion(input, direction, rate) {
  if (!input) return { calcOutput: '—', calcError: '' };
  if (!/^\d{1,7}(\.\d{0,2})?$/.test(input)) {
    return { calcOutput: '—', calcError: '请输入有效金额，整数最多 7 位，小数最多 2 位' };
  }
  // 金额用分，汇率用百万分之一。乘积在安全整数范围内，仅对最终结果四舍五入。
  const cents = Math.round(Number(input) * 100);
  const scaled = Math.round(Number(rate) * SCALE);
  const [multiply, divide] = direction === 'hkd2rmb' ? [scaled, SCALE] : [SCALE, scaled];
  const result = Math.floor((cents * multiply + Math.floor(divide / 2)) / divide);
  return { calcOutput: (result / 100).toFixed(2), calcError: '' };
}

function validQuote(quote) {
  if (!quote || !['BOC', 'ECB'].includes(quote.source) || !validRate(quote.rate)) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(quote.date)) return false;
  const time = Date.parse(quote.date);
  return time <= Date.now() + 8 * 3600000 && new Date(time).toISOString().slice(0, 10) === quote.date;
}

function restore() {
  let saved;
  try { saved = wx.getStorageSync(KEY); } catch (error) {}
  const useSaved = saved && validQuote(saved.quote) && saved.quote.date >= OFFLINE.date;
  return {
    quote: useSaved ? saved.quote : OFFLINE,
    checkedAt: useSaved ? Number(saved.checkedAt) || 0 : 0,
    manual: saved && validRate(saved.manual) ? saved.manual : ''
  };
}

function persist(settings, notify) {
  try {
    wx.setStorageSync(KEY, settings);
  } catch (error) {
    if (notify) wx.showToast({ title: '本次已生效，未能保存设置', icon: 'none' });
  }
}

const data = {
  showCalcModal: false,
  calcDirection: 'hkd2rmb',
  calcInput: '100',
  calcOutput: '',
  calcError: '',
  rateEditing: false,
  rateBusy: false,
  rateDraft: '',
  rateError: '',
  rateManual: false,
  rateSource: '',
  rateLabel: '',
  yuanPresets: ['10', '20', '50', '100', '200', '500', '1000', '2000']
};

const actions = {
  onOpenCalcModal() {
    this._haptic();
    if (!this._fx) this._fx = restore();
    this._showConversion({ showCalcModal: true, rateEditing: false });
    const age = Date.now() - this._fx.checkedAt;
    if (!this._fx.manual && (age < 0 || age >= REFRESH_MS)) this.onRefreshRate();
  },

  onCloseCalcModal() {
    this.setData({ showCalcModal: false, rateEditing: false });
  },

  _showConversion(patch = {}) {
    const { quote, manual } = this._fx;
    const rate = manual || quote.rate;
    const { calcInput = this.data.calcInput, calcDirection = this.data.calcDirection } = patch;
    const rateLabel = calcDirection === 'hkd2rmb'
      ? '1 港币 ≈ ' + rate + ' 人民币'
      : '1 人民币 ≈ ' + (1 / +rate).toFixed(6) + ' 港币';
    let rateSource = (quote.source === 'BOC' ? '中行折算价' : '欧洲央行') + ' · ' + quote.date;
    if (this._fxOffline) rateSource += ' · 离线参考';
    this.setData({
      ...patch, rateLabel, rateManual: !!manual, rateSource: manual ? '手动汇率 · 仅本机' : rateSource,
      ...conversion(calcInput, calcDirection, rate)
    });
  },

  async onRefreshRate() {
    if (this.data.rateBusy) return;
    if (this._fx.manual) {
      this._fx.manual = '';
      persist(this._fx, true);
    }
    this._showConversion({ rateBusy: true, rateEditing: false });
    try {
      const { result } = await wx.cloud.callFunction({
        name: 'quickstartFunctions', data: { type: 'hkExchangeRate' }
      });
      if (!result || !result.success || !validQuote(result.data) || result.data.date < this._fx.quote.date) {
        throw new Error('No current quote');
      }
      this._fx.quote = result.data;
      this._fx.checkedAt = Date.now();
      this._fxOffline = false;
      persist(this._fx, false);
    } catch (error) {
      this._fxOffline = true;
    } finally {
      // 回包时使用最新金额、方向和手动设置，不覆盖用户刚输入的值。
      if (!this._disposed) this._showConversion({ rateBusy: false });
    }
  },

  onEditRate() {
    this.setData({ rateEditing: true, rateDraft: this._fx.manual || this._fx.quote.rate, rateError: '' });
  },

  onCancelRate() {
    this.setData({ rateEditing: false });
  },

  onRateInput(e) {
    const draft = normalize(e.detail.value, true);
    this.setData({ rateDraft: draft, rateError: '' });
    return draft;
  },

  onSaveRate() {
    const rate = this.data.rateDraft;
    if (!validRate(rate)) {
      this.setData({ rateError: '汇率需大于 0.1 且小于 5，最多 6 位小数' });
      return;
    }
    this._fx.manual = rate;
    persist(this._fx, true);
    this._showConversion({ rateEditing: false });
  },

  onSwapCalcDir() {
    this._haptic();
    this._showConversion({ calcDirection: this.data.calcDirection === 'hkd2rmb' ? 'rmb2hkd' : 'hkd2rmb' });
  },

  onCalcInput(e) {
    const calcInput = normalize(e.detail.value);
    this._showConversion({ calcInput });
    return calcInput;
  },

  onCalcPreset(e) {
    this._haptic();
    const { val = '' } = e.currentTarget.dataset;
    this._showConversion({ calcInput: String(val) });
  }
};

module.exports = { data, actions };
