import type { Level } from '@codegames/shared';
import { conductLevels } from './conduct';
import { outputEncodingLevels } from './output-encoding';
import { accessControlLevels } from './access-control';

/** Cyber Range Labs (region 11). Spec: docs/specs/cyber-range-labs.md. This order is the play order. */
export const cyberRangeLevels: Level[] = [...conductLevels, ...outputEncodingLevels, ...accessControlLevels];
