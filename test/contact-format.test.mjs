import assert from 'node:assert/strict';
import test from 'node:test';
import { registerContactRoutes } from '../contact-controller.mjs';

test('contact mail preserves text and escapes visitor fields in both HTML messages', async (t) => {
  const mail = [];
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    mail.push(JSON.parse(options.body));
    return { ok: true };
  });
  let submit;
  registerContactRoutes({ post(_path, handler) { submit = handler; } });
  const fields = {
    user_name: 'Robin & Lee', user_email: 'visitor@example.invalid',
    user_message: 'Meet at <noon>', user_company: '"Company"', 'interest[]': ['A & B']
  };
  const res = { status(code) { this.code = code; return this; }, send() {} };
  await submit({ body: fields }, res);
  assert.equal(res.code, 200);
  assert.equal(mail.length, 2);
  assert.ok(mail[0].textContent.includes(fields.user_message));
  for (const message of mail) assert.ok(message.htmlContent.includes('Robin &amp; Lee'));
  for (const expected of ['&lt;noon&gt;', '&quot;Company&quot;', 'A &amp; B']) {
    assert.ok(mail[0].htmlContent.includes(expected));
  }
});
