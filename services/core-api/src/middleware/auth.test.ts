import test from 'node:test';
import assert from 'node:assert/strict';
import type { Request, Response } from 'express';
import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js';
import { supabaseAdmin } from '../lib/supabase.js';
import { requireAuth } from './auth.js';

test('provider outages deny access without declaring the session invalid', async t => {
  for (const [error, expected] of [
    [new AuthRetryableFetchError('offline', 0), 503],
    [new AuthApiError('unavailable', 503, 'unexpected_failure'), 503],
    [new AuthApiError('invalid', 401, 'bad_jwt'), 401],
  ] as const) {
    const lookup = t.mock.method(supabaseAdmin.auth, 'getUser', async () => ({ data: { user: null }, error }));
    const req = { headers: { authorization: 'Bearer test' } } as Request;
    let status;
    await requireAuth(req, {} as Response, err => { status = err?.status; });
    assert.equal(status, expected);
    assert.equal(req.user, undefined);
    lookup.mock.restore();
  }
});
