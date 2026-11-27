import { describe, expect, it, vi } from 'vitest';
import { onRequestPost } from './profile.js';

function profileRequest(body, cookie = '') {
  return new Request('https://arcade.example/api/profile', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: JSON.stringify(body),
  });
}

describe('profile API', () => {
  it('stores the session token in an HttpOnly cookie, not the response body', async () => {
    const directory = {
      fetch: vi.fn(async () => Response.json({
        sessionToken: '123e4567-e89b-12d3-a456-426614174000',
        user: { id: 'profile-id', username: 'ArcadeFan', kind: 'guest' },
      })),
    };
    const env = {
      ARCADE_DIRECTORY: {
        idFromName: () => 'arcade-directory',
        get: () => directory,
      },
    };

    const response = await onRequestPost({
      request: profileRequest({
        action: 'guest',
        guestId: '223e4567-e89b-12d3-a456-426614174000',
        username: 'ArcadeFan',
      }),
      env,
    });

    expect(response.status).toBe(200);
    expect(response.headers.get('Set-Cookie')).toContain('HttpOnly');
    expect(response.headers.get('Set-Cookie')).toContain('Secure');
    expect(await response.json()).toEqual({
      user: { id: 'profile-id', username: 'ArcadeFan', kind: 'guest' },
    });
  });

  it('clears expired session cookies when resolving the current profile', async () => {
    const directory = {
      fetch: vi.fn(async () => Response.json({ error: 'Your session expired.' }, { status: 401 })),
    };
    const env = {
      ARCADE_DIRECTORY: {
        idFromName: () => 'arcade-directory',
        get: () => directory,
      },
    };

    const response = await onRequestPost({
      request: profileRequest(
        { action: 'me' },
        'arcade_session=123e4567-e89b-12d3-a456-426614174000',
      ),
      env,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ user: null });
    expect(response.headers.get('Set-Cookie')).toContain('Max-Age=0');
  });
});
