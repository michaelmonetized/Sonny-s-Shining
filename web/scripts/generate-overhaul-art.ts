/**
 * generate-overhaul-art.ts
 * Batched, reference-guided 1930s rubber-hose sprite sheet & painted backdrop generator.
 * Uses OpenRouter google/gemini-3-pro-image-preview (multimodal image+text -> image) with
 * canonical art/reference/*.jpeg plates so every character stays strictly on-model.
 *
 * - All character/prop/HUD/white-FX sheets use solid #FF00FF magenta chroma key.
 * - Pink parry FX sheet uses solid #00FF00 chroma green.
 * - Skips existing outputs unless --force or specific sheet id is passed.
 * - Writes full provenance metadata to _overhaul-raw/gen/provenance.json.
 *
 * Run from web/:  bun scripts/generate-overhaul-art.ts [sheet_id ...]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dir, "..", "..");
const OUT = join(ROOT, "_overhaul-raw", "gen");
mkdirSync(OUT, { recursive: true });

function loadOpenRouterKey(): string {
  if (process.env.OPENROUTER_API_KEY) return process.env.OPENROUTER_API_KEY.trim();
  const shared = "/Users/hustlelaunch/Projects/.env.shared";
  const txt = readFileSync(shared, "utf8");
  const m = txt.match(/^OPENROUTER_API_KEY=(.+)$/m);
  if (!m) throw new Error("OPENROUTER_API_KEY not found");
  return m[1].trim().replace(/^["']|["']$/g, "");
}

const API_KEY = loadOpenRouterKey();
const MODEL = "google/gemini-3-pro-image-preview";

interface SheetJob {
  id: string;
  aspectRatio: "16:9" | "4:3" | "1:1";
  refs: string[]; // paths relative to ROOT
  chroma: "magenta" | "green" | "none";
  prompt: string;
}

const STYLE_CHAR = `Authentic 1930s Fleischer / vintage hand-inked rubber-hose cartoon animation cel art. Confident varied-width pure black ink outlines (#0d0a07), crisp flat cel coloring with simple two-tone shadows, NO muddy gradients, NO 3D shading, NO watercolor wash on the characters, NO drop shadows on the ground, NO floor lines, NO labels, NO text borders, NO dividing grid lines. Every figure is completely separated with generous empty background margin between poses and all shoes/feet aligned along each row's baseline.`;

const MAGENTA_RULE = `CRITICAL BACKGROUND: Place ALL sprites on a 100% flat, uniform, solid bright pure magenta chroma-key background (#FF00FF, RGB 255,0,255) with ZERO gradients, ZERO vignette, ZERO paper texture, ZERO pink/magenta glow or tint on the characters, and ZERO text labels or grid boxes.`;

const GREEN_RULE = `CRITICAL BACKGROUND: Place ALL sprites on a 100% flat, uniform, solid bright pure chroma-green background (#00FF00, RGB 0,255,0) with ZERO gradients, ZERO vignette, ZERO text labels or grid boxes.`;

const SONNY_DESC = `SONNY (match the attached reference plate exactly): lanky 1930s cartoon hound dog with caramel-tan fur (#c68b43), warm cream snout (#f3e6c8), long floppy dark-brown/black-tipped ears, heavy droopy eyelids, white four-fingered cartoon gloves, cream short-sleeve bowling shirt with burgundy collar & sleeve piping, dark charcoal-grey pleated slacks with burgundy suspenders, oxblood-and-cream saddle shoes, thin caramel dog tail, and a frayed burgundy towel hanging from his back pocket.`;

const BERTIE_DESC = `BERTIE (match the attached reference plate exactly): big barrel-chested brown bear bartender with grey muzzle, black bow tie, black pinstripe vest over rolled-up cream shirt sleeves with gold sleeve garters, long cream bartender apron tied at waist, bare tan bear paws with claws (NOT gloves), expressive eyebrows.`;

const JOBS: SheetJob[] = [
  // 1. Colorize the 12 extracted clean poses from sonny-animation-sheet.jpeg
  {
    id: "sonny_rows23_colored",
    aspectRatio: "4:3",
    refs: ["_overhaul-raw/sheet-ink/sonny-rows23-ink-grid.png", "art/reference/sonny-color-turnaround.jpeg"],
    chroma: "magenta",
    prompt: `Colorize the EXACT 12 black-and-white Sonny poses from the first attached 4x3 grid image using the exact canonical colors from the second attached color turnaround plate (${SONNY_DESC}). Keep all 12 poses in the EXACT same 4 columns by 3 rows layout, exact proportions, exact hand-inked black outlines, and exact silhouettes: Row 1 = 4 rear-view walking poses (ensure the top of Sonny's caramel-tan head is cleanly closed with crisp black ink outline on all 4 rear-view poses, no gaps!); Row 2 = 3 side-view running poses facing right + 1 bowling windup pose; Row 3 = 4 remaining bowling swing poses with gleaming black bowling ball. ${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  // 2. Sonny front idles + front walk cycle (4x2)
  {
    id: "sonny_idles_walk_front",
    aspectRatio: "16:9",
    refs: ["art/reference/sonny-color-turnaround.jpeg"],
    chroma: "magenta",
    prompt: `Create a clean 4-columns by 2-rows 2D game sprite sheet (8 distinct full-body poses, identical standing height) of ${SONNY_DESC} Straight-on front-facing camera view (chest & toes facing viewer, head in slight classic cartoon turn).
ROW 1 (Front Idle animation — 4 frames, hands on hips, tiny "Sonny" script on left chest pocket):
- Col 1: Relaxed upright smug idle, hands on hips.
- Col 2: Rubber-hose breathing squash slightly lower, knees gently bent, floppy ears bobbing.
- Col 3: Eyes blinked shut mid-idle, slight upward chest inhale.
- Col 4: Confident smirk idle, slight hip sway.
ROW 2 (Front Walk cycle — 4 stride frames walking toward camera):
- Col 1: Left saddle shoe planted forward, right foot lifting behind, arms swinging naturally.
- Col 2: Passing squash frame, knees slightly bent, body dipping down slightly.
- Col 3: Right saddle shoe planted forward, left foot lifting behind, opposite arm swing.
- Col 4: Passing up-stride recoil, towel swaying at hip.
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  // 3. Sonny 8-frame side run cycle (4x2) — no legible pocket text so safely mirrorable!
  {
    id: "sonny_run_side_8",
    aspectRatio: "16:9",
    refs: ["art/reference/sonny-color-turnaround.jpeg", "art/reference/sonny-animation-sheet.jpeg"],
    chroma: "magenta",
    prompt: `Create a clean 4-columns by 2-rows 2D game sprite sheet (8 consecutive frames of ONE seamless looping rubber-hose run cycle, all facing RIGHT, identical character scale) of ${SONNY_DESC} Pure side profile facing right, omit any text on the shirt pocket so it can flip cleanly. Forward-leaning energetic 1930s cartoon sprint with floppy ears streaming backward, burgundy pocket towel flying behind, noodle arms & legs pumping with expressive squash-and-stretch:
ROW 1 (First half-stride, frames 1-4):
- Col 1 (Contact L): Right leg reaching far forward heel striking, left leg stretched back, body leaning forward.
- Col 2 (Down squash): Weight squashing onto planted front foot, knees deeply bent, head & ears lagging slightly down.
- Col 3 (Passing L): Front leg straight pushing off, back leg tucking high underneath, arms crossing torso.
- Col 4 (High push-off): Airborne stride stretch, back foot kicking high behind, forward glove thrusting out.
ROW 2 (Second half-stride, frames 5-8 — opposite legs/arms):
- Col 1 (Contact R): Left leg reaching far forward heel striking, right leg stretched back.
- Col 2 (Down squash R): Deep foot-plant squash, belly & ears bouncing with weight.
- Col 3 (Passing R): Opposite leg passing underneath, towel whipping upward.
- Col 4 (High push-off R): Airborne peak stretch launching into frame 1.
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  // 4. Sonny Dash smear + Light Punch + Towel catch/throw (4x2)
  {
    id: "sonny_dash_combat_side",
    aspectRatio: "16:9",
    refs: ["art/reference/sonny-color-turnaround.jpeg"],
    chroma: "magenta",
    prompt: `Create a clean 4-columns by 2-rows 2D game sprite sheet (8 distinct full-body action poses facing RIGHT, identical character scale, omit shirt text) of ${SONNY_DESC}
ROW 1 (Cuphead-style Rubber-Hose Dash sequence facing RIGHT):
- Col 1: Anticipation crouch — Sonny squashed low and coiled tightly back on his heels, eyes squinted determinedly.
- Col 2: Extreme horizontal dash smear #1 — Sonny stretched long horizontally shooting right, noodle limbs elongated with crisp black-and-cream comic speed smear streaks behind.
- Col 3: Horizontal dash smear #2 — secondary stretched darting silhouette mid-dash, ears & burgundy towel streaming straight back horizontally.
- Col 4: Dash snap-back landing — Sonny bracing feet forward skidding to a crisp stop, upright snap recovery.
ROW 2 (Side Combat & Towel actions facing RIGHT):
- Col 1: Light punch wind-up — coiled back with white-gloved right fist pulled behind shoulder, gritty grin.
- Col 2: Light punch strike — elongated rubber-hose straight punch thrusting giant white-gloved fist far right with comic punch smear.
- Col 3: Towel catch stance — both white-gloved hands holding his frayed burgundy towel stretched wide and taut overhead like a bullfighter/catcher net.
- Col 4: Towel whip-throw / shoot release — dynamic forward lunge whipping arm right as if launching a bottle or bowling ball, energetic follow-through!
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  // 5. Sonny Boss side view (crouch, jump, apex, land, idle, back idle, hurt, KO) (4x2)
  {
    id: "sonny_boss_reactions",
    aspectRatio: "16:9",
    refs: ["art/reference/sonny-color-turnaround.jpeg"],
    chroma: "magenta",
    prompt: `Create a clean 4-columns by 2-rows 2D game sprite sheet (8 distinct full-body poses, identical character scale, omit shirt text) of ${SONNY_DESC}
ROW 1 (Side-view Boss Fight platforming poses, facing RIGHT):
- Col 1: Defensive crouch / block — Sonny ducked low into a compact tight guard with white-gloved arms shielding his snout, ears flat.
- Col 2: Jump takeoff — Sonny stretched upward launching off his toes, arms raised, ears trailing down.
- Col 3: Mid-air jump apex curl — Sonny tucked into a classic bouncy 1930s rubber-hose mid-air curl/tuck, feet kicked up.
- Col 4: Landing squash — Sonny hitting the ground in a wide rubbery knee-bent squash, ears flapping outward.
ROW 2 (Idles & Damage/KO poses):
- Col 1: Side-profile ready idle facing RIGHT (relaxed jaunty bounce stance, fists loosely ready).
- Col 2: Straight-on REAR/BACK idle facing away from viewer (showing back of floppy ears, back of cream bowling shirt, single diagonal burgundy suspender strap with silver clip, back trouser pockets, caramel tail, frayed burgundy towel).
- Col 3: Hurt / taking a hit — Sonny knocked backward in shock, comic X-eyes, mouth open, white gloves thrown wide, floppy ears flying up.
- Col 4: K.O. / knocked out — Sonny sprawled flat dizzy on the floor with spiral/X eyes and tongue sticking out.
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  // 6. Sonny Front/Back room combat & towel poses (4x2)
  {
    id: "sonny_front_actions",
    aspectRatio: "16:9",
    refs: ["art/reference/sonny-color-turnaround.jpeg"],
    chroma: "magenta",
    prompt: `Create a clean 4-columns by 2-rows 2D game sprite sheet (8 distinct full-body poses, identical character scale) of ${SONNY_DESC}
ROW 1 (Straight-on FRONT-facing room combat poses):
- Col 1: Front light punch wind-up (fists cocked, determined scowl).
- Col 2: Front punch strike toward viewer (exaggerated foreshortened big white-gloved fist thrusting forward).
- Col 3: Front towel catch open (arms raised stretching frayed burgundy towel wide overhead between both white gloves).
- Col 4: Front towel hold triumphant (arms raised high holding up hands ready to hurl caught projectile, smug grin).
ROW 2 (Front heavy/hurt & Back combat poses):
- Col 1: Front heavy bowling swing release (wide dynamic lunge sweeping arm across front).
- Col 2: Front hurt knockback recoil (shocked X-eyes, leaning back, gloves splayed).
- Col 3: Rear/Back towel catch open (facing away, arms holding burgundy towel wide overhead).
- Col 4: Rear/Back punch strike (facing away, lunging forward throwing right white-gloved punch toward back wall).
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  // 7. Boss Bertie Idle/Taunt & Juggle Wind-up (4x2)
  {
    id: "bertie_idle_windup",
    aspectRatio: "16:9",
    refs: ["art/reference/bertie-turnaround.jpeg", "_overhaul-raw/gen/bertie_attacks_reactions.png"],
    chroma: "magenta",
    prompt: `Create a clean 4-columns by 2-rows 2D boss sprite sheet (8 large full-body poses, all facing RIGHT matching the second reference sheet's direction and exact bartender costume, identical tall heavy bear scale) of ${BERTIE_DESC} MANDATORY COSTUME ON EVERY SINGLE ONE OF THE 8 POSES (NEVER draw a naked bear!): dark brown bear with grey muzzle wearing his BLACK PINSTRIPE VEST, BLACK BOW TIE, ROLLED-UP CREAM SHIRT SLEEVES WITH GOLD SLEEVE GARTERS, AND LONG CREAM BARTENDER APRON tied in back, bare clawed brown bear paws & feet.
ROW 1 (Bertie Arms-Crossed Idle & Taunt cycle — put-upon stern bartender stance matching right side of turnaround plate):
- Col 1: Standing tall, burly bare brown arms folded tightly across black pinstripe vest, grumpy frown.
- Col 2: Heavy rubber-hose breathing squash slightly down, arms folded, tapping one clawed bear foot.
- Col 3: Leaning slightly back, arms crossed, skeptical raised eyebrow scowl.
- Col 4: Chest puffed out smugly with arms crossed, slight bounce.
ROW 2 (Bertie Juggle Attack Anticipation / Wind-Up sequence matching left side of turnaround plate):
- Col 1: Unfolding arms into a low crouched anticipation coil, sneaky wide toothy grin.
- Col 2: Big clawed paws swooping upward into juggling motion, joyful menace.
- Col 3: Both big paws raised high juggling enthusiastically, knees bent in squash.
- Col 4: Deep coiled wind-up leaning far back cocking right arm high before an explosive throw!
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  // 8. Boss Bertie Throws, Slide, Hurt, Steamed Enrage, KO & Fatality Ears (4x2)
  {
    id: "bertie_attacks_reactions",
    aspectRatio: "16:9",
    refs: ["art/reference/bertie-turnaround.jpeg"],
    chroma: "magenta",
    prompt: `Create a clean 4-columns by 2-rows 2D boss sprite sheet (8 large poses facing LEFT, identical heavy bear scale) of ${BERTIE_DESC}
ROW 1 (Fast Strikes & Low Slide Throw facing LEFT):
- Col 1: Explosive fast overhead throw strike — Bertie lunging forward left with massive stretched right paw whipping forward!
- Col 2: Throw follow-through — body twisted forward after release, apron flying, toothy grin.
- Col 3: Low slide-throw anticipation — crouched very low to the ground leaning back, right paw cocked low by the floor.
- Col 4: Low sweeping slide-throw strike — arm stretched far left skimming along floor level hurling low!
ROW 2 (Hurt, Steamed Enrage, KO & Trash-Can Fatality):
- Col 1: Hurt recoil — Bertie jolted back wide-eyed in pain, jaw dropped, paws thrown up.
- Col 2: "BERTIE'S STEAMED!" enraged phase transition — face flushed deep crimson-red, furious gritted teeth, puffed cheeks, body compressed tightly trembling with rage!
- Col 3: Dazed K.O. wobble — Bertie slumping sideways cross-eyed/dizzy with tongue out, apron rumpled, knees buckling.
- Col 4: Classic 1930s gag — Bertie stuffed head-first upside-down inside a dented silver metal speakeasy trash can with only his two brown bear feet and round ears/hind-paws sticking out, comical stars!
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  // 9. Waitress full animated sprite sheet (4x2)
  {
    id: "waitress_sheet",
    aspectRatio: "16:9",
    refs: ["art/reference/ensemble-characters.jpeg", "art/reference/berties-bustling-bubbles-keyart.jpeg"],
    chroma: "magenta",
    prompt: `Create a clean 4-columns by 2-rows 2D enemy sprite sheet (8 distinct full-body poses, identical character scale) of the 1930s BLACK-CAT MAID WAITRESS from item #1 of the attached Ensemble Characters plate: sleek black cartoon cat, cream muzzle mask, big classic 1930s pie-cut eyes, frilly white maid cap, black maid dress with white ruffled apron, white four-fingered gloves, black stockings & heels, swishing black tail, carrying a straw wooden broom.
ROW 1 (Idle & Walk cycles):
- Col 1: Front-facing jaunty idle holding broom upright, cheerful pie-eyed smile.
- Col 2: Side-view walk stride A facing RIGHT (brisk bouncy rubber-hose step, broom held across front, tail up).
- Col 3: Side-view walk stride B facing RIGHT (opposite legs & arms, body bobbing with squash).
- Col 4: Front-facing brisk walk stride toward viewer (one heel lifted, apron bouncing).
ROW 2 (Attack, Tray Throw, Hurt & KO):
- Col 1: Broom wind-up telegraph — angry narrowed pie-eyes, raising broom high overhead coiled back to strike!
- Col 2: Fast stretched broom sweep strike — lunging far right swinging broom with dramatic rubber-hose stretch!
- Col 3: Tray throw wind-up — holding a shiny round silver serving tray high overhead on one white-gloved hand, coiled to frisbee-toss it!
- Col 4: Hurt / K.O. knockback — shocked spinning X-eyes, maid cap popping off head, arms & legs flying backward!
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  // 10. Level 1 Crowd: Seated Patrons, Dancing Couples, Jazz Trio (4x2)
  {
    id: "level1_crowd_sheet",
    aspectRatio: "16:9",
    refs: ["art/reference/berties-bustling-bubbles-keyart.jpeg"],
    chroma: "magenta",
    prompt: `Create a clean 4-columns by 2-rows 2D game sprite sheet of the 1930s speakeasy crowd characters matching the attached Bertie's Bustling Bubbles keyart style:
ROW 1 (4 distinct seated animal speakeasy patron busts from waist up, smiling/chatting with cocktails, straight-on front view):
- Col 1: Grey cartoon wolf gentleman in vintage charcoal suit and burgundy tie, tipping head happily.
- Col 2: Ginger tabby cartoon cat flapper lady in velvet evening dress & headband, beaming pie-cut eyes.
- Col 3: Stocky brown cartoon bear patron in mustard cardigan & flat cap, chuckling warmly.
- Col 4: Sly cartoon raccoon patron in brown tweed jacket & fedora, grinning sideways.
ROW 2 (Full-body animated dancing couple & jazz band musicians):
- Col 1: Dancing couple frame A — dapper grey wolf in black tuxedo waltzing with stylish fox/cat lady in deep navy evening gown, swaying left.
- Col 2: Dancing couple frame B — same wolf & lady couple mid-twirl leaning right with joyful rubber-hose bounce.
- Col 3: 1930s cartoon jazz trumpet & saxophone musician playing passionately leaning back with puffed cheeks, golden brass horn.
- Col 4: 1930s cartoon jazz drummer swinging drumsticks excitedly behind a vintage cream-and-burgundy bass drum & brass cymbal.
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  // 11. Level 1 Painted Room Back Wall (Layer 0)
  {
    id: "level1_bg_room_wall",
    aspectRatio: "16:9",
    refs: ["art/reference/berties-bustling-bubbles-keyart.jpeg"],
    chroma: "none",
    prompt: `Paint a gorgeous, museum-grade 1930s Cuphead-style gouache and watercolor background painting of the STRAIGHT-ON FLAT BACK WALL of "Bertie's Bustling Bubbles" speakeasy, strictly faithful to the layout, palette, and architecture of the attached keyart plate — EXCEPT completely EMPTY of all characters and foreground furniture (NO Bertie, NO Sonny, NO waitresses, NO patrons, NO jazz band, NO tables, NO bar front counter).
Exact straight-on front-facing wall composition filling the entire 16:9 frame cleanly from left edge to right edge:
- Top: ornate dark mahogany crown molding & warm tin ceiling border with two glowing golden brass-and-crystal chandeliers hanging left and right, and the ornate round vintage speakeasy clock centered at top with a CLEAN BLANK CREAM DIAL (zero clock hands so live hands animate in code!).
- Left & right upper walls: warm aged ochre plaster with deep mahogany wainscot lower paneling, warm glowing wall sconces, and TWO rectangular night windows with glowing cyan-teal neon signs reading "HAPPY 1935" over a painterly midnight 1930s Art Deco city skyline outside.
- Center: tall mahogany back-bar cabinetry with glowing amber-lit liquor bottle shelves flanking a large bevelled vintage mirror (mirror reflects subtle soft warm glow, NO character reflections).
- Bottom 18% of image: seamless painted cream-and-charcoal vintage checkered speakeasy floor texture starting neatly along a crisp straight horizontal baseboard.
Rich hand-painted gouache brushstrokes, warm golden atmospheric lighting, subtle vintage warmth, ZERO text labels or watermarks.`,
  },
  // 12. Level 1 Painted Boss Arena Backdrop (True Side View)
  {
    id: "level1_bg_boss_arena",
    aspectRatio: "16:9",
    refs: ["art/reference/berties-bustling-bubbles-keyart.jpeg"],
    chroma: "none",
    prompt: `Paint a gorgeous 1930s Cuphead-style gouache and watercolor TRUE SIDE-VIEW BOSS FIGHT ARENA background of "Bertie's Bustling Bubbles" speakeasy, directly matching the architecture, warm amber lighting, burgundy velvet, and cyan neon of the attached keyart — completely EMPTY of characters (NO Bertie, NO Sonny, NO crowd).
Composition for a 2D side-scrolling boss fight:
- Upper 72% (background wall & mid-depth set): straight-on mahogany speakeasy back bar centered with sparkling painted liquor bottles, bevelled vintage mirror, long polished mahogany bar counter behind the arena, glowing teal "HAPPY 1935" neon windows left and right revealing midnight city skyline, two glowing brass-and-crystal chandeliers above, burgundy velvet booths tucked along the far flanks, ornate round clock centered at top with a CLEAN BLANK CREAM FACE (no clock hands).
- Lower 28% (playable fighting floor): wide, super-clean, well-lit warm-tinted black-and-cream checkered ballroom tile floor in gentle slight perspective with painterly scuffs and warm golden chandelier light pools across the center stage so characters pop with crisp contrast!
Rich painterly gouache depth, dark cozy edges, luminous warm center stage, ZERO characters, ZERO UI.`,
  },
  // 13. Level 1 Painted Props & Pickups (4x2)
  {
    id: "level1_props_sheet",
    aspectRatio: "16:9",
    refs: ["art/reference/berties-bustling-bubbles-keyart.jpeg"],
    chroma: "magenta",
    prompt: `Create a clean 4-columns by 2-rows 2D game prop sprite sheet (8 distinct richly hand-inked and painted 1930s speakeasy props, straight-on front-facing camera view) matching the attached Bertie's Bustling Bubbles keyart:
ROW 1:
- Col 1: Round speakeasy cocktail table draped in a warm cream scalloped tablecloth with a glowing warm amber table lamp and vintage martini glass on top.
- Col 2: Pair of dark mahogany bentwood café chairs facing slightly inward (drawn as a clean back-layer pair behind a round table).
- Col 3: Tufted deep-burgundy velvet diner booth seat with dark mahogany trim, seen straight-on.
- Col 4: Vintage mahogany bar stool with plush round tufted burgundy leather cushion and brass footrest.
ROW 2:
- Col 1: Ornate antique brass planter pot with lush painted green parlor palm fronds.
- Col 2: Raised curved wooden speakeasy jazz stage edge with draped crimson velvet theatre curtain on top right.
- Col 3: Shiny flat oval spilled champagne/water puddle on left & cluster of glinting broken glass shards on right (two tidy separate floor hazard pieces).
- Col 4: Classic 1930s cartoon health pickups — plump toasted hotdog with squiggly mustard on left & steaming wedge of cherry pie on right (clearly separated).
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  // 14. Level 1 Bar Counter Front + Layer 2 Silhouetted Foreground Corners + Smoke Wisps (2x2)
  {
    id: "level1_fg_and_barfront",
    aspectRatio: "16:9",
    refs: ["art/reference/berties-bustling-bubbles-keyart.jpeg"],
    chroma: "magenta",
    prompt: `Create a clean 2-columns by 2-rows 2D game layer sprite sheet (4 distinct widely separated painted 1930s speakeasy elements) matching the attached keyart:
- Top-Left (Col 1, Row 1): Long straight-on front view of a curved mahogany 1930s speakeasy BAR COUNTER FRONT with ornate wood paneling, brass footrail, polished bar top, and a couple tiny glasses/shakers — NO bartender behind it!
- Top-Right (Col 2, Row 1): Dark silhouetted LEFT FOREGROUND CORNER framing prop (cuphead-style dark umber/charcoal velvet curtain edge + silhouetted champagne bucket & corner railing sweeping along the left & bottom-left edge only, creating rich depth).
- Bottom-Left (Col 1, Row 2): Dark silhouetted RIGHT FOREGROUND CORNER framing prop (dark silhouetted jazz stage curtain drape & corner booth rim sweeping along the right & bottom-right edge only).
- Bottom-Right (Col 2, Row 2): Graceful curling 1930s cartoon speakeasy cigarette/cigar smoke wisp cloud ribbons painted in soft pale cream-grey with delicate vintage ink curls.
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  // 15. Shared FX: 4 Varied Muzzle Flashes + Hit Sparks + Dash/Foot Dust (4x2)
  {
    id: "fx_muzzle_hit_dust",
    aspectRatio: "16:9",
    refs: ["art/reference/sonny-color-turnaround.jpeg"],
    chroma: "magenta",
    prompt: `Create a clean 4-columns by 2-rows 2D cartoon VFX sprite sheet (8 distinct, bold 1930s hand-inked rubber-hose comic FX sprites, NO characters, NO pink/magenta anywhere inside the FX):
ROW 1 (4 DIFFERENT 1-2 frame MUZZLE FLASH / LAUNCH BURST shapes facing right — bright cream-white hot core, vibrant golden-yellow & warm orange edges, crisp black ink outline):
- Col 1: Spiky asymmetrical 6-point comic star muzzle burst.
- Col 2: Jagged triple-forked directional blast flare pointing right.
- Col 3: Puffy rounded smoke-ring + sharp inner flash pop.
- Col 4: Wide stretched lightning-bolt comic streak flash.
ROW 2 (Hit Sparks & Cartoon Dust Puffs — crisp hand-inked 1930s cel):
- Col 1: Intense golden-yellow and white comic HIT STARBURST with jagged ink rays (frame A).
- Col 2: Expanding broken star-ring & radial kinetic sparks (frame B).
- Col 3: Classic Cuphead-style hollow O-shaped puffy white inked DASH DUST RING puff (warm cream shading, bold black outline).
- Col 4: Billowing fluffy white inked footstep / slam impact DUST CLOUD puff cluster.
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  // 16. Shared FX: Enemy Death Explosion (3f) + Bertie Steam + Projectiles (4x2)
  {
    id: "fx_death_and_projectiles",
    aspectRatio: "16:9",
    refs: ["art/reference/bertie-turnaround.jpeg", "art/reference/sonny-color-turnaround.jpeg"],
    chroma: "magenta",
    prompt: `Create a clean 4-columns by 2-rows 2D cartoon VFX & projectile sprite sheet (8 distinct bold 1930s hand-inked cel sprites, NO pink/magenta anywhere inside the sprites):
ROW 1 (Multi-frame Cartoon Enemy Death Explosion & Boss Steam):
- Col 1: Explosion frame 1 — blazing white-and-gold radial starburst core with sharp black ink spikes.
- Col 2: Explosion frame 2 — massive billowing multi-lobe cream-white and warm-amber cartoon smoke cloud with little flying black ink stars.
- Col 3: Explosion frame 3 — dissipating swirling outer smoke rings and tiny scattered comic puffs.
- Col 4: Pressurized billowing white-and-silver cartoon STEAM CLOUD burst (for furious boss enrage steam!).
ROW 2 (Hand-Inked Level 1 Projectiles — bold readable silhouettes, crisp black outlines):
- Col 1: Spinning vintage green glass champagne bottle with luminous cyan-gold catchable aura sparkle around it.
- Col 2: Tumbling polished silver Art Deco cocktail shaker with crisp metallic cel highlights.
- Col 3: Gleaming golden cocktail martini glass with bright radiant gold catchable shimmer.
- Col 4: Spinning silver circular serving tray (top half) and glossy black 3-hole bowling ball with blazing amber speed-streak aura (bottom half), cleanly separated.
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  // 17. Shared FX: Vibrant Pink/Magenta Parry / Perfect Catch Starburst (2x2 on CHROMA GREEN)
  {
    id: "fx_parry_green",
    aspectRatio: "1:1",
    refs: ["art/reference/sonny-color-turnaround.jpeg"],
    chroma: "green",
    prompt: `Create a clean 2-columns by 2-rows 2D cartoon VFX sprite sheet (4 consecutive frames of a dazzling 1930s Cuphead-style PERFECT PARRY / CATCH STARBURST in vibrant hot-pink, magenta-rose, bright white core, and gold sparkles with bold crisp black ink outlines — ZERO green anywhere inside the FX):
- Top-Left (Frame 1): Compact blinding white-and-hot-pink 8-point flash core.
- Top-Right (Frame 2): Huge explosive jagged hot-pink & magenta comic starburst with bold electric spikes and cloud rings.
- Bottom-Left (Frame 3): Expanding vibrant magenta-pink shockwave ring with radial comic rays and white sparkle stars.
- Bottom-Right (Frame 4): Dissipating shimmering pink & gold star sparkles and puff wisps.
${STYLE_CHAR} ${GREEN_RULE}`,
  },
  // 18. Sonny-Original 1935 Title Cards & Painted HUD Frame (2x2)
  {
    id: "hud_and_title_cards",
    aspectRatio: "16:9",
    refs: ["art/reference/berties-bustling-bubbles-keyart.jpeg"],
    chroma: "magenta",
    prompt: `Create a clean 2-columns by 2-rows 2D UI & vintage 1935 silent-film / Fleischer cartoon title card sprite sheet (4 distinct hand-lettered / hand-inked elements — ZERO green/magenta inside the art):
- Top-Left (Col 1, Row 1): Dramatic hand-brush-lettered 1930s cartoon intro card reading "READY?" in big bold tilted distressed cream-white vintage lettering with thick ragged black ink outline and retro film texture.
- Top-Right (Col 2, Row 1): Explosive arched 1930s hand-lettered fight-start card reading "LAST CALL!" in bold vintage golden-cream brushed display lettering with heavy black ink shadow and action bursts.
- Bottom-Left (Col 1, Row 2): Triumphant arched 1930s hand-lettered boss victory card reading "KNOCKOUT!" in bold gleaming gold-and-cream distressed retro cartoon lettering with thick black ink outline.
- Bottom-Right (Col 2, Row 2): Ornate hand-inked 1930s Art Deco speakeasy parchment-and-brass HUD card plaque (wide empty cream parchment center with scalloped dark ink & gold corner flourishes, no text inside) plus a tiny glowing golden vintage cocktail-glass health icon neatly beside it.
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
];

function fileToDataUrl(absPath: string): string {
  const buf = readFileSync(absPath);
  const ext = absPath.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg";
  return `data:${ext};base64,${buf.toString("base64")}`;
}

async function generateOne(job: SheetJob): Promise<{ ok: boolean; path?: string; error?: string }> {
  const outPath = join(OUT, `${job.id}.png`);
  const content: Array<
    { type: "image_url"; image_url: { url: string } } | { type: "text"; text: string }
  > = [];
  for (const r of job.refs) {
    content.push({ type: "image_url", image_url: { url: fileToDataUrl(join(ROOT, r)) } });
  }
  content.push({ type: "text", text: job.prompt });

  const body = {
    model: MODEL,
    modalities: ["image", "text"],
    image_config: { aspect_ratio: job.aspectRatio },
    messages: [{ role: "user", content }],
  };

  const resp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://sonnys-shining.vercel.app",
      "X-Title": "Sonny's Shining Art Overhaul",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(180_000),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    return { ok: false, error: `HTTP ${resp.status}: ${errText.slice(0, 300)}` };
  }

  type ChatChoice = {
    message?: {
      images?: Array<{ image_url?: { url?: string }; url?: string }>;
      content?: Array<{ type?: string; image_url?: { url?: string } }> | string;
    };
  };
  const json = (await resp.json()) as { choices?: ChatChoice[] };
  const msg = json.choices?.[0]?.message;
  const imgUrl: string | undefined =
    msg?.images?.[0]?.image_url?.url ||
    msg?.images?.[0]?.url ||
    (Array.isArray(msg?.content) ? msg.content.find((c) => c.type === "image_url")?.image_url?.url : undefined);

  if (!imgUrl) {
    return { ok: false, error: `No image in response: ${JSON.stringify(msg).slice(0, 300)}` };
  }

  let buf: Buffer;
  if (imgUrl.startsWith("data:")) {
    const b64 = imgUrl.split(",")[1];
    buf = Buffer.from(b64, "base64");
  } else {
    const r2 = await fetch(imgUrl);
    buf = Buffer.from(await r2.arrayBuffer());
  }

  writeFileSync(outPath, buf);
  return { ok: true, path: outPath };
}

const args = process.argv.slice(2);
const force = args.includes("--force");
const filterIds = new Set(args.filter((a) => !a.startsWith("--")));
const selected = filterIds.size > 0 ? JOBS.filter((j) => filterIds.has(j.id)) : JOBS;

const provPath = join(OUT, "provenance.json");
const prov: Record<string, unknown> = existsSync(provPath) ? JSON.parse(readFileSync(provPath, "utf8")) : {};

// Bounded concurrency (3 at a time) so we batch cleanly & fast without hammering the endpoint
const CONCURRENCY = 3;
let cursor = 0;
let okCount = 0;
let failCount = 0;

async function worker() {
  while (cursor < selected.length) {
    const job = selected[cursor++];
    const outPath = join(OUT, `${job.id}.png`);
    if (!force && existsSync(outPath)) {
      console.log(`skip ${job.id} (exists)`);
      okCount++;
      continue;
    }
    const t0 = Date.now();
    console.log(`gen  ${job.id} (${job.aspectRatio}, ${job.refs.length} refs) ...`);
    try {
      const res = await generateOne(job);
      const sec = ((Date.now() - t0) / 1000).toFixed(1);
      if (res.ok) {
        okCount++;
        prov[job.id] = {
          model: MODEL,
          refs: job.refs,
          aspectRatio: job.aspectRatio,
          chroma: job.chroma,
          prompt: job.prompt,
          generatedAt: new Date().toISOString(),
        };
        writeFileSync(provPath, JSON.stringify(prov, null, 2));
        console.log(`OK   ${job.id} (${sec}s)`);
      } else {
        failCount++;
        console.error(`FAIL ${job.id} (${sec}s): ${res.error}`);
      }
    } catch (err) {
      failCount++;
      console.error(`ERR  ${job.id}:`, err);
    }
  }
}

await Promise.all(Array.from({ length: Math.min(CONCURRENCY, selected.length) }, () => worker()));
console.log(`Done: ${okCount} ok, ${failCount} failed`);
if (failCount > 0) process.exitCode = 1;
