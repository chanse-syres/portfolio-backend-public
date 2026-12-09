import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import { collectionAccess } from '../collection-access.mjs';

test('collection reads stay public and every write requires the configured owner token', (t) => {
  const previous = process.env.COLLECTION_WRITE_TOKEN;
  t.after(() => {
    if (previous === undefined) delete process.env.COLLECTION_WRITE_TOKEN;
    else process.env.COLLECTION_WRITE_TOKEN = previous;
  });
  // Include every punctuation character that can occur in a Render-generated secret.
  const token = Buffer.concat([Buffer.from([251, 255, 255]), randomBytes(29)]).toString('base64');
  function check(method, authorization) {
    let result;
    const res = { set() { return this; }, status(n) { result = n; return this; }, json() {} };
    collectionAccess({ method, get: () => authorization }, res, () => { result = 'allowed'; });
    return result;
  }

  delete process.env.COLLECTION_WRITE_TOKEN;
  for (const method of ['GET', 'HEAD', 'OPTIONS']) assert.equal(check(method), 'allowed');
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) assert.equal(check(method), 503);
  process.env.COLLECTION_WRITE_TOKEN = 'too-short';
  assert.equal(check('POST', 'Bearer too-short'), 503);
  const hexToken = randomBytes(32).toString('hex');
  process.env.COLLECTION_WRITE_TOKEN = hexToken;
  assert.equal(check('POST', `Bearer ${hexToken}`), 'allowed');
  process.env.COLLECTION_WRITE_TOKEN = token;
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    assert.equal(check(method), 401);
    assert.equal(check(method, `Basic ${token}`), 401);
    assert.equal(check(method, `Bearer ${randomBytes(32).toString('hex')}`), 401);
    assert.equal(check(method, `Bearer ${token}`), 'allowed');
  }
});
