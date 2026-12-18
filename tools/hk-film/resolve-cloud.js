// Resolve the existing object only. Never persist signed URLs or credentials.
const fs = require('node:fs');
const path = require('node:path');
const sdk = require('@cloudbase/node-sdk');
const target = path.resolve(__dirname, '../../miniprogram/pkg-hk-film/manifest.js');
const film = require(target);

async function resolveFilm() {
  const app = sdk.init({
    env: 'cloud1-8gt2mwuq5b21c8ab',
    secretId: process.env.TCB_SECRET_ID,
    secretKey: process.env.TCB_SECRET_KEY,
    timeout: 30000
  });
  const cloudPath = 'hk-film/guide-' + film.id + '.mp4';
  const { data } = await app.getUploadMetadata({ cloudPath });
  const fileID = data.fileId;
  if (!/^cloud:\/\/[a-zA-Z0-9.-]+\//.test(fileID) || !fileID.endsWith('/' + cloudPath)) {
    throw new Error('file reference');
  }
  fs.writeFileSync(target, 'module.exports = ' + JSON.stringify({ ...film, fileID }) + ';\n');
}

// The SDK retains network handles. The manifest is written synchronously before exit.
resolveFilm().then(() => process.exit(0)).catch(() => {
  console.error('Unable to resolve the approved film in CloudBase');
  process.exit(1);
});
