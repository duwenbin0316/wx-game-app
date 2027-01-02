const https = require('https');

// 固定公开地址，不传金额或身份。两个来源分别校验，不跨表混用报价。
const ECB = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml';
const BOC = 'https://www.bankofchina.com/sourcedb/whpj/enindex_1619.html';
const CACHE_MS = 30 * 60 * 1000;
let cache;

function quote(date, rate, source) {
  const time = Date.parse(date);
  if (!Number.isFinite(time) || time > Date.now() + 8 * 3600000 || new Date(time).toISOString().slice(0, 10) !== date) {
    throw new Error('Invalid date');
  }
  if (!(rate > 0.1 && rate < 5)) throw new Error('Invalid exchange rate');
  return { date, rate: rate.toFixed(6), source };
}

function parseRate(xml) {
  const day = /<Cube\s+time=['"](\d{4}-\d{2}-\d{2})['"]\s*>([\s\S]*?)<\/Cube>/.exec(xml);
  if (!day) throw new Error('Missing date');
  const rates = {};
  const entry = /<Cube\s+currency=['"](HKD|CNY)['"]\s+rate=['"](\d+(?:\.\d+)?)['"]\s*\/>/g;
  let match;
  while ((match = entry.exec(day[2]))) rates[match[1]] = Number(match[2]);
  return quote(day[1], rates.CNY / rates.HKD, 'ECB');
}

function parseBank(html) {
  // 中行折算价按 100 港币报价。按表头定位，避免误取相邻的买入价、卖出价。
  const headers = Array.from(html.matchAll(/<th\b[^>]*>([^<]*)<\/th>/gi), m => m[1].trim());
  const row = html.split(/<\/tr>/i).find(s => />\s*HKD\s*<\/td>/i.test(s)) || '';
  const cells = Array.from(row.matchAll(/<td\b[^>]*>([^<]*)<\/td>/gi), m => m[1].trim());
  const price = cells[headers.indexOf('Middle Rate')];
  const date = cells[headers.indexOf('Pub Time')] || '';
  if (cells[headers.indexOf('Currency Name')] !== 'HKD' || !/^\d+(\.\d+)?$/.test(price)) {
    throw new Error('Invalid bank quote');
  }
  return quote(date.slice(0, 10).replace(/\//g, '-'), Number(price) / 100, 'BOC');
}

function download(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, res => {
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error('HTTP ' + res.statusCode));
      }
      let body = '';
      res.setEncoding('utf8');
      res.on('error', reject);
      res.on('data', chunk => {
        body += chunk;
        if (body.length > 65536) req.destroy(new Error('Unexpected feed size'));
      });
      res.on('end', () => resolve(body));
    });
    const timer = setTimeout(() => req.destroy(new Error('Exchange rate timeout')), 1900);
    req.on('error', reject);
    req.on('close', () => clearTimeout(timer));
  });
}

async function getRate() {
  try {
    if (!cache || Date.now() - cache.time >= CACHE_MS) {
      let data;
      try {
        data = parseBank(await download(BOC));
      } catch (error) {
        console.warn('hkExchangeRate BOC', error.code || error.message);
        data = parseRate(await download(ECB));
      }
      cache = { data, time: Date.now() };
    }
    return { success: true, data: cache.data };
  } catch (error) {
    console.warn('hkExchangeRate', error.code || error.message);
    return { success: false, errMsg: '暂时无法更新汇率' };
  }
}

module.exports = { getRate, parseRate, parseBank };
