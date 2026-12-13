import type { BossId, LevelDef } from "../types";
import { BERTIE_LEVEL } from "./bertie";
import { BESSIE_LEVEL } from "./bessie";
import { CHARLIE_LEVEL } from "./charlie";
import { DESI_LEVEL } from "./desi";
import { HARRY_LEVEL } from "./harry";
import { IVY_LEVEL } from "./ivy";
import { KEWPIE_LEVEL } from "./kewpie";
import { TIPPI_LEVEL } from "./tippi";

export const LEVELS: Record<BossId, LevelDef> = {
  bertie: BERTIE_LEVEL,
  charlie: CHARLIE_LEVEL,
  desi: DESI_LEVEL,
  tippi: TIPPI_LEVEL,
  bessie: BESSIE_LEVEL,
  harry: HARRY_LEVEL,
  ivy: IVY_LEVEL,
  kewpie: KEWPIE_LEVEL,
};

export const ALL_LEVELS: readonly LevelDef[] = [
  BERTIE_LEVEL,
  CHARLIE_LEVEL,
  DESI_LEVEL,
  TIPPI_LEVEL,
  BESSIE_LEVEL,
  HARRY_LEVEL,
  IVY_LEVEL,
  KEWPIE_LEVEL,
];

export function getLevel(id: BossId): LevelDef {
  return LEVELS[id];
}
