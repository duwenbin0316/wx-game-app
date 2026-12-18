const { HOTEL_INFO, T5_PARKING_LOC, DAYS } = require('../../data/trip-data');
const { clock, flights, spots } = require('../index/plan');
const KEY = 'hk_trip_wallet_images_v1';

function cards(state) {
  const spot = spots.find(s => s.id === state.nyeId) || spots[0];
  return [
    { id: 'out', kind: '去程航班', code: flights.out.number, date: flights.out.date, title: '去程 · 飞往香港',
      main: flights.out.time + '  起飞　→　' + flights.out.arrival + '  抵达', note: '预留值机与安检时间，航班信息以航司通知为准。' },
    { id: 'stay', kind: '酒店', code: 'STAY', date: flights.out.date + ' – ' + flights.back.date, title: HOTEL_INFO.cnTitle,
      main: HOTEL_INFO.cnAddress, note: HOTEL_INFO.phoneDisplay + '  ·  ' + HOTEL_INFO.enName, loc: HOTEL_INFO.loc },
    { id: 'nye', kind: '跨年计划', code: 'NYE', date: DAYS[1].date, title: spot.name,
      main: spot.planTime + '  计划抵达', note: '开放情况和入场安排以当日公告为准。', loc: spot.loc },
    { id: 'park', kind: '乐园', code: 'HKDL', date: DAYS[2].date, title: '香港迪士尼乐园',
      main: '欣澳换乘迪士尼线', note: '提前核对入园预约，留好两人的门票。', loc: DAYS[2].items[2].loc },
    { id: 'back', kind: '返程航班', code: flights.back.number, date: flights.back.date, title: '返程 · 离开香港',
      main: flights.back.time + '  起飞　→　' + flights.back.arrival + '  抵达', note: '出发前核对航班时间和行李托运要求。' },
    { id: 'car', kind: '停车', code: 'PARK', date: flights.back.date, title: '机场停车',
      main: state.parkingNote || '尚未记录车位', note: '在第 1 天或锦囊页记录车位，也可以在这里保存车位照片。', loc: T5_PARKING_LOC }
  ];
}

function notify(title) {
  wx.showToast({ title, icon: 'none' });
}

function removeFile(path) {
  if (path && path.startsWith(wx.env.USER_DATA_PATH + '/hk-ticket-')) {
    try { wx.getFileSystemManager().unlinkSync(path); } catch (error) { /* 已清理 */ }
  }
}

Page({
  data: { cards: [], active: 0, images: {}, current: null },

  onLoad() {
    let saved = {};
    let images = {};
    try {
      saved = wx.getStorageSync('hk_trip_journey_v2') || {};
      images = wx.getStorageSync(KEY) || {};
    } catch (error) {
      notify('本机缓存暂不可用');
    }
    const list = cards(saved.state || {});
    const active = ({ d2: 2, d3: 3, d4: 1, d5: 4 })[clock().liveDayId] || 0;
    this.setData({ cards: list, active, current: list[active], images });
  },

  onSlide(e) {
    const active = e.detail.current;
    this.setData({ active, current: this.data.cards[active] });
  },

  onSelectCard(e) {
    const active = Number(e.currentTarget.dataset.index);
    this.setData({ active, current: this.data.cards[active] });
  },

  onLocation() {
    const loc = this.data.current.loc;
    if (loc) wx.openLocation({ ...loc, scale: 17 });
  },

  onAdd() {
    const id = this.data.current.id;
    const list = this.data.images[id] || [];
    if (list.length >= 4) return;
    wx.chooseMedia({
      count: 1, mediaType: ['image'], sourceType: ['album', 'camera'], sizeType: ['original'],
      success: res => {
        const file = res.tempFiles && res.tempFiles[0];
        if (!file) return;
        const ext = (file.tempFilePath.match(/\.(png|jpe?g|heic|webp)$/i) || ['', 'jpg'])[1];
        const path = wx.env.USER_DATA_PATH + '/hk-ticket-' + id + '-' + Date.now() + '.' + ext;
        wx.getFileSystemManager().copyFile({
          srcPath: file.tempFilePath, destPath: path,
          success: () => {
            if (!this._write(id, list.concat(path))) removeFile(path);
          },
          fail: () => notify('无法保存，请检查本机空间')
        });
      },
      fail: err => { if (!/cancel/.test(err.errMsg || '')) notify('无法选取图片，请检查微信权限'); }
    });
  },

  _write(id, list) {
    const images = { ...this.data.images, [id]: list };
    try { wx.setStorageSync(KEY, images); } catch (error) {
      notify('保存失败，请检查本机空间');
      return false;
    }
    this.setData({ images });
    return true;
  },

  onPreview(e) {
    const urls = this.data.images[this.data.current.id];
    wx.previewImage({ urls, current: urls[Number(e.currentTarget.dataset.index)],
      fail: () => notify('图片已失效，请重新添加') });
  },

  onRemove(e) {
    const id = this.data.current.id;
    const index = Number(e.currentTarget.dataset.index);
    const list = this.data.images[id];
    wx.showModal({
      title: '移除这张凭证？', content: '只删除卡包内的副本，手机相册保持原样。',
      success: res => {
        if (res.confirm && this._write(id, list.filter((_, i) => i !== index))) removeFile(list[index]);
      }
    });
  }
});
