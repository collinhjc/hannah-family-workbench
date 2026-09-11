'use strict';
const https = require('https');
const TOKEN = process.env.GH_TOKEN;
const REPO = 'hannah-family-workbench';
const LOGIN = 'collinhjc';
function get(path) {
  return new Promise((res, rej) => {
    const r = https.get({ hostname: 'api.github.com', path, headers: { Authorization: 'Bearer ' + TOKEN, 'User-Agent': 'wb', Accept: 'application/vnd.github+json' } }, (resp) => {
      let c = ''; resp.on('data', (x) => (c += x));
      resp.on('end', () => { let j; try { j = JSON.parse(c); } catch (e) { j = c; } res({ status: resp.statusCode, body: j }); });
    });
    r.on('error', rej); r.end();
  });
}
function getSite(url) {
  return new Promise((res, rej) => {
    https.get(url, (resp) => { let c = ''; resp.on('data', (x) => (c += x)); resp.on('end', () => res({ status: resp.statusCode, len: c.length })); }).on('error', rej);
  });
}
(async () => {
  const pages = await get(`/repos/${LOGIN}/${REPO}/pages`);
  console.log('PAGES', pages.status, JSON.stringify(pages.body).slice(0, 220));
  try { const s = await getSite(`https://${LOGIN}.github.io/${REPO}/`); console.log('SITE', s.status, 'bytes', s.len); }
  catch (e) { console.log('SITE_ERR', e.message); }
})();
