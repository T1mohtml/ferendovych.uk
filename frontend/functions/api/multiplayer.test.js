import { describe, expect, it, vi } from 'vitest';
import { onRequestPost } from './multiplayer.js';

describe('multiplayer API', () => {
  it('forwards the host-selected Coin Flip score target to the room', async () => {
    let createdRoom;
    const room = {
      fetch: vi.fn(async (request) => {
        createdRoom = await request.json();
        return Response.json({
          token: 'player-token',
          playerId: 'player-id',
          game: createdRoom.game,
          targetScore: createdRoom.targetScore,
          roomName: createdRoom.roomName,
          visibility: createdRoom.visibility,
        }, { status: 201 });
      }),
    };
    const directory = {
      fetch: vi.fn(async () => Response.json({
        user: { id: 'trusted-profile', username: 'RealName' },
      })),
    };
    const env = {
      ARCADE_ROOMS: { idFromName: vi.fn(() => 'room-id'), get: () => room },
      ARCADE_DIRECTORY: { idFromName: vi.fn(() => 'directory-id'), get: () => directory },
    };
    const response = await onRequestPost({
      request: new Request('https://arcade.example/api/multiplayer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: 'arcade_session=123e4567-e89b-12d3-a456-426614174000',
        },
        body: JSON.stringify({
          action: 'create',
          game: 'coinflip',
          roomName: 'First to ten',
          visibility: 'public',
          targetScore: 10,
        }),
      }),
      env,
    });

    expect(response.status).toBe(201);
    expect(createdRoom).toMatchObject({
      game: 'coinflip',
      targetScore: 10,
      username: 'RealName',
      profileId: 'trusted-profile',
    });
    expect(await response.json()).toMatchObject({ game: 'coinflip', targetScore: 10 });
  });

  it('uses the authenticated profile for named room creation', async () => {
    let createdRoom;
    const room = {
      fetch: vi.fn(async (request) => {
        createdRoom = await request.json();
        return Response.json({
          token: 'player-token',
          playerId: 'player-id',
          game: createdRoom.game,
          roomName: createdRoom.roomName,
          visibility: createdRoom.visibility,
          mode: createdRoom.mode,
          teamCount: createdRoom.teamCount,
        }, { status: 201 });
      }),
    };
    const directory = {
      fetch: vi.fn(async () => Response.json({
        user: { id: 'trusted-profile', username: 'RealName' },
      })),
    };
    const env = {
      ARCADE_ROOMS: { idFromName: vi.fn(() => 'room-id'), get: () => room },
      ARCADE_DIRECTORY: { idFromName: vi.fn(() => 'directory-id'), get: () => directory },
    };

    const response = await onRequestPost({
      request: new Request('https://arcade.example/api/multiplayer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: 'arcade_session=123e4567-e89b-12d3-a456-426614174000',
        },
        body: JSON.stringify({
          action: 'create',
          game: 'territory',
          roomName: 'Friends room',
          visibility: 'private',
          username: 'SpoofedName',
          profileId: 'spoofed-profile',
          botCount: 1,
          mapWidth: 450,
          mapHeight: 500,
          mode: 'teams',
          teamCount: 2,
        }),
      }),
      env,
    });

    const result = await response.json();
    expect(response.status).toBe(201);
    expect(result.code).toMatch(/^[A-HJ-NP-Z2-9]{7}$/);
    expect(createdRoom).toMatchObject({
      code: result.code,
      game: 'territory',
      roomName: 'Friends room',
      visibility: 'private',
      username: 'RealName',
      profileId: 'trusted-profile',
      botCount: 1,
      mapWidth: 450,
      mapHeight: 500,
      mode: 'teams',
      teamCount: 2,
    });
  });
});
