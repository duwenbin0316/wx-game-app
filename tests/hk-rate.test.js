const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { Readable } = require('node:stream');
const https = require('node:https');
const { getRate, parseRate, parseBank } = require('../cloudfunctions/quickstartFunctions/hk-rate');

const xml = `<Cube><Cube time='2025-04-01'>
    <Cube currency='CNY' rate='7.0565'/>
    <Cube currency='USD' rate='1.0860'/>
    <Cube currency='HKD' rate='8.3020'/>
  </Cube></Cube>`;

test('以同一天的欧元报价计算每港币可兑换的人民币，拒绝缺失、零值及跨日报价', () => {
  assert.deepEqual(parseRate(xml), { date: '2025-04-01', rate: '0.849976', source: 'ECB' });
  for (const bad of ['<html>error</html>', xml.replace('CNY', 'GBP'), xml.replace('8.3020', '0'),
    xml.replace('2025-04-01', '2025-02-31'), xml.replace("currency='HKD'", "time='2025-03-31'"),
    xml.replace('<Cube currency=\'HKD\'', '</Cube><Cube time="2025-03-31"><Cube currency="HKD"')]) {
    assert.throws(() => parseRate(bad));
  }
});

test('中行折算价按每百港币读取，不能用买卖价替代', () => {
  const table = `<tr><th>Currency Name</th><th>Buying Rate</th><th>Middle Rate</th><th>Pub Time</th></tr>
    <tr><td>HKD</td><td>84.84</td><td>85.42</td><td>2025/04/02 12:30:00&nbsp;</td></tr>`;
  assert.deepEqual(parseBank(table), { date: '2025-04-02', rate: '0.854200', source: 'BOC' });
  assert.throws(() => parseBank(table.replace('Middle Rate', 'Selling Rate')));
  assert.throws(() => parseBank(table.replace('HKD', 'USD')));
});

test('中行不可用时回退到欧洲央行公开报价，重复读取复用成功结果', async t => {
  t.mock.method(console, 'warn', () => {});
  const request = t.mock.method(https, 'get', (url, respond) => {
    if (url === 'https://www.bankofchina.com/sourcedb/whpj/enindex_1619.html') throw new Error('offline');
    assert.equal(url, 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml');
    const req = new EventEmitter();
    const res = Readable.from([xml]);
    res.statusCode = 200;
    res.on('end', () => req.emit('close'));
    respond(res);
    return req;
  });
  const first = await getRate();
  assert.deepEqual(first, { success: true, data: parseRate(xml) });
  assert.deepEqual(await getRate(), first);
  assert.equal(request.mock.callCount(), 2);
});
