import { describe, expect, it } from 'vitest';
import { PLAYABLE_LANGUAGES } from '@codegames/shared';
import { sanitize } from '../../progress/store';
import { mergeProgress, trimForSync } from '../merge';

const T0 = Date.UTC(2025, 0, 1);
const T1 = T0 + 60_000;
const T2 = T0 + 120_000;

/** What sync.engine does on pull: sanitize the remote, merge, sanitize again. */
const pullMerge = (local: unknown, remote: unknown) => sanitize(mergeProgress(sanitize(local), sanitize(remote), { preferLocalPrefs: false }));

/** A save that sets every persisted field of the progress store. */
function fullSave() {
  return {
    language: 'python',
    xp: 120,
    completed: {
      python: { 'sequencing-1': { at: T0, attempts: 1, hintsUsed: 0, stars: 3, par: true } },
      javascript: { 'sequencing-2': { at: T1, attempts: 2, hintsUsed: 1, stars: 2 } },
      cybersecurity: { 'boss-security': { at: T2, attempts: 0, hintsUsed: 0, stars: 3 } },
    },
    attempts: { 'python:sequencing-2': 4 },
    hints: { 'javascript:sequencing-3': 2 },
    reveals: { 'python:sequencing-3': 1 },
    drafts: { 'python:sequencing-2': 'print(1)' },
    reflections: { 'python:sequencing-1': { text: 'It prints in order.', at: T0 } },
    errorCounts: { 'python:NameError': 3 },
    errorStreaks: { 'python:NameError': 1 },
    bestBelt: { python: 'white' },
    dailyGoal: 5,
    goalHistory: { '': 3, '2025-01-01': 5 },
    skin: 'mint',
    activity: { '2025-01-01': 4 },
    reviews: {
      python: { sequencing: { count: 2, at: T1, spaced: 1 } },
      javascript: {},
      cybersecurity: { output: { count: 1, at: T2 } },
    },
  };
}

