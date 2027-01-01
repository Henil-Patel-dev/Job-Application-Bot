/** The redirect SSRF case, with a real browser: 127.0.0.2 plays the internal service. */
const http = require('http');
const { chromium } = require('playwright');
const { startEgressProxy } = require('../utils/egressProxy');
const { isPrivateIp, isSafeExternalUrl } = require('../utils/urlValidator');

jest.setTimeout(60000);
let publicSite; let internalSite; let proxy; let browser; let internalHits = 0;
const listen = (s, host) => new Promise((r) => s.listen(0, host, r));

beforeAll(async () => {
  internalSite = http.createServer((q, s) => { internalHits += 1; s.end('SECRET'); });
  await listen(internalSite, '127.0.0.2');
  publicSite = http.createServer((q, s) => {
    const target = `http://127.0.0.2:${internalSite.address().port}/`;
    if (q.url === '/redirect') { s.writeHead(302, { Location: target }); return s.end(); }
    s.writeHead(200, { 'Content-Type': 'text/html' });
    return s.end(q.url === '/sub' ? `<body>page<img src="${target}"></body>` : '<body>public</body>');
  });
  await listen(publicSite, '127.0.0.1');
  proxy = await startEgressProxy({ isBlockedIp: (ip) => ip === '127.0.0.2' });
  browser = await chromium.launch({ proxy: { server: proxy.url } });
});
afterAll(async () => {
  await browser.close(); await proxy.close();
  publicSite.close(); internalSite.close();
});

const open = async (path) => {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${publicSite.address().port}${path}`, { waitUntil: 'load' }).catch(() => {});
  const body = await page.content();
  await page.close();
  return body;
};

test('ordinary pages load through the guard', async () => {
  expect(await open('/')).toContain('public');
});
test('a redirect to an internal address never reaches it', async () => {
  expect(await open('/redirect')).not.toContain('SECRET');
  expect(internalHits).toBe(0);
});
test('a subresource on an internal address never reaches it', async () => {
  await open('/sub');
  expect(internalHits).toBe(0);
});
test('bracketed and mapped IPv6 literals are refused', () => {
  expect(isSafeExternalUrl('https://[::1]/')).toBe(false);
  expect(isSafeExternalUrl('https://[::ffff:169.254.169.254]/')).toBe(false);
  expect(isPrivateIp('::ffff:a9fe:a9fe')).toBe(true);
  expect(isPrivateIp('93.184.216.34')).toBe(false);
});
