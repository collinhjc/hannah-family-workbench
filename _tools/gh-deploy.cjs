'use strict';
const https = require('https');
const { execSync } = require('child_process');

const TOKEN = process.env.GH_TOKEN;
const REPO = 'hannah-family-workbench';
const GIT = 'C:/Users/RisingC/.workbuddy/binaries/PortableGit/versions/1.2.0/cmd/git.exe';
const DIR = 'D:/workbuddy/Hannah app';
const redact = (s) => (s == null ? '' : String(s).split(TOKEN).join('***'));

function req(method, path, body) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const opt = {
      hostname: 'api.github.com', path, method,
      headers: {
        Authorization: 'Bearer ' + TOKEN,
        'User-Agent': 'workbuddy-deploy',
        Accept: 'application/vnd.github+json',
      },
    };
    if (data) { opt.headers['Content-Type'] = 'application/json'; opt.headers['Content-Length'] = Buffer.byteLength(data); }
    const r = https.request(opt, (res) => {
      let c = ''; res.on('data', (x) => (c += x));
      res.on('end', () => { let j; try { j = JSON.parse(c); } catch (e) { j = c; } resolve({ status: res.statusCode, body: j }); });
    });
    r.on('error', reject);
    if (data) r.write(data);
    r.end();
  });
}
function sh(cmd) {
  return execSync(cmd, { cwd: DIR, encoding: 'utf8', env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });
}

(async () => {
  try {
    const me = await req('GET', '/user');
    if (me.status !== 200) { console.log('AUTH_FAIL', me.status, redact(JSON.stringify(me.body)).slice(0, 160)); process.exit(1); }
    const login = me.body.login;
    console.log('LOGIN', login);
    const full = login + '/' + REPO;

    const c = await req('POST', '/user/repos', {
      name: REPO,
      description: '家庭工作台 · 移动端 PWA（女儿成长 / 母亲身心 / 家庭）',
      private: false,
      auto_init: false,
    });
    if (c.status === 201) console.log('REPO_CREATED', c.body.html_url);
    else if (c.status === 422) console.log('REPO_EXISTS', full);
    else { console.log('CREATE_FAIL', c.status, redact(JSON.stringify(c.body)).slice(0, 200)); process.exit(2); }

    try { sh(`"${GIT}" remote remove origin`); } catch (e) {}
    sh(`"${GIT}" remote add origin https://github.com/${full}.git`);

    const pushUrl = `https://${TOKEN}@github.com/${full}.git`;
    try {
      sh(`"${GIT}" push "${pushUrl}" main`);
      console.log('PUSH_OK');
    } catch (e) {
      console.log('PUSH_FAIL', redact(e.stdout || ''), redact(e.stderr || ''));
      process.exit(3);
    }
    try { sh(`"${GIT}" branch --set-upstream-to origin/main`); } catch (e) { /* non-fatal */ }

    const p = await req('POST', `/repos/${full}/pages`, { source: { branch: 'main', path: '/' } });
    if (p.status === 201 || p.status === 409) console.log('PAGES_OK', p.status);
    else console.log('PAGES_WARN', p.status, redact(JSON.stringify(p.body)).slice(0, 160));

    console.log('SITE', `https://${login}.github.io/${REPO}/`);
  } catch (e) {
    console.log('ERR', redact(e.message));
    process.exit(4);
  }
})();
