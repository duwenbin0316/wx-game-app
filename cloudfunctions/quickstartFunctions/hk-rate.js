const https = require('https');

// 欧洲央行每个工作日公布各币种相对同一欧元的报价。只获取公开表，不传金额或身份。
const FEED = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml';
const CACHE_MS = 30 * 60 * 1000;
let cache;

function parseRate(xml) {
  const day = /<Cube\s+time=['"](\d{4}-\d{2}-\d{2})['"]\s*>([\s\S]*?)<\/Cube>/.exec(xml);
  if (!day) throw new Error('Missing date');
  const date = day[1];
  const time = Date.parse(date);
  if (!Number.isFinite(time) || time > Date.now() || new Date(time).toISOString().slice(0, 10) !== date) {
    throw new Error('Invalid date');
  }
  const rates = {};
  const entry = /<Cube\s+currency=['"](HKD|CNY)['"]\s+rate=['"](\d+(?:\.\d+)?)['"]\s*\/>/g;
  let match;
  while ((match = entry.exec(day[2]))) rates[match[1]] = Number(match[2]);
  const rate = rates.CNY / rates.HKD;
  if (!(rate > 0.1 && rate < 5)) throw new Error('Invalid exchange rate');
  return { date, rate: rate.toFixed(6) };
}

function download() {
  return new Promise((resolve, reject) => {
    const req = https.get(FEED, res => {
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error('HTTP ' + res.statusCode));
      }
      let xml = '';
      res.setEncoding('utf8');
      res.on('error', reject);
      res.on('data', chunk => {
        xml += chunk;
        if (xml.length > 65536) req.destroy(new Error('Unexpected feed size'));
      });
      res.on('end', () => resolve(xml));
    });
    const timer = setTimeout(() => req.destroy(new Error('Exchange rate timeout')), 3200);
    req.on('error', reject);
    req.on('close', () => clearTimeout(timer));
  });
}

async function getRate() {
  try {
    if (!cache || Date.now() - cache.time >= CACHE_MS) {
      const data = parseRate(await download());
      cache = { data, time: Date.now() };
    }
    return { success: true, data: cache.data };
  } catch (error) {
    console.warn('hkExchangeRate', error.code || error.message);
    return { success: false, errMsg: '暂时无法更新汇率' };
  }
}

module.exports = { getRate, parseRate };
