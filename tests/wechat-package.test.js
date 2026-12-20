const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const config = require('../project.config.json');

test('发布包排除的模板图片不能被小程序源码引用', () => {
  const root = path.resolve(__dirname, '..', config.miniprogramRoot);
  const ignored = config.packOptions.ignore
    .filter(rule => rule.type === 'file' && rule.value.startsWith('images/'))
    .map(rule => path.basename(rule.value));
  for (const file of fs.readdirSync(root, { recursive: true })) {
    if (!/\.(js|json|wxss|wxml|wxs)$/.test(file)) continue;
    const code = fs.readFileSync(path.join(root, file), 'utf8');
    for (const name of ignored) {
      assert.ok(!code.includes(name), file + ' 使用了 ' + name + '，请从 packOptions.ignore 移除该文件');
    }
  }
});
