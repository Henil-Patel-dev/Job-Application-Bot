const { visibleTo } = require('../utils/jobVisibility');
const { cookieStateStore, linkProvider } = require('../utils/oauthSecurity');

test('users see shared jobs and their own, nothing else', () => {
  expect(visibleTo('u1')).toEqual({ $or: [{ createdBy: null }, { createdBy: 'u1' }] });
});

test('linking OAuth to a never-verified password account retires the password', async () => {
  const user = { password: 'attackers-hash', save: jest.fn() };
  await linkProvider(user, 'googleId', 'g1');
  expect(user.password).not.toBe('attackers-hash');
  expect(user.googleId).toBe('g1');
});

test('an already provider-verified account keeps its password', async () => {
  const user = { password: 'mine', githubId: 'h1', save: jest.fn() };
  await linkProvider(user, 'googleId', 'g1');
  expect(user.password).toBe('mine');
});

test('the OAuth state must match the cookie set for this browser', () => {
  let cookie; let state; let ok;
  const res = { cookie: (n, v) => { cookie = `${n}=${v}`; }, clearCookie: () => {} };
  cookieStateStore.store({ res }, (_e, s) => { state = s; });
  cookieStateStore.verify({ res, headers: { cookie } }, state, (_e, r) => { ok = r; });
  expect(ok).toBe(true);
  cookieStateStore.verify({ res, headers: {} }, state, (_e, r) => { ok = r; });
  expect(ok).toBe(false);
  cookieStateStore.verify({ res, headers: { cookie } }, 'forged', (_e, r) => { ok = r; });
  expect(ok).toBe(false);
});
