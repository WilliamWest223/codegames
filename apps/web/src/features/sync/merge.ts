// apps/web/src/features/sync/merge.ts
// Pure, deterministic merging of local progress state with remote snapshot data.
//
// Every persisted field of the progress store (features/progress/store.ts) is merged here, one by
// one. A field that is not listed falls through from `local` untouched, so a remote-only value
// would be lost: when a field is added to the store, add it here too (merge.test.ts checks this).

import { PLAYABLE_LANGUAGES } from '@codegames/shared';
import { BELTS } from '@codegames/curriculum';

export interface MergeOptions {
  preferLocalPrefs?: boolean;
}

// `any`: inputs are untrusted blobs (sanitized by the caller before and after the merge), and the
// local side also carries the store's action functions, so no single store type fits.
type Obj = Record<string, any>;

const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {});
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/** Union of two maps; `pick` decides a key present on both sides. */
function unionWith(a: unknown, b: unknown, pick: (x: any, y: any) => any): Obj {
  const out: Obj = {};
  for (const [k, v] of Object.entries(obj(a))) if (k !== '__proto__') out[k] = v;
  for (const [k, v] of Object.entries(obj(b))) {
    if (k === '__proto__') continue;
    out[k] = Object.hasOwn(out, k) ? pick(out[k], v) : v;
  }
  return out;
}

const maxOf = (x: unknown, y: unknown) => Math.max(num(x), num(y));

/** Both sides' completions of one level: earliest completion, best stars, par if either got it. */
function mergeCompletion(a: Obj, b: Obj): Obj {
  const first = num(a.at) <= num(b.at) ? a : b;
  const out: Obj = { at: first.at, attempts: first.attempts, hintsUsed: first.hintsUsed };
  // A missing `stars` means a legacy completion, which counts as three stars.
  if (a.stars !== undefined || b.stars !== undefined) out.stars = Math.max(a.stars ?? 3, b.stars ?? 3);
  if (a.par || b.par) out.par = true;
  return out;
}

/** Both sides' review record of one concept: highest count, latest time, most spaced reviews. */
function mergeReview(a: Obj, b: Obj): Obj {
  const out: Obj = { count: maxOf(a.count, b.count), at: maxOf(a.at, b.at) };
  if (a.spaced !== undefined || b.spaced !== undefined) out.spaced = maxOf(a.spaced, b.spaced);
  return out;
}

const beltRank = (id: unknown) => BELTS.findIndex((b) => b.id === id);

export function mergeProgress(local: any, remote: any, opts: MergeOptions = {}): any {
  if (!remote || typeof remote !== 'object') return { ...local };
  if (!local || typeof local !== 'object') return { ...remote };

  // Starting from `local` keeps device-only fields (drafts) and the store's actions.
  const merged: Obj = { ...local };

  // Preferences: one side wins as a whole.
  const [pref, other] = opts.preferLocalPrefs ? [local, remote] : [remote, local];
  merged.language = pref.language ?? other.language ?? null;
  merged.skin = pref.skin ?? other.skin ?? 'default';
  merged.dailyGoal = pref.dailyGoal ?? other.dailyGoal ?? 3;
  // Goal changes per day: union, the preferred side wins a day both changed.
  merged.goalHistory = unionWith(other.goalHistory, pref.goalHistory, (_o, p) => p);

  // XP: cosmetic client XP takes max
  merged.xp = maxOf(local.xp, remote.xp);

  // Per-language maps: every playable language, not a hard-coded subset.
  merged.completed = {};
  merged.reviews = {};
  for (const lang of PLAYABLE_LANGUAGES) {
    merged.completed[lang] = unionWith(obj(local.completed)[lang], obj(remote.completed)[lang], mergeCompletion);
    merged.reviews[lang] = unionWith(obj(local.reviews)[lang], obj(remote.reviews)[lang], mergeReview);
  }

  // Counters: union with max values
  for (const field of ['attempts', 'hints', 'errorCounts', 'errorStreaks', 'activity'] as const) {
    merged[field] = unionWith(local[field], remote[field], maxOf);
  }

  // Revealed answers: a reveal on either device counts.
  merged.reveals = unionWith(local.reveals, remote.reveals, (x, y) => (x === 1 || y === 1 ? 1 : maxOf(x, y)));

  // Reflections: later timestamp wins (local on a tie)
  merged.reflections = unionWith(local.reflections, remote.reflections, (l, r) => (num(r?.at) > num(l?.at) ? r : l));

  // Best belt: keep the highest belt attained on either device
  merged.bestBelt = {};
  for (const lang of PLAYABLE_LANGUAGES) {
    const l = obj(local.bestBelt)[lang];
    const r = obj(remote.bestBelt)[lang];
    const best = beltRank(r) > beltRank(l) ? r : (l ?? r);
    if (best !== undefined) merged.bestBelt[lang] = best;
  }

  return merged;
}

/** Strips device-only fields (drafts) before sending to server */
export function trimForSync(data: any): any {
  if (!data || typeof data !== 'object') return {};
  const copy = { ...data };
  delete copy.drafts;
  delete copy.draftsAt;
  return copy;
}
