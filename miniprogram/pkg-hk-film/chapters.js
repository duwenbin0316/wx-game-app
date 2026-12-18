const chapters = [
  { day: 'D1', name: '佐敦', start: 2.4 },
  { day: 'D2', name: '维港', start: 7.2 },
  { day: 'D3', name: '迪士尼', start: 14.4 },
  { day: 'D4', name: '山顶', start: 21.6 },
  { day: 'D5', name: '返程', start: 28.8 }
];

function chapterAt(seconds) {
  if (seconds >= 33.6) return -1;
  for (let i = chapters.length - 1; i >= 0; i--) {
    if (seconds >= chapters[i].start) return i;
  }
  return -1;
}

module.exports = { chapters, chapterAt };
