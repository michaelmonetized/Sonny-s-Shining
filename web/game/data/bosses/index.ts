import type { BossDef, BossId } from "../types";
import { BERTIE_BOSS } from "./bertie";
import { BESSIE_BOSS } from "./bessie";
import { CHARLIE_BOSS } from "./charlie";
import { DESI_BOSS } from "./desi";
import { HARRY_BOSS } from "./harry";
import { IVY_BOSS } from "./ivy";
import { KEWPIE_BOSS } from "./kewpie";
import { TIPPI_BOSS } from "./tippi";

export const BOSSES: Record<BossId, BossDef> = {
  bertie: BERTIE_BOSS,
  charlie: CHARLIE_BOSS,
  desi: DESI_BOSS,
  tippi: TIPPI_BOSS,
  bessie: BESSIE_BOSS,
  harry: HARRY_BOSS,
  ivy: IVY_BOSS,
  kewpie: KEWPIE_BOSS,
};

export const ALL_BOSSES: readonly BossDef[] = [
  BERTIE_BOSS,
  CHARLIE_BOSS,
  DESI_BOSS,
  TIPPI_BOSS,
  BESSIE_BOSS,
  HARRY_BOSS,
  IVY_BOSS,
  KEWPIE_BOSS,
];

export function getBoss(id: BossId): BossDef {
  return BOSSES[id];
}
