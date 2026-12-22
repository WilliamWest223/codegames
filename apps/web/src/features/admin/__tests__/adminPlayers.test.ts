import { describe, expect, it } from 'vitest';
import {
  loadPlayerRecords,
  normalizePlayerRow,
  playerInitials,
  toggledRole,
  toggledStatus,
  UNNAMED_PLAYER,
  type RpcClient,
} from '../AdminDashboard';

/** A row exactly as `private.admin_list_players()` (migration 0017) returns it for a real user. */
const serverRow = {
  id: 'b1b1b1b1-0000-4000-8000-000000000001',
  display_name: null,
  age_confirmed_at: '2026-01-02T00:00:00Z',
  created_at: '2026-01-01T00:00:00Z',
  role: 'player',
  status: 'active',
};

const client = (result: Awaited<ReturnType<RpcClient['rpc']>> | Error): RpcClient => ({
  rpc: async () => {
    if (result instanceof Error) throw result;
    return result;
  },
});

describe('normalizePlayerRow', () => {
  it('maps a real server row (null name, no email, lowercase role/status) without crashing', () => {
    expect(normalizePlayerRow(serverRow)).toEqual({
      id: serverRow.id,
      email: '',
      display_name: UNNAMED_PLAYER,
      role: 'Player',
      status: 'Active',
      created_at: '2026-01-01T00:00:00Z',
      xp: 0,
      completed_levels: 0,
    });
  });

  it('maps admin and suspended rows', () => {
    expect(normalizePlayerRow({ ...serverRow, role: 'admin', status: 'suspended', display_name: 'Ada' })).toMatchObject({
      role: 'Admin',
      status: 'Suspended',
      display_name: 'Ada',
    });
  });

  it('drops rows without an id', () => {
    expect(normalizePlayerRow({ ...serverRow, id: null })).toBeNull();
    expect(normalizePlayerRow(null)).toBeNull();
  });
});

describe('loadPlayerRecords', () => {
  it('returns normalized players on success', async () => {
    const { players, error } = await loadPlayerRecords(client({ data: [serverRow, { ...serverRow, id: 'x', role: 'admin' }], error: null }));
    expect(error).toBeNull();
    expect(players.map((p) => [p.id, p.role])).toEqual([
      [serverRow.id, 'Player'],
      ['x', 'Admin'],
    ]);
  });

  it('reports an RPC error instead of showing simulated players', async () => {
    expect(await loadPlayerRecords(client({ data: null, error: { message: 'admin_required' } }))).toEqual({ players: [], error: 'admin_required' });
  });

  it('reports a thrown error and an unexpected response', async () => {
    expect(await loadPlayerRecords(client(new Error('offline')))).toEqual({ players: [], error: 'offline' });
    expect(await loadPlayerRecords(client({ data: { ok: false }, error: null }))).toEqual({ players: [], error: 'unexpected_response' });
  });

  it('shows an empty directory as empty, not as fake players', async () => {
    expect(await loadPlayerRecords(client({ data: [], error: null }))).toEqual({ players: [], error: null });
  });
});

describe('role and status toggles', () => {
  it('demotes an admin and promotes a player, with the lowercase values the server expects', () => {
    const admin = normalizePlayerRow({ ...serverRow, role: 'admin' })!;
    const player = normalizePlayerRow(serverRow)!;
    expect(toggledRole(admin.role)).toEqual({ role: 'Player', p_role: 'player' });
    expect(toggledRole(player.role)).toEqual({ role: 'Admin', p_role: 'admin' });
  });

  it('suspends an active account and reactivates a suspended one', () => {
    const active = normalizePlayerRow(serverRow)!;
    const suspended = normalizePlayerRow({ ...serverRow, status: 'suspended' })!;
    expect(toggledStatus(active.status)).toEqual({ status: 'Suspended', p_status: 'suspended' });
    expect(toggledStatus(suspended.status)).toEqual({ status: 'Active', p_status: 'active' });
  });
});

describe('playerInitials', () => {
  it('handles real names, the placeholder, and missing names', () => {
    expect(playerInitials('Ada Lovelace')).toBe('AL');
    expect(playerInitials(UNNAMED_PLAYER)).toBe('U');
    expect(playerInitials(null)).toBe('P');
    expect(playerInitials('')).toBe('P');
  });
});
