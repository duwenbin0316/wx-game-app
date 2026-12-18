const credits = [
  {
    name: '城市延时', author: 'Smaty SHI', version: '3.0',
    file: '198_days_in_Hong_Kong_(香港延時攝影_Hong_Kong_Time_Lapse).webm'
  },
  {
    name: '港岛夜景', author: 'Bert Brothers', version: '3.0',
    file: 'Hong_Kong_Island_Night_Cityscape_2020.webm'
  },
  {
    name: '维港天星小轮', author: 'Bert Brothers', version: '3.0',
    file: '航拍維港天星小輪2020.webm'
  },
  {
    name: '双层电车', author: 'divlio', version: '3.0',
    file: 'Timelapse_on_a_double-decker_tram_in_Hong_Kong_Island,_February_2018.webm'
  },
  {
    name: '维港春节烟花', author: 'Michael Elleray', version: '2.0',
    file: 'Victoria_Harbour_Fireworks_Display_(6834868007).jpg'
  }
];

Page({
  data: { credits },

  onCopy(event) {
    const item = credits[Number(event.currentTarget.dataset.index)];
    if (!item) return;
    const title = item.file.replace(/_/g, ' ');
    const source = 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(item.file);
    const license = 'https://creativecommons.org/licenses/by/' + item.version + '/';
    wx.setClipboardData({
      data: [title, item.author, source, license, '节选、裁切、调速并添加字幕及配乐'].join('\n'),
      fail: () => wx.showToast({ title: '复制失败，请重试', icon: 'none' })
    });
  }
});
