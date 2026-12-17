import { createRequire } from 'node:module';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const require = createRequire(import.meta.url);
const admin = require('../../netlify/functions/_lib/firebaseAdmin.cjs');
const { handler } = require('../../netlify/functions/newsletter-confirm.cjs');
const confirm = () => handler({ httpMethod: 'GET', queryStringParameters: { token: 'a'.repeat(64) } });
const remove = vi.fn();
const http = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => Response.json({ id: 'saved' }));

beforeEach(() => {
  vi.stubEnv('RESEND_API_KEY', 'local-test');
  vi.stubEnv('RESEND_AUDIENCE_ID', undefined);
  vi.stubGlobal('fetch', http);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const pending = {
    get: async () => ({ exists: true, data: () => ({ email: 'test@example.com', expiresAt: Date.now() + 60000 }) }),
    delete: remove,
  };
  vi.spyOn(admin, 'getAdmin').mockReturnValue({ db: { collection: () => ({ doc: () => pending }) } });
});

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it.each([
  [undefined, '/contacts'],
  ['   ', '/contacts'],
  ['  flowers  ', '/audiences/flowers/contacts'],
])('saves the contact before sending email for audience %s', async (audience, path) => {
  vi.stubEnv('RESEND_AUDIENCE_ID', audience);
  const response = await confirm();
  expect(response.headers.Location).toMatch(/newsletter=confirmed$/);
  expect(http.mock.calls.map(([url]) => new URL(url).pathname)).toEqual([path, '/emails', '/emails']);
  expect(JSON.parse(String(http.mock.calls[0][1].body))).toEqual({ email: 'test@example.com', unsubscribed: false });
  expect(remove).toHaveBeenCalledOnce();
});

it.each([200, 503])('retains the token and sends no welcome if Resend did not confirm storage (HTTP %s)', async status => {
  http.mockResolvedValueOnce(Response.json({}, { status }));
  expect((await confirm()).headers.Location).toMatch(/newsletter=error$/);
  expect(http).toHaveBeenCalledOnce();
  expect(remove).not.toHaveBeenCalled();
  expect((await confirm()).headers.Location).toMatch(/newsletter=confirmed$/);
  expect(remove).toHaveBeenCalledOnce();
});

it.each([
  [409, { statusCode: 409, name: 'validation_error', message: 'Contact already exists' }],
  [422, { statusCode: 422, name: 'validation_error', message: 'Contact already exists' }],
])('treats an existing contact error (HTTP %s) as confirmed and deletes the pending token', async (status, body) => {
  http.mockResolvedValueOnce(Response.json(body, { status }));
  const response = await confirm();
  expect(response.headers.Location).toMatch(/newsletter=confirmed$/);
  expect(remove).toHaveBeenCalledOnce();
});

it('keeps failing and logs without email on other validation errors', async () => {
  const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  http.mockResolvedValueOnce(
    Response.json({ statusCode: 422, name: 'validation_error', message: 'Invalid email address' }, { status: 422 }),
  );
  const response = await confirm();
  expect(response.headers.Location).toMatch(/newsletter=error$/);
  expect(remove).not.toHaveBeenCalled();
  expect(errSpy).toHaveBeenCalled();
  expect(JSON.stringify(errSpy.mock.calls)).not.toContain('test@example.com');
});
