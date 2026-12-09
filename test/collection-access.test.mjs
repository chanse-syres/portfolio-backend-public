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
  const token = randomBytes(32).toString('hex');
  function check(method, authorization) {
    let result;
    const res = { set() { return this; }, status(n) { result = n; return this; }, json() {} };
    collectionAccess({ method, get: () => authorization }, res, () => { result = 'allowed'; });
    return result;
  }

  delete process.env.COLLECTION_WRITE_TOKEN;
  for (const method of ['GET', 'HEAD', 'OPTIONS']) assert.equal(check(method), 'allowed');
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) assert.equal(check(method), 503);
  process.env.COLLECTION_WRITE_TOKEN = token;
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    assert.equal(check(method), 401);
    assert.equal(check(method, `Basic ${token}`), 401);
    assert.equal(check(method, `Bearer ${randomBytes(32).toString('hex')}`), 401);
    assert.equal(check(method, `Bearer ${token}`), 'allowed');
  }
});
