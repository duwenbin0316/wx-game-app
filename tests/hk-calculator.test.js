const test = require('node:test');
const assert = require('node:assert/strict');
const { actions, data } = require('../miniprogram/pkg-hk-trip/pages/index/calculator');

const input = value => ({ detail: { value } });
const preset = val => ({ currentTarget: { dataset: { val } } });
const response = (rate = '0.850000', date = '2027-01-04') => ({
  result: { success: true, data: { source: 'BOC', rate, date } }
});

function calculator(t, callFunction = async () => response()) {
  t.mock.method(Date, 'now', () => Date.parse('2027-01-04T04:00:00Z'));
  const previous = global.wx;
  t.after(() => { global.wx = previous; });
  const store = {};
  global.wx = {
    cloud: { callFunction },
    getStorageSync: key => structuredClone(store[key]),
    setStorageSync: (key, value) => { store[key] = structuredClone(value); }
  };
  return () => ({
    ...actions, data: { ...data }, _haptic() {},
    setData(patch) { Object.assign(this.data, patch); }
  });
}

const flushed = () => new Promise(resolve => setImmediate(resolve));

test('双向换算精确到分，切换保留输入，快捷键保持当前方向', async t => {
  const page = calculator(t)();
  page.onOpenCalcModal();
  await flushed();
  assert.equal(page.data.calcOutput, '85.00');
  assert.match(page.data.rateSource, /中行折算价/);
  page.onCalcInput(input('0.10'));
  assert.equal(page.data.calcOutput, '0.09');
  page.onCalcInput(input('0.01'));
  assert.equal(page.data.calcOutput, '0.01');
  page.onCalcInput(input('85'));
  page.onSwapCalcDir();
  assert.equal(page.data.calcInput, '85');
  assert.equal(page.data.calcOutput, '100.00');
  assert.match(page.data.rateLabel, /1 人民币 ≈ 1.176471 港币/);
  page.onCalcPreset(preset('100'));
  assert.equal(page.data.calcOutput, '117.65');
  page.onSwapCalcDir();
  page.onCalcPreset(preset('12.5'));
  assert.equal(page.data.calcOutput, '10.63');
});

test('千位分隔、全角与小数输入，非法粘贴不能按前几个数字计算', async t => {
  const page = calculator(t)();
  page.onOpenCalcModal();
  await flushed();
  for (const amount of ['1,000.50', '１，０００．５０', ' 1000,50 ']) {
    assert.equal(page.onCalcInput(input(amount)), '1000.50');
    assert.equal(page.data.calcOutput, '850.43');
  }
  for (const bad of ['100abc', '-8', '1.2.3', '0.123', '1e3', '1,23,4', '10000000']) {
    page.onCalcInput(input(bad));
    assert.equal(page.data.calcOutput, '—');
    assert.ok(page.data.calcError);
  }
  page.onCalcPreset(preset(''));
  assert.equal(page.data.calcOutput, '—');
  assert.equal(page.data.calcError, '');
  assert.equal(page.onCalcInput(input('.')), '0.');
  page.onCalcInput(input('0'));
  assert.equal(page.data.calcOutput, '0.00');
});

test('自动报价只传查询类型，迟到的回包不能改掉手动汇率、方向和输入', async t => {
  let done;
  const calls = [];
  const make = calculator(t, request => {
    calls.push(request);
    return new Promise(resolve => { done = resolve; });
  });
  const page = make();
  page.onOpenCalcModal();
  page.onSwapCalcDir();
  page.onCalcInput(input('80'));
  page.onEditRate();
  for (const value of ['', '0', '1abc', '-0.85', '0.8888888']) {
    page.onRateInput(input(value));
    page.onSaveRate();
    assert.ok(page.data.rateError);
  }
  page.onRateInput(input('0,8000'));
  page.onSaveRate();
  done(response());
  await flushed();
  assert.equal(page.data.calcOutput, '100.00');
  assert.equal(page.data.rateManual, true);
  const next = make();
  next.onOpenCalcModal();
  assert.equal(next.data.calcOutput, '80.00');
  assert.deepEqual(calls, [{ name: 'quickstartFunctions', data: { type: 'hkExchangeRate' } }]);
  const refreshing = next.onRefreshRate();
  done(response());
  await refreshing;
  assert.equal(next.data.calcOutput, '85.00');
  assert.equal(next.data.rateManual, false);
});

test('首次断网使用有日期的参考值，缓存不被无效、过期或网络失败的响应替换', async t => {
  let reply;
  let calls = 0;
  const make = calculator(t, async () => {
    calls++;
    if (!reply) throw new Error('offline');
    return reply;
  });
  const page = make();
  page.onOpenCalcModal();
  await flushed();
  assert.match(page.data.rateSource, /\d{4}-\d{2}-\d{2} · 离线参考/);
  reply = response('0.854200');
  await page.onRefreshRate();
  const second = make();
  second.onOpenCalcModal();
  assert.equal(calls, 2);
  assert.equal(second.data.calcOutput, '85.42');
  for (reply of [response('0'), response('0.7', '2020-01-01'), response('0.8', '2025-02-30'), null]) {
    await second.onRefreshRate();
    assert.equal(second.data.calcOutput, '85.42');
    assert.match(second.data.rateSource, /离线参考/);
  }
});