describe('mergeProgress', () => {
  it('round-trips: merging a save with itself, or with an empty save, keeps every field', () => {
    const save = sanitize(fullSave());
    const synced = sanitize(trimForSync(save));
    expect(pullMerge(save, save)).toEqual(save);
    // (An unsanitized empty blob: sanitize() would fill in default preferences, which a remote wins.)
    expect(sanitize(mergeProgress(save, {}))).toEqual(save);
    // A fresh device keeps everything but the device-only drafts.
    expect(pullMerge({}, synced)).toEqual({ ...save, drafts: {} });
  });

  it('covers every field the store persists (a new store field must be merged too)', () => {
    const save = sanitize(trimForSync(sanitize(fullSave())));
    const merged = pullMerge({}, save) as Record<string, unknown>;
    for (const key of Object.keys(sanitize({}))) {
      if (key === 'drafts') continue; // device-only, never synced
      expect(merged[key], `field ${key}`).toEqual((save as Record<string, unknown>)[key]);
    }
  });

  it('keeps cybersecurity completions and merges every playable language', () => {
    const local = { completed: { cybersecurity: { 'boss-security': { at: T2, attempts: 0, hintsUsed: 0, stars: 2 } } } };
    const remote = { completed: { cybersecurity: { 'sequencing-1': { at: T0, attempts: 1, hintsUsed: 0, stars: 3 } } } };
    const merged = pullMerge(local, remote);
    expect(Object.keys(merged.completed!).sort()).toEqual([...PLAYABLE_LANGUAGES].sort());
    expect(merged.completed!.cybersecurity).toEqual({
      'boss-security': { at: T2, attempts: 0, hintsUsed: 0, stars: 2 },
      'sequencing-1': { at: T0, attempts: 1, hintsUsed: 0, stars: 3 },
    });
  });

  it('merges one completion from both sides: earliest time, best stars, par from either', () => {
    const local = { completed: { python: { 'sequencing-1': { at: T1, attempts: 0, hintsUsed: 0, stars: 3 } } } };
    const remote = { completed: { python: { 'sequencing-1': { at: T0, attempts: 5, hintsUsed: 2, stars: 1, par: true } } } };
    expect(pullMerge(local, remote).completed!.python['sequencing-1']).toEqual({ at: T0, attempts: 5, hintsUsed: 2, stars: 3, par: true });
  });

  it('merges spaced reviews per language and concept instead of flattening them', () => {
    const local = { reviews: { python: { sequencing: { count: 2, at: T2 }, output: { count: 1, at: T0 } } } };
    const remote = {
      reviews: { python: { sequencing: { count: 3, at: T1, spaced: 2 } }, cybersecurity: { comments: { count: 1, at: T1 } } },
    };
    expect(pullMerge(local, remote).reviews).toEqual({
      python: { sequencing: { count: 3, at: T2, spaced: 2 }, output: { count: 1, at: T0 } },
      javascript: {},
      cybersecurity: { comments: { count: 1, at: T1 } },
    });
  });

  it('keeps remote-only attempts, hints, reveals and goal history', () => {
    const remote = {
      attempts: { 'python:sequencing-2': 4 },
      hints: { 'javascript:sequencing-3': 2 },
      reveals: { 'python:sequencing-3': 1 },
      goalHistory: { '': 3, '2025-01-01': 5 },
      dailyGoal: 5,
    };
    const merged = pullMerge({ attempts: { 'python:sequencing-2': 1, 'python:sequencing-1': 2 }, hints: { 'javascript:sequencing-3': 3 } }, remote);
    expect(merged.attempts).toEqual({ 'python:sequencing-2': 4, 'python:sequencing-1': 2 });
    expect(merged.hints).toEqual({ 'javascript:sequencing-3': 3 });
    expect(merged.reveals).toEqual({ 'python:sequencing-3': 1 });
    expect(merged.goalHistory).toEqual({ '': 3, '2025-01-01': 5 });
    expect(merged.dailyGoal).toBe(5);
  });

  it('takes the max of counters and xp, and the later reflection', () => {
    const local = {
      xp: 50,
      activity: { '2025-01-01': 2, '2025-01-02': 1 },
      errorCounts: { 'python:NameError': 5 },
      reflections: { 'python:sequencing-1': { text: 'old', at: T0 } },
    };
    const remote = {
      xp: 80,
      activity: { '2025-01-01': 3 },
      errorCounts: { 'python:NameError': 2, 'python:TypeError': 1 },
      reflections: { 'python:sequencing-1': { text: 'new', at: T1 } },
    };
    const merged = pullMerge(local, remote);
    expect(merged.xp).toBe(80);
    expect(merged.activity).toEqual({ '2025-01-01': 3, '2025-01-02': 1 });
    expect(merged.errorCounts).toEqual({ 'python:NameError': 5, 'python:TypeError': 1 });
    expect(merged.reflections).toEqual({ 'python:sequencing-1': { text: 'new', at: T1 } });
  });

  it('keeps the highest belt per language, cybersecurity included', () => {
    const merged = pullMerge({ bestBelt: { python: 'yellow', javascript: 'white' } }, { bestBelt: { python: 'white', javascript: 'orange' } });
    expect(merged.bestBelt).toEqual({ python: 'yellow', javascript: 'orange' });
  });

  it('applies preferences from the preferred side', () => {
    const local = { language: 'python', skin: 'mint', dailyGoal: 1, goalHistory: { '2025-01-01': 1 } };
    const remote = { language: 'javascript', dailyGoal: 5, goalHistory: { '2025-01-01': 5 } };
    expect(mergeProgress(local, remote, { preferLocalPrefs: false })).toMatchObject({ language: 'javascript', skin: 'mint', dailyGoal: 5, goalHistory: { '2025-01-01': 5 } });
    expect(mergeProgress(local, remote, { preferLocalPrefs: true })).toMatchObject({ language: 'python', skin: 'mint', dailyGoal: 1, goalHistory: { '2025-01-01': 1 } });
  });

  it('is idempotent and order-independent for progress data', () => {
    const a = sanitize(fullSave());
    const b = sanitize({
      xp: 300,
      completed: { python: { 'sequencing-1': { at: T1, attempts: 0, hintsUsed: 0, stars: 2 } }, cybersecurity: { 'sequencing-3': { at: T0, attempts: 0, hintsUsed: 0 } } },
      reviews: { javascript: { comments: { count: 4, at: T2, spaced: 3 } } },
      attempts: { 'python:sequencing-2': 9 },
      bestBelt: { javascript: 'white' },
      activity: { '2025-01-02': 2 },
    });
    // Preferences are "preferred side wins", so only the progress data is order-independent.
    const progress = (s: ReturnType<typeof sanitize>) => {
      const { language: _l, skin: _s, dailyGoal: _d, goalHistory: _g, drafts: _x, ...rest } = s;
      return rest;
    };
    const once = pullMerge(a, b);
    expect(progress(pullMerge(once, b))).toEqual(progress(once));
    expect(progress(pullMerge(once, a))).toEqual(progress(once));
    expect(progress(pullMerge(b, a))).toEqual(progress(once));
    expect(pullMerge(once, once)).toEqual(once);
  });

  it('keeps local drafts and the store actions', () => {
    const action = () => undefined;
    const merged = mergeProgress({ drafts: { 'python:sequencing-1': 'x' }, setSkin: action }, { xp: 1 });
    expect(merged.drafts).toEqual({ 'python:sequencing-1': 'x' });
    expect(merged.setSkin).toBe(action);
  });

  it('ignores a __proto__ key in a remote blob', () => {
    const remote = JSON.parse('{"attempts": {"__proto__": {"polluted": 1}}}');
    const merged = mergeProgress({}, remote);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.keys(merged.attempts)).toEqual([]);
  });
});
