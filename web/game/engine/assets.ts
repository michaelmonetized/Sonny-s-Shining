/** Image loading gate: every PNG/JPG is fetched and decoded before the game starts. */
export const ASSET_IDS = [
  "keyart-full.jpg",
  "wall-room.jpg",
  "wall-barfront.png",
  "bertie-juggle.png",
  "bertie-crossed.png",
  "bertie-ears.png",
  "prop-bottle.png",
  "prop-bottle2.png",
  "prop-shaker.png",
  "prop-martini.png",
  "sonny-bowl.png",
  "sonny-rear.png",
  "lucy-front.png",
  "lucy-rear.png",
  "ens-waitresses.png",
  "letter-berties.png",
  "letter-bertie.png",
  "letter-sonny.png",
] as const;

export type AssetId = (typeof ASSET_IDS)[number];
export type Assets = Partial<Record<AssetId, HTMLImageElement>>;

export const ASSET_BASE = "/game/canon/";

export async function loadAssets(onProgress: (done: number, total: number) => void): Promise<Assets> {
  const out: Assets = {};
  let done = 0;
  await Promise.all(
    ASSET_IDS.map(async (id) => {
      const img = new Image();
      img.decoding = "async";
      img.src = ASSET_BASE + id;
      try {
        await img.decode();
        out[id] = img;
      } catch {
        // missing optional asset: renderers fall back to code art
      }
      done++;
      onProgress(done, ASSET_IDS.length);
    }),
  );
  return out;
}
