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

const CHARLIE_DESC = `CHARLIE & MOUSE CHEF (match the attached turnaround plate exactly — treat the pair as ONE unified boss silhouette!): massive bright vermilion-red 1930s cartoon crab with cream underbelly, long flowing golden-blonde pompadour hair streaming across his back, twin white stalked eyes with black pupils, giant snapping red-shell pincers with BRIGHT ORANGE outer claw tips (#e87a24), six jointed crab legs, ridden atop his blonde hair by a tiny grey-furred MOUSE CHEF wearing a tall puffy white chef toque hat, tailored black tuxedo tailcoat, white shirt & black bow tie, curly black handlebar mustache, white four-fingered cartoon gloves, pink inner ears, bare pink mouse feet, and a long pink mouse tail, holding TAN ROPE/LEATHER REINS looped onto Charlie's shell/hair!`;

const DESI_DESC = `DESI (match the attached turnaround plate exactly): tall pompous dark bottle-green/black 1930s cartoon rooster slumlord with subtle sage-green neck feather flecks, bright crimson-red comb and wattle, sharp yellow beak with a curly BLACK handlebar pencil mustache, lush flowing warm amber-orange tail feathers, wearing a TEAL-BLUE silk smoking robe with MUSTARD-GOLD shawl lapel, cuffs, and tied waist sash, crisp gold "DDD." monogram embroidered on his chest (MUST read forward "DDD." cleanly — NEVER backwards!), bare dark bottle-green four-fingered hands (NO gloves), yellow scaly rooster legs with spurs, and pointed curled-toe teal slippers.`;

const TIPPI_DESC = `TIPPI (match the attached turnaround plate exactly): sleek dramatic 1930s cabaret raven femme fatale with dusty violet-slate body plumage, massive glossy black-and-deep-violet feathered raven wings with subtle lavender feather highlights, tiny tilted black top hat perched on her head feathers, sharp yellow beak, piercing slit-yellow eyes with purple-plum eyeshadow and tiny black beauty mark on her cheek, glossy black buckled corset bodysuit with 3 silver rectangular center buckles, long glossy black opera gloves with sharp silver talons, and glossy charcoal-black thigh-high stiletto boots. ZERO green anywhere in her palette.`;

const BESSIE_DESC = `BESSIE (match the attached turnaround plate exactly): sleek stylish 1930s black cartoon ballroom DJ cat with slate-grey muzzle and inner ears, big golden-amber eyes with purple eyeshadow, tiny pink triangular nose, cheek beauty mark, swishing curly black cat tail, WHITE HEART-SHAPED CHEST FUR TUFT framed by a plunging V-neck sparkling PURPLE-VIOLET sequin flapper mini-dress, chunky dark-purple platform ankle boots, bare sleek black cat hands (NO gloves), and silver over-ear DJ headphones. ZERO green anywhere in her palette.`;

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

  /* ================================================================ LEVEL 2 — CHARLIE'S CRACKING CANTINA */
  {
    id: "charlie_boss_idle_windup",
    aspectRatio: "16:9",
    refs: ["art/reference/charlie-turnaround.jpeg"],
    chroma: "magenta",
    prompt: `Create a clean 4-columns by 2-rows 2D boss sprite sheet (8 large full-body poses, ALL facing LEFT matching the fighting pose on the left of the turnaround plate, identical heavy crab-and-mouse scale) of ${CHARLIE_DESC}
ROW 1 (Charlie & Mouse Chef Smug Idle & Taunt cycle — facing LEFT, crab smiling smugly like the right turnaround pose, Mouse Chef standing tall on top holding tan reins & gesturing proudly):
- Col 1: Smug calm crab idle with raised orange-tipped pincer, Mouse Chef standing tall holding tan reins and raising one white-gloved finger.
- Col 2: Bouncy rubber-hose breathing squash slightly lower, blonde hair swaying, crab legs flexing.
- Col 3: Crab snapping big orange-tipped claw proudly left, Mouse Chef twirling his black handlebar mustache with smug grin.
- Col 4: Chest puffed out smug bounce, Mouse Chef saluting playfully while holding reins.
ROW 2 (Attack Anticipation Wind-Ups — facing LEFT):
- Col 1: Skillet juggle wind-up A — Mouse Chef gripping tan reins in left glove and lifting a dark cast-iron frying pan high with right glove, crab grinning wide.
- Col 2: Skillet juggle wind-up B — Mouse Chef coiled far back ready to hurl skillet left, crab claws raised enthusiastically.
- Col 3: Low scuttle-charge & foam-wave anticipation A — Charlie crab crouching VERY LOW and flat to the floor, teeth bared with white foam bubbling at mouth, Mouse Chef hunkered down clutching reins tight.
- Col 4: Deep coiled low foaming crouch B — crab pressed even lower to floor trembling to charge or blast foam left, bright orange claws tucked low!
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  {
    id: "charlie_boss_attacks_reactions",
    aspectRatio: "16:9",
    refs: ["art/reference/charlie-turnaround.jpeg", "_overhaul-raw/gen/charlie_boss_idle_windup.png"],
    chroma: "magenta",
    prompt: `Create a clean 4-columns by 2-rows 2D boss sprite sheet (8 large full-body poses, identical crab+mouse scale) matching BOTH attached reference sheets with 100% costume/hair consistency:
NON-NEGOTIABLE VISUAL LOCK ON ALL 8 POSES (NEVER omit the blonde hair or the Mouse Chef on ANY pose!):
1. CHARLIE CRAB ALWAYS WEARS HIS HUGE FLOWING GOLDEN-BLONDE WIG/HAIR draped across the top of his red shell on ALL 8 POSES (exactly like both attached sheets — NEVER a bald crab!). Bright red shell, cream underside, tall white stalked eyes, bright orange outer pincer claw tips, six red crab legs.
2. TINY GREY MOUSE CHEF IS ALWAYS PRESENT RIDING ATOP THE BLONDE HAIR ON ALL 8 POSES: grey-furred mouse with pink inner ears, curly BLACK HANDLEBAR MUSTACHE, tall white chef toque, BLACK TUXEDO TAILCOAT + white shirt + black bow tie, white gloves holding tan leather reins!
ROW 1 (Active Attacks):
- Col 1: Fast skillet throw strike — grey Mouse Chef atop Charlie's flowing blonde hair whipping a dark cast-iron frying pan forward, Charlie snapping orange pincer!
- Col 2: Low Scuttle-Charge lunge A — Charlie crab (with flowing blonde hair streaming back!) crouched very low & flat racing sideways with frantic crab legs, foaming mouth, grey Mouse Chef clutching tan reins!
- Col 3: Low Scuttle-Charge lunge B — alternate low flat horizontal crab scuttle frame with blonde hair streaming behind and ink speed lines!
- Col 4: Foaming Wave Roar — Charlie (with full golden-blonde hair!) jaws wide blasting frothy white-and-cyan foam bubbles, grey Mouse Chef bracing on top!
ROW 2 (Hurt, Boiling Point Enrage, KO & Fatality Stock-Pot Gag):
- Col 1: Hurt recoil — Charlie (with blonde hair!) jolted back wide-eyed with crooked eyestalks, grey Mouse Chef clinging to his blonde hair in shock as his tall white chef toque pops into the air!
- Col 2: "BOILING POINT!" enraged phase shift — Charlie (with wild spiked-up golden-blonde hair!) flushed deep crimson-red, furious foaming gritted teeth, raised claws, grey Mouse Chef shaking fist furiously!
- Col 3: Dazed K.O. wobble — Charlie (with messy golden-blonde hair!) slumped sideways with spiral dizzy eyestalks and tongue hanging out, dizzy grey Mouse Chef slumped on top.
- Col 4: Fatality gag ("SPECIAL OF THE DAY") — Charlie crab (with blonde hair & orange claws!) AND grey tuxedo Mouse Chef (in chef toque) stuffed hilariously together inside a gleaming silver-grey aluminum kitchen STOCK POT with two handles and yellow stars!
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  {
    id: "kitchen_rat_sheet",
    aspectRatio: "16:9",
    refs: ["art/reference/ensemble-characters.jpeg"],
    chroma: "magenta",
    prompt: `Create a clean 4-columns by 2-rows 2D enemy sprite sheet (8 distinct full-body poses, identical character scale) of the 1930s KITCHEN RAT from item #2 ("KITCHEN STAFF") of the attached Ensemble Characters plate: scruffy grey-brown cartoon kitchen rat with big round ears with pink inner ears, big toothy mischievous grin, tall puffy white chef toque hat, double-breasted white chef jacket with dark buttons, grey pants, bare pink rat feet (NO shoes!), long curling pink rat tail, consistently holding a dark cast-iron frying pan!
ROW 1 (Idle & Walk cycles):
- Col 1: Front-facing jaunty idle holding cast-iron frying pan at side, big toothy grin.
- Col 2: Side-view brisk walk stride A facing RIGHT (bouncy rubber-hose step, frying pan held ready, pink tail curling behind).
- Col 3: Side-view brisk walk stride B facing RIGHT (opposite legs & arms, energetic squash).
- Col 4: Front-facing brisk walk stride toward viewer (one bare pink foot lifted, chef toque bobbing).
ROW 2 (Melee Swing, Pan Throw, Hurt & KO):
- Col 1: Frying-pan wind-up telegraph — angry scowl, pulling cast-iron frying pan high overhead coiled back to wallop!
- Col 2: Fast stretched frying-pan swing strike — lunging far right slamming frying pan forward with dynamic rubber-hose stretch!
- Col 3: Pan throw wind-up — holding cast-iron frying pan high overhead coiled back ready to fling it like a frisbee!
- Col 4: Hurt / K.O. knockback — shocked comic X-eyes, tall white chef toque popping off head, bare pink feet flying backward!
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  {
    id: "level2_props_and_fg",
    aspectRatio: "16:9",
    refs: ["art/reference/charlie-turnaround.jpeg", "art/reference/berties-bustling-bubbles-keyart.jpeg"],
    chroma: "magenta",
    prompt: `Create a clean 4-columns by 2-rows 2D game prop & foreground sprite sheet (8 distinct widely separated richly hand-inked 1930s back-alley cartoon props matching the bold black-ink gouache style of the attached plates, straight-on camera view):
ROW 1:
- Col 1: Heavy battered dark-green metal 1930s alley DUMPSTER with hinged lid slightly ajar showing a cartoon fishbone & bottle cap, bold ink rivets.
- Col 2: Tidy stack of weathered wooden 1930s kitchen supply CRATES & cardboard boxes ("FRESH" stencil hint, no gibberish) tied with twine.
- Col 3: Flat top-down/isometric cast-iron alley STEAM VENT GRATE embedded in wet cobblestones with subtle amber-yellow warning glint between iron bars.
- Col 4: TWO clearly separated flying skillet projectiles stacked vertically with generous magenta gap between them: TOP = spinning dark cast-iron FRYING PAN; BOTTOM = gleaming radiant GOLDEN CHEF SKILLET with warm gold shine!
ROW 2:
- Col 1: Vintage 1930s dark-green GARBAGE TRUCK COMPACTOR seen in side profile facing right with big rubber tires, boxy steel hopper, and glowing warm yellow headlights.
- Col 2: Billowing frothy white-and-pale-cyan CRAB FOAM BUBBLE CLUSTER projectile (crisp hand-inked soap/crab bubbles, bold silhouette).
- Col 3: Dark silhouetted LEFT FOREGROUND CORNER framing prop (Cuphead-style dark charcoal-navy alley brick corner, silhouetted trash can & drainpipe hugging the bottom-left edge only).
- Col 4: Dark silhouetted RIGHT FOREGROUND CORNER framing prop (dark silhouetted alley fire-escape pipe & stacked crate corner hugging the bottom-right edge only).
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  {
    id: "level2_bg_room_wall",
    aspectRatio: "16:9",
    refs: ["art/reference/berties-bustling-bubbles-keyart.jpeg", "art/reference/charlie-turnaround.jpeg"],
    chroma: "none",
    prompt: `Paint a gorgeous museum-grade 1930s Cuphead-style gouache and watercolor background painting of the STRAIGHT-ON FLAT BACK WALL of "Charlie's Cracking Cantina" moonlit back alley, completely EMPTY of characters and foreground obstacles (NO Charlie, NO Sonny, NO rats, NO dumpsters in center).
Exact straight-on front-facing FULL-BLEED edge-to-edge painting filling 100% of the 16:9 canvas with ZERO white/parchment margin or outer border:
- Upper sky: deep midnight-indigo 1930s starry night sky with a huge luminous pale-cream FULL MOON centered high above distant silhouetted Art Deco city roofs.
- Left & right flanks: towering weathered terracotta-red 1930s brick alley building walls with iron drainpipes; on the left brick wall, a dark green metal cantina service door beneath a warm glowing vintage amber marquee sign reading "CHARLIE'S".
- Center mid-wall: tall black wrought-iron alley picket fence spanning across the alley center, with the looming dark-green silhouette of a 1930s garbage truck parked behind the bars showing two warm glowing amber headlights.
- Center overhead: a single bare vintage tungsten light bulb dangling on a black cord casting a cozy warm golden pool down the center alley.
- Bottom 18% of image: crisp straight horizontal alley curb/baseboard transitioning cleanly to wet midnight cobblestones.
Rich painterly 1930s gouache brushwork, bold noir moonlit blues & warm tungsten contrast, ZERO characters, ZERO UI.`,
  },
  {
    id: "level2_bg_boss_arena",
    aspectRatio: "16:9",
    refs: ["art/reference/berties-bustling-bubbles-keyart.jpeg", "art/reference/charlie-turnaround.jpeg"],
    chroma: "none",
    prompt: `Paint a gorgeous 1930s Cuphead-style gouache and watercolor TRUE SIDE-VIEW BOSS FIGHT ARENA background of "Charlie's Cracking Cantina" Moonlit Back Alley, completely EMPTY of characters (NO Charlie, NO Sonny, NO rats).
Composition for a 2D side-scrolling boss fight:
- Upper 72% (background set): moonlit 1930s urban brick alley viewed straight-on — red-brown brick cantina wall on left with service door & glowing amber "CHARLIE'S" sign, black iron picket fence across center with the looming dark-green 1930s garbage truck compactor & glowing warm headlights behind the fence, right brick wall with fire-escape pipes, huge luminous cream full moon in deep starry indigo night sky above, dangling bare tungsten alley bulb casting warm golden light down the center.
- Lower 28% (playable fighting floor): wide, super-clean, well-lit wet moonlit slate-blue & charcoal cobblestone alley pavement in gentle slight perspective with warm golden bulb reflection pool in the center so Sonny & bright-red Charlie pop with maximum contrast!
Rich painterly gouache depth, dark moody edges, luminous center stage, ZERO characters, ZERO UI.`,
  },

  /* ================================================================ LEVEL 3 — DESI'S DARLING DWELLINGS */
  {
    id: "desi_boss_idle_windup",
    aspectRatio: "16:9",
    refs: ["art/reference/desi-turnaround.jpeg"],
    chroma: "magenta",
    prompt: `Create a clean 4-columns by 2-rows 2D boss sprite sheet (8 large full-body poses, identical tall rooster scale, crisp legible forward gold "DDD." monogram on robe chest on EVERY pose!) of ${DESI_DESC}
ROW 1 (Cols 1-3 face LEFT for Boss Arena; Col 4 faces RIGHT for Boss Card!):
- Col 1 (facing LEFT): Tall pompous idle A — standing proud facing left, one bare bottle-green hand on hip, chin tilted smugly, forward gold "DDD." on chest.
- Col 2 (facing LEFT): Rubber-hose breathing squash idle B — knees slightly bent, smug half-lidded glare left, amber tail feathers bouncing.
- Col 3 (facing LEFT): Dismissive taunt idle C — waving bare green hand haughtily left with cocky smirk, forward "DDD.".
- Col 4 (facing RIGHT — DEDICATED BOSS CARD PORTRAIT!): Exact classic right-facing pompous strut matching the right pose of the attached turnaround plate — beak raised proudly right, left hand gesturing dramatically right, forward gold "DDD." on teal robe chest!
ROW 2 (All 4 Attack Wind-Ups facing LEFT, forward gold "DDD." on chest):
- Col 1: Vase-rain wind-up — furious eyebrows, raising both bare dark-green hands high shaking clenched fists at the sky!
- Col 2: Sonic-crow inhale wind-up — chest puffed HUGE, beak tilted back inhaling deeply before a massive crow!
- Col 3: Aerial swoop anticipation crouch — leaning far forward crouched low, robe flaring back, ready to leap and swoop left!
- Col 4: Sonic-crow wave roar — leaning forward left with yellow beak thrown WIDE OPEN screeching a dramatic sonic crow!
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  {
    id: "desi_boss_attacks_reactions",
    aspectRatio: "16:9",
    refs: ["art/reference/desi-turnaround.jpeg", "_overhaul-raw/gen/desi_boss_idle_windup.png"],
    chroma: "magenta",
    prompt: `Create a clean 4-columns by 2-rows 2D boss sprite sheet (8 large full-body poses, ALL facing LEFT matching the exact dark bottle-green rooster, red comb/wattle, black handlebar mustache, amber tail feathers, teal-and-gold smoking robe with forward gold "DDD." chest monogram, yellow spurred legs & curled teal slippers) of ${DESI_DESC}
ROW 1 (Active Attacks & Hurt — facing LEFT):
- Col 1: Overhead vase-hurl strike — dynamic downward-left throwing lunge slinging an unseen vase, robe sleeves flaring dramatically!
- Col 2: Airborne flapping swoop A — Desi fully airborne stretched horizontally swooping left, teal robe & amber tail feathers streaming behind, arms flapping wide!
- Col 3: Airborne flapping swoop B — alternate mid-air diving swoop smear frame gliding fast left with beak sneering forward!
- Col 4: Hurt recoil — Desi jolted back wide-eyed in outrage, red comb flopped askew, loose amber & green feathers popping outward!
ROW 2 (Enrage, KO & Fatality "LINE DRY" Gags):
- Col 1: "COCK-A-DOODLE-DON'T!" enraged tantrum — face flushed furious crimson, feathers bristling spiky, beak shrieking rage, fists shaking!
- Col 2: Dazed K.O. wobble — dizzy cross-eyed rooster slumped sideways, tongue sticking out, teal robe rumpled, stars orbiting red comb!
- Col 3: Fatality Panel 2 ("ZIIIIIP!") — Desi tangled hilariously upside-down/sideways by his gold robe sash zipping helplessly along a laundry line with flailing spurred yellow legs!
- Col 4: Fatality Panel 3 ("SPLAT.") — Desi's EMPTY rumpled teal-and-gold smoking robe (with gold "DDD." & fluttering gold belt sash) drifting gently downward through the air!
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  {
    id: "tenant_sheet",
    aspectRatio: "16:9",
    refs: ["art/reference/ensemble-characters.jpeg"],
    chroma: "magenta",
    prompt: `Create a clean 4-columns by 2-rows 2D enemy sprite sheet (8 distinct full-body poses, identical character scale) of the GRUMPY RACCOON TENANT from item #3 ("TENANTS") of the attached Ensemble Characters plate: grumpy grey cartoon raccoon with classic black bandit eye mask, wearing a rumpled pale-cream/white nightshirt and floppy white sleeping nightcap, bare raccoon paws/feet, furious sleepy scowl, wielding a wooden rolling pin!
ROW 1 (Idle & Walk cycles):
- Col 1: Front-facing grumpy idle clutching wooden rolling pin, glaring sleepily.
- Col 2: Side-view stomp walk stride A facing RIGHT (bouncy 1930s rubber-hose march, nightshirt flapping, rolling pin ready).
- Col 3: Side-view stomp walk stride B facing RIGHT (opposite stride squash).
- Col 4: Front-facing angry stomp walk toward viewer.
ROW 2 (Attack, Throw, Hurt & KO):
- Col 1: Rolling-pin wind-up telegraph — raising wooden rolling pin high overhead with angry furrowed brows!
- Col 2: Stretched rolling-pin wallop strike — lunging far right slamming rolling pin forward!
- Col 3: Vase-throw wind-up — hoisting arm high behind head coiled to hurl a heavy apartment flower vase!
- Col 4: Hurt / K.O. knockback — shocked X-eyes, floppy white nightcap popping off head, rolling pin tumbling!
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  {
    id: "desi_left_a",
    aspectRatio: "16:9",
    refs: ["_overhaul-raw/sheet-ink/desi_flipped_a.png", "art/reference/desi-turnaround.jpeg"],
    chroma: "magenta",
    prompt: `Edit ONLY the chest monogram lettering on the EXACT 8 left-facing rooster poses from the first attached 4x2 sprite sheet image!
CRITICAL PRESERVATION RULES:
- Keep ALL 8 poses in their EXACT same 4-columns by 2-rows positions, EXACT same left-facing direction (beaks pointing LEFT, amber tail feathers on the RIGHT!), EXACT same colors, outlines, slippers, and proportions!
- ONLY fix the mirrored/backwards gold monogram letters on his teal smoking robe chest on ALL 8 poses so that every single robe cleanly reads FORWARD left-to-right "DDD." (matching the forward gold "DDD." typography in the second attached reference plate!).
- ZERO text captions or labels anywhere on the sheet!
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  {
    id: "desi_left_b",
    aspectRatio: "16:9",
    refs: ["_overhaul-raw/sheet-ink/desi_flipped_b.png", "art/reference/desi-turnaround.jpeg"],
    chroma: "magenta",
    prompt: `Edit ONLY the chest monogram lettering on the EXACT 8 left-facing rooster poses from the first attached 4x2 sprite sheet image!
CRITICAL PRESERVATION RULES:
- Keep ALL 8 poses in their EXACT same 4-columns by 2-rows positions, EXACT same left-facing direction (beaks pointing LEFT, amber tail feathers on the RIGHT!), EXACT same colors, outlines, vases, feathers, and proportions!
- ONLY fix the mirrored/backwards gold monogram letters on his teal smoking robe chest on every pose where the chest is visible so it cleanly reads FORWARD left-to-right "DDD." (matching the forward gold "DDD." typography in the second attached reference plate!).
- ZERO text captions or labels anywhere on the sheet!
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  {
    id: "tenant_variants_sheet",
    aspectRatio: "16:9",
    refs: ["art/reference/ensemble-characters.jpeg"],
    chroma: "green",
    prompt: `Create a clean 4-columns by 2-rows 2D enemy sprite sheet (8 distinct full-body BIPEDAL cartoon poses, identical character scale, ZERO green anywhere on the characters!) of the OTHER TWO CANONICAL TENANTS from item #3 ("TENANTS") of the attached Ensemble Characters plate:
ROW 1 (ALL 4 POSES MUST STAND UPRIGHT BIPEDAL ON TWO FEET WEARING FULL BLUE-AND-WHITE STRIPED PAJAMAS & STRIPED NIGHTCAP — NEVER draw a naked four-legged cat!):
- Col 1: Grumpy upright bipedal tabby cat in blue-and-white striped pajamas & matching striped nightcap, front idle holding wooden broom.
- Col 2: Same upright bipedal tabby cat in FULL blue-and-white striped pajamas & striped nightcap, angry side-view walk stride facing RIGHT holding broom!
- Col 3: Same striped-pajama tabby cat in striped nightcap lunging RIGHT swinging straw broom overhead in a furious sweep!
- Col 4: Same striped-pajama tabby cat hurt/KO recoil — startled X-eyes, striped nightcap popping off head, arms & legs flying back!
ROW 2 (4 poses of the SLEEPY PIGEON TENANT — upright bipedal blue-grey cartoon pigeon with subtle rose-magenta neck sheen, wearing a floppy pink-lavender sleeping nightcap on ALL 4 poses, orange beak & feet):
- Col 1: Front sleepy grumpy idle wearing floppy pink-lavender sleeping nightcap, clenched wing-fists.
- Col 2: Side-view angry waddle-march facing RIGHT wearing pink-lavender nightcap.
- Col 3: Wing-slap / lunge attack facing RIGHT wearing pink-lavender nightcap!
- Col 4: Hurt / K.O. recoil — startled X-eyes, pink-lavender nightcap popping off head, feathers ruffling!
${STYLE_CHAR} ${GREEN_RULE}`,
  },
  {
    id: "level3_props_and_fg",
    aspectRatio: "16:9",
    refs: ["art/reference/desi-turnaround.jpeg", "art/reference/berties-bustling-bubbles-keyart.jpeg"],
    chroma: "magenta",
    prompt: `Create a clean 4-columns by 2-rows 2D game prop & foreground sprite sheet (8 distinct widely separated richly hand-inked 1930s brownstone fire-escape cartoon props matching the bold black-ink gouache style of the attached plates):
ROW 1:
- Col 1: Straight-on dark wrought-iron 1930s fire-escape RAILING BARRIER section with ornate vertical pickets and curled iron scrollwork.
- Col 2: Spinning hand-inked blue-and-gold ceramic apartment FLOWER VASE projectile (crisp vintage porcelain glints, bold silhouette).
- Col 3: Radiant gleaming GOLDEN 1930s cartoon MUSICAL EIGHTH-NOTE projectile with bright golden glow sheen.
- Col 4: Dramatic puffing SONIC CROW SOUND-WAVE RING projectile — concentric cream-white & golden-amber inked comic sonic arcs pointing left!
ROW 2:
- Col 1: Warm glowing amber-lit 1930s brownstone APARTMENT WINDOW with pulled vintage cream roller shade, dark wood mullions & terracotta sill.
- Col 2: Dark silhouetted LEFT FOREGROUND CORNER framing prop (dark charcoal wrought-iron fire-escape stair rail & brick roof chimney corner hugging bottom-left edge only).
- Col 3: Dark silhouetted RIGHT FOREGROUND CORNER framing prop (dark silhouetted iron balcony bracket & rooftop edge hugging bottom-right edge only).
- Col 4: Vintage rope LAUNDRY CLOTHESLINE strip with flapping cream bedsheet and vintage union-suit pajamas pinned with wooden clothespins.
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  {
    id: "level3_bg_room_wall",
    aspectRatio: "16:9",
    refs: ["art/reference/berties-bustling-bubbles-keyart.jpeg", "art/reference/desi-turnaround.jpeg"],
    chroma: "none",
    prompt: `Paint a gorgeous museum-grade 1930s Cuphead-style gouache and watercolor background painting of the STRAIGHT-ON FLAT UPPER BROWNSTONE FACADE & ROOFTOP CORNICE of "Desi's Darling Dwellings", completely EMPTY of characters (NO Desi, NO Sonny, NO tenants).
Exact straight-on front-facing FULL-BLEED edge-to-edge painting filling 100% of the 16:9 canvas with ZERO white/parchment margin or outer border:
- Top & outer flanks (x=0..6% and 94%..100%): deep midnight-indigo starry 1930s night sky with a huge glowing pale-cream FULL MOON on the upper right.
- Center building facade: weathered warm terracotta-brownstone brick apartment building topped with a grand dark-stone carved rooftop CORNICE parapet, a vintage lit marquee sign centered reading "DESI'S · VACANCY", four glowing warm amber-lit apartment windows with vintage shades & mullions, and crisscrossing laundry clotheslines hung above.
- Bottom 18% of image: crisp straight horizontal dark wrought-iron fire-escape landing rail/girder transitioning cleanly to dark iron grating.
Rich hand-painted 1930s gouache texture, warm glowing apartment amber vs cool moonlit indigo contrast, ZERO characters, ZERO UI.`,
  },
  {
    id: "level3_bg_boss_arena",
    aspectRatio: "16:9",
    refs: ["art/reference/berties-bustling-bubbles-keyart.jpeg", "art/reference/desi-turnaround.jpeg"],
    chroma: "none",
    prompt: `Paint a gorgeous 1930s Cuphead-style gouache and watercolor TRUE SIDE-VIEW ROOFTOP BOSS FIGHT ARENA background of "Desi's Darling Dwellings", completely EMPTY of characters (NO Desi, NO Sonny, NO tenants).
Composition for a 2D side-scrolling rooftop boss fight:
- Upper 72% (background skyline & rooftop set): huge luminous pale-cream FULL MOON illuminating a sweeping 1930s Art Deco midnight city skyline with wooden rooftop water towers, glowing amber apartment windows in neighboring brownstones, weathered red-brick rooftop parapet wall & terracotta chimneys spanning the mid-ground, and vintage laundry clotheslines fluttering gently across the upper sky.
- Lower 28% (playable fighting floor): wide, super-clean, well-lit weathered slate-grey tar-and-gravel rooftop deck bordered by carved brownstone stone coping in gentle slight perspective, bathed in cool moonlight & warm rooftop-hatch light so Sonny & teal-robed Desi pop sharply!
Rich painterly gouache depth, dark cozy edges, luminous center stage, ZERO characters, ZERO UI.`,
  },

  /* ================================================================ LEVEL 4 — TIPPI'S TANTALIZING TANGO */
  {
    id: "tippi_boss_idle_windup",
    aspectRatio: "16:9",
    refs: ["art/reference/tippi-turnaround.jpeg"],
    chroma: "green",
    prompt: `Create a clean 4-columns by 2-rows 2D boss sprite sheet (8 large full-body poses, ALL facing LEFT, identical tall raven cabaret scale, ZERO green anywhere on the character!) of ${TIPPI_DESC}
ROW 1 (Tippi Dramatic Cabaret Idle & Taunt cycle — facing LEFT, wings draped like an aristocratic velvet cloak matching the right side of the turnaround plate):
- Col 1: Tall imperious hip-cocked stance facing left, wings draped sleekly down sides, clawed opera-gloved hand on hip, sly yellow-eyed smirk.
- Col 2: Sultry rubber-hose knee-dip breathing squash, tiny top hat bobbing slightly.
- Col 3: Beckoning tauntingly left with long silver-taloned black opera glove, arched eyebrow.
- Col 4: Dramatic wing-cape shoulder flourish & proud cabaret pose.
ROW 2 (Attack Anticipation Wind-Ups — facing LEFT):
- Col 1: Stiletto fan-throw wind-up — balancing dramatically on one boot, lifting high stiletto leg & sweeping raven wing back!
- Col 2: Juggle-kick wind-up — coiled theatrical tango crouch spinning clawed hands aloft ready to volley stilettos!
- Col 3: Raven Wing-Swoop anticipation — leaning far forward with MASSIVE glossy black-and-violet feathered raven wings unfurled wide and taut ready to dive left!
- Col 4: Swirling cabaret spin-coil wind-up, feathers flaring dynamically!
${STYLE_CHAR} ${GREEN_RULE}`,
  },
  {
    id: "tippi_boss_attacks_reactions",
    aspectRatio: "16:9",
    refs: ["art/reference/tippi-turnaround.jpeg", "_overhaul-raw/gen/tippi_boss_idle_windup.png"],
    chroma: "green",
    prompt: `Create a clean 4-columns by 2-rows 2D boss sprite sheet (8 large full-body poses, ALL facing LEFT matching the attached turnaround & idle sheet's exact violet-slate raven plumage, tiny black top hat, 3-buckle black corset, opera gloves, thigh boots, ZERO green anywhere!) of ${TIPPI_DESC}
ROW 1 (Active Attacks — facing LEFT):
- Col 1: Explosive stiletto high-kick / fling strike — dramatic extended tango leg & clawed opera glove whipping left!
- Col 2: Theatrical tango follow-through flourish, wings sweeping gracefully behind.
- Col 3: Airborne Raven Wing-Swoop A — Tippi fully airborne gliding horizontally left with massive outstretched black-violet wings and silver-taloned gloves forward!
- Col 4: Airborne Raven Wing-Swoop B — wings swept sleekly back in a fast horizontal dive smear!
ROW 2 (Hurt, Encore Enrage, KO & Fatality "LAST DANCE" Gag):
- Col 1: Hurt recoil — Tippi jolted backward startled, tiny black top hat popping off head, glossy black-violet feathers scattering!
- Col 2: "ENCORE PERFORMANCE!" enraged fury — dramatic flaring crimson-and-gold spotlight sheen, massive wings thrown wide, screeching yellow beak!
- Col 3: Dazed K.O. wobble — dizzy cross-eyed raven slumped sideways with crooked top hat, ruffled feathers, orbiting golden stars!
- Col 4: Classic 1930s Fatality gag ("LAST DANCE") — Tippi hilariously wrapped and tied up tight around a gleaming vertical CHROME CABARET DANCE POLE with crimson velvet ribbon/rope, glaring furiously with crooked top hat!
${STYLE_CHAR} ${GREEN_RULE}`,
  },
  {
    id: "patron_enemy_sheet",
    aspectRatio: "16:9",
    refs: ["art/reference/ensemble-characters.jpeg"],
    chroma: "magenta",
    prompt: `Create a clean 4-columns by 2-rows 2D enemy sprite sheet (8 distinct full-body poses of ONE SINGLE COHESIVE CHARACTER throughout all 8 poses, identical character scale!) of the 1930s NOIR CLUB PATRON from item #4 ("CLUB PATRONS") of the attached Ensemble Characters plate: tall sleek shadowy pitch-black silhouette figure wearing a classic 1930s wide-brim FEDORA HAT and tailored trenchcoat/suit, crisp bold black ink outline with cool SLATE-BLUE and PALE CREAM rim highlights along the fedora brim & coat lapels (NO purple or pink anywhere on the character!), and bright glowing slanted PALE-GOLD cartoon eyes!
ROW 1 (Idle & Walk cycles — same Fedora Noir Patron on all 4):
- Col 1: Front-facing mysterious intimidating idle, hands in coat pockets, glowing slanted gold eyes.
- Col 2: Side-view sneaky jazz-prowl walk stride A facing RIGHT (smooth rubber-hose step, trenchcoat flaring).
- Col 3: Side-view jazz-prowl walk stride B facing RIGHT (opposite stride squash).
- Col 4: Front-facing menacing prowl walk toward viewer.
ROW 2 (Attack, Throw, Hurt & KO — same Fedora Noir Patron on all 4):
- Col 1: Melee strike wind-up — glowing eyes narrowed fiercely, coiling gloved hand back with a sleek dark cabaret cane/baton!
- Col 2: Fast stretched rubber-hose lunge strike thrusting cane/arm far right!
- Col 3: Stiletto/item throw wind-up — leaning back with right arm raised high overhead coiled to whip-throw!
- Col 4: Hurt / K.O. knockback — glowing bright gold comic X-eyes, wide-brim fedora popping off head, coat flaring backward!
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  {
    id: "level4_props_and_fg",
    aspectRatio: "16:9",
    refs: ["art/reference/tippi-turnaround.jpeg", "art/reference/berties-bustling-bubbles-keyart.jpeg"],
    chroma: "green",
    prompt: `Create a clean 4-columns by 2-rows 2D game prop & foreground sprite sheet (8 distinct widely separated richly hand-inked 1930s crimson cabaret cartoon props matching the bold black-ink gouache style of the attached plates, ZERO green anywhere in the props!):
ROW 1:
- Col 1: Ornate suspended vintage gold-brass 1930s cabaret BIRDCAGE hanging from a vertical brass CEILING SUSPENSION CHAIN with crimson velvet cushion inside.
- Col 2: Tall sleek vertical gleaming CHROME CABARET DANCE POLE with an ornate round Art Deco brass floor base flange.
- Col 3: Plush deep-crimson velvet tufted CABARET LOUNGE BOOTH with dark walnut trim and golden fringe, facing slightly right.
- Col 4: Spinning glossy black-and-crimson STILETTO HIGH-HEEL SHOE projectile (sharp gleaming heel, bold readable silhouette).
ROW 2:
- Col 1: Radiant gleaming GOLDEN STILETTO HIGH-HEEL SHOE projectile (catchable golden sparkle glints, bold ink outline).
- Col 2: Ornate vintage Art Deco crimson-and-brass wall SCONCE & golden theatre tassel accent.
- Col 3: Dark silhouetted LEFT FOREGROUND CORNER framing prop (Cuphead-style deep burgundy-black velvet theater stage curtain drape & silhouetted brass footlight hugging bottom-left edge only).
- Col 4: Dark silhouetted RIGHT FOREGROUND CORNER framing prop (dark silhouetted draped velvet theater curtain & hanging birdcage silhouette hugging bottom-right edge only).
${STYLE_CHAR} ${GREEN_RULE}`,
  },
  {
    id: "level4_bg_room_wall",
    aspectRatio: "16:9",
    refs: ["art/reference/berties-bustling-bubbles-keyart.jpeg", "art/reference/tippi-turnaround.jpeg"],
    chroma: "none",
    prompt: `Paint a gorgeous museum-grade 1930s Cuphead-style gouache and watercolor background painting of the STRAIGHT-ON FLAT BACK WALL of "Tippi's Tantalizing Tango" fourth-floor crimson cabaret studio, completely EMPTY of characters and floor furniture (NO Tippi, NO Sonny, NO patrons).
Exact straight-on front-facing FULL-BLEED edge-to-edge painting filling 100% of the 16:9 canvas with ZERO white/parchment margin or outer border:
- Back wall: sumptuous deep crimson-and-burgundy vertical striped velvet wallpaper framed by ornate Art Deco brushed-gold arches and dark walnut wainscot paneling.
- Top-center: a sparkling faceted silver 1930s mirror DISCO BALL suspended from the ornate ceiling molding casting soft warm spotlight rays.
- Center wall: grand gleaming golden Art Deco double ELEVATOR DOORS with an illuminated vintage dark-and-gold marquee plaque above reading "ELEVATOR" and brass floor-dial indicator.
- Left & right flanks: glowing Art Deco crimson-glass & gold wall sconces with draped velvet swags.
- Bottom 18% of image: crisp straight horizontal dark walnut baseboard transitioning cleanly to deep crimson-lacquered cabaret floorboards.
Rich painterly 1930s gouache brushwork, sumptuous crimson & warm gold theatre lighting, ZERO characters, ZERO UI.`,
  },
  {
    id: "level4_bg_boss_arena",
    aspectRatio: "16:9",
    refs: ["art/reference/berties-bustling-bubbles-keyart.jpeg", "art/reference/tippi-turnaround.jpeg"],
    chroma: "none",
    prompt: `Paint a gorgeous 1930s Cuphead-style gouache and watercolor TRUE SIDE-VIEW BOSS FIGHT ARENA background of "Tippi's Tantalizing Tango" Crimson Cabaret Studio, completely EMPTY of characters (NO Tippi, NO Sonny, NO patrons).
Composition for a 2D side-scrolling cabaret boss fight (FULL-BLEED edge-to-edge painting, ZERO white/parchment margin or outer border):
- Upper 72% (background theatre set): rich crimson-velvet striped cabaret wall framed by sweeping heavy burgundy theater curtains on left & right, ornate Art Deco golden "ELEVATOR" double doors centered at back, sparkling hanging silver disco ball high above casting warm golden spotlight cones across the stage, glowing brass sconces and velvet cabaret alcoves tucked along the far flanks.
- Lower 28% (playable fighting floor): wide, super-clean, well-lit polished crimson-mahogany parquet cabaret dancefloor in gentle slight perspective with warm golden spotlight glow across the center stage so Sonny & dark-violet Tippi pop with razor-sharp contrast!
Rich painterly gouache depth, dark velvety edges, luminous golden center stage, ZERO characters, ZERO UI.`,
  },

  /* ================================================================ LEVEL 5 — BESSIE'S BOUNCING BALLROOM */
  {
    id: "bessie_boss_idle_windup",
    aspectRatio: "16:9",
    refs: ["art/reference/bessie-turnaround.jpeg"],
    chroma: "green",
    prompt: `Create a clean 4-columns by 2-rows 2D boss sprite sheet (8 large FULL-BODY poses of Bessie STANDING/DANCING WITHOUT THE DJ BOOTH so the booth layers independently in code, ALL facing LEFT, identical sassy ballroom cat scale, ZERO green anywhere on Bessie!) of ${BESSIE_DESC}
ROW 1 (Bessie Sassy Full-Body Idle & Taunt cycle — facing LEFT, matching the standing pose on the right of the turnaround plate, wearing silver DJ headphones around neck or ears):
- Col 1: Sassy hip-cocked idle facing left, one sleek black paw beckoning playfully, tail curled high, confident golden-eyed smirk.
- Col 2: Bouncy rubber-hose dance-groove knee-dip squash, purple sequin dress sparkling.
- Col 3: Leaning playfully with one paw pressing silver DJ headphone cup, winking smirk.
- Col 4: Rhythmic strutting groove bounce, chest heart-tuft clear, curly tail swishing.
ROW 2 (Turntable Attack Anticipation Wind-Ups — full-body wearing silver over-ear DJ headphones, facing LEFT):
- Col 1: Vinyl-scratch wind-up — knees bouncing, both bare black cat paws spinning imaginary turntables at waist height, wide delighted grin!
- Col 2: Record-fling wind-up — leaning back raising one black vinyl LP high overhead coiled to frisbee-toss it left!
- Col 3: Bass-drop slam anticipation — both paws raised high above mixer height poised to slam down a massive bass drop!
- Col 4: Cocktail-fan wind-up — theatrical sassy spin poise with paws cocked to flick glasses left!
${STYLE_CHAR} ${GREEN_RULE}`,
  },
  {
    id: "bessie_boss_attacks_reactions",
    aspectRatio: "16:9",
    refs: ["art/reference/bessie-turnaround.jpeg", "_overhaul-raw/gen/bessie_boss_idle_windup.png"],
    chroma: "green",
    prompt: `Create a clean 4-columns by 2-rows 2D boss sprite sheet (7 large full-body poses of Bessie facing LEFT + Col 4 Row 1 STANDALONE UN-MIRRORED DJ BOOTH, ZERO green anywhere!) of ${BESSIE_DESC}
ROW 1 (Active Attacks facing LEFT + Standalone DJ Booth):
- Col 1: Vinyl record toss strike — Bessie lunging gracefully left whipping her black arm forward after frisbee-hurling a vinyl record!
- Col 2: Bass-drop slam strike — Bessie slamming both paws downward powerfully at waist height creating rhythmic squash impact!
- Col 3: Cocktail-fan fling follow-through — sassy sweeping arm follow-through facing left, tail curling dynamically!
- Col 4: STANDALONE 1930s DJ BOOTH PROP ONLY (NO Bessie behind it — completely empty behind the console!): match the curved dark mahogany wood DJ booth from the left side of the attached turnaround plate EXACTLY, with crisp legible forward 3-line butter-gold front lettering reading "Bessie's" (italic script) / "BOUNCING" / "BALLROOM", twin vintage turntables on top holding black vinyl LPs with pink & gold center labels, and a centered silver 3-fader mixer panel!
ROW 2 (Hurt, Enrage, KO & Fatality "FINAL SPIN" Gag — facing LEFT):
- Col 1: Hurt recoil — Bessie jolted back startled, silver DJ headphones popping off her ears, black fur bristled, wide golden eyes!
- Col 2: "FLIP THE B-SIDE!" enraged overdrive — glowing vibrant violet-and-gold disco rim aura, headphones tilted, fierce gleeful grin cranking up the tempo!
- Col 3: Dazed K.O. wobble — dizzy spiral-eyed black cat slumped sideways with crooked headphones, limp curling tail, stars!
- Col 4: Classic 1930s Fatality gag ("FINAL SPIN") — dizzy Bessie pinned/spinning helplessly atop a GIANT rolling black-and-purple vinyl LP record rolling like a bowling ball!
${STYLE_CHAR} ${GREEN_RULE}`,
  },
  {
    id: "bouncer_sheet",
    aspectRatio: "16:9",
    refs: ["art/reference/ensemble-characters.jpeg"],
    chroma: "magenta",
    prompt: `Create a clean 4-columns by 2-rows 2D enemy sprite sheet (8 distinct full-body poses, identical massive hulking gorilla scale) of the 1930s GORILLA BOUNCER from item #5 ("BOUNCERS") of the attached Ensemble Characters plate: huge wide-shouldered black cartoon gorilla with tan ape face/jaw, stern scowl, wearing a tailored black suit jacket with white dress shirt V and a LONG STRAIGHT BLACK NECKTIE (NOT a bow tie!), HUGE four-fingered white cartoon gloves with black knuckle lines, dark suit slacks, and BARE 5-toed tan gorilla feet!
ROW 1 (Idle & Heavy Walk cycles):
- Col 1: Front-facing intimidating wide-stanced idle holding giant white-gloved fists raised ready.
- Col 2: Side-view heavy lumbering walk stride A facing RIGHT (massive shoulders swaying, bare tan feet stomping).
- Col 3: Side-view heavy lumbering walk stride B facing RIGHT (opposite heavy stride squash).
- Col 4: Front-facing heavy intimidating stomp walk toward viewer.
ROW 2 (Haymaker Punch, Guard, Hurt & KO):
- Col 1: Huge haymaker wind-up telegraph — puffing massive chest, pulling giant white-gloved right fist way back coiled to clobber!
- Col 2: Explosive stretched rubber-hose haymaker punch strike — lunging far right thrusting oversized white-gloved fist forward!
- Col 3: Chest-thump / intimidating guard stance (arms braced across black suit & straight black necktie).
- Col 4: Hurt / K.O. knockback — shocked comic X-eyes, long straight black necktie whipping upward, giant gloves splayed as he tips back!
${STYLE_CHAR} ${MAGENTA_RULE}`,
  },
  {
    id: "level5_props_and_fg",
    aspectRatio: "16:9",
    refs: ["art/reference/bessie-turnaround.jpeg", "art/reference/berties-bustling-bubbles-keyart.jpeg"],
    chroma: "green",
    prompt: `Create a clean 4-columns by 2-rows 2D game prop & foreground sprite sheet (8 distinct widely separated richly hand-inked 1930s Art Deco purple-and-gold nightclub ballroom cartoon props, ZERO green anywhere in the props!):
ROW 1:
- Col 1: Ornate fluted Art Deco deep-purple and gleaming gold marble nightclub PILLAR column with stepped brass base & capital.
- Col 2: Pair of polished brass stanchion posts connected by a draped plush burgundy-violet VELVET ROPE barrier, straight-on view.
- Col 3: Round Art Deco nightclub cocktail TABLE draped in deep royal-purple tablecloth with gold trim, glowing warm violet-gold table lamp & coupe glass on top.
- Col 4: TWO clearly separated spinning vinyl LP projectiles stacked vertically with generous green gap: TOP = black VINYL LP RECORD with pink center label; BOTTOM = gleaming radiant GOLDEN LP RECORD with bright gold shine!
ROW 2:
- Col 1: Pulsing horizontal purple-violet and glowing gold Art Deco BASS-DROP SHOCKWAVE RING projectile (bold inked sound ripples, facing left).
- Col 2: Sparkling clear silver-and-ice-blue non-catchable crystal COCKTAIL GLASS projectile (distinct cool silver-crystal color, NOT gold!).
- Col 3: Dark silhouetted LEFT FOREGROUND CORNER framing prop (Cuphead-style dark midnight-plum Art Deco giant speaker cabinet edge & champagne glass silhouette hugging bottom-left edge only).
- Col 4: Dark silhouetted RIGHT FOREGROUND CORNER framing prop (dark silhouetted Art Deco velvet stanchion & ballroom archway corner hugging bottom-right edge only).
${STYLE_CHAR} ${GREEN_RULE}`,
  },
  {
    id: "level5_crowd_sheet",
    aspectRatio: "16:9",
    refs: ["art/reference/bessie-turnaround.jpeg", "art/reference/berties-bustling-bubbles-keyart.jpeg"],
    chroma: "green",
    prompt: `Create a clean 4-columns by 2-rows 2D game crowd & prop sprite sheet for "Bessie's Bouncing Ballroom" 1930s Art Deco purple-and-gold nightclub (strictly purple, plum, gold, burgundy, navy, cream, charcoal, and ice-cyan #8cc6cc — ZERO green anywhere in any sprite!):
ROW 1 (4 distinct seated 1930s cartoon animal nightclub patron busts from waist up, smiling/grooving to music, straight-on front view):
- Col 1: Cool grey cartoon fox gentleman in midnight-navy Art Deco tuxedo and gold bow tie.
- Col 2: Glamorous cream poodle flapper lady in deep-plum velvet evening gown & golden feather headband.
- Col 3: Jovial brown bulldog patron in burgundy smoking jacket & gold pocket square, grinning to the beat.
- Col 4: Chic black-and-white tuxedo cat lady in violet sequined dress sipping a sparkling cocktail.
ROW 2 (Ballroom Dancers, Nightclub Chairs & Fatality Shattered Doors):
- Col 1: Art Deco Ballroom Dancing Couple frame A — dapper fox in navy tuxedo swinging glamorous cat lady in purple flapper dress leaning left.
- Col 2: Art Deco Ballroom Dancing Couple frame B — same dancing couple mid-twirl leaning right with joyful rubber-hose bounce.
- Col 3: Pair of ornate dark-purple and brass Art Deco bentwood nightclub CAFÉ CHAIRS (clean back-layer pair behind a round table).
- Col 4: Dramatic SHATTERED 1930s Art Deco sunrise glass DOUBLE DOORS bursting open with jagged glittering ICE-CYAN (#8cc6cc) glass panes & golden sunrise mullions against a dark doorway frame!
${STYLE_CHAR} ${GREEN_RULE}`,
  },
  {
    id: "level5_bg_room_wall",
    aspectRatio: "16:9",
    refs: ["art/reference/berties-bustling-bubbles-keyart.jpeg", "art/reference/bessie-turnaround.jpeg"],
    chroma: "none",
    prompt: `Paint a gorgeous museum-grade 1930s Cuphead-style gouache and watercolor background painting of the STRAIGHT-ON FLAT BACK WALL of "Bessie's Bouncing Ballroom" Art Deco nightclub, completely EMPTY of characters and floor furniture (NO Bessie, NO Sonny, NO bouncers, NO dancers).
Exact straight-on front-facing FULL-BLEED edge-to-edge painting filling 100% of the 16:9 canvas with ZERO white/parchment margin or outer border:
- Back wall: opulent deep royal-purple and midnight-indigo Art Deco ballroom architecture featuring a giant sweeping golden geometric SUNBURST radiating behind center wall.
- Center wall: grand locked Art Deco turquoise-blue-and-gold SUNRISE GLASS DOUBLE DOORS with golden sunburst mullions, topped by an illuminated vintage gold marquee header reading "BESSIE'S BOUNCING BALLROOM".
- Left & right flanks: towering twin vintage Art Deco wood-and-brass SPEAKER STACKS with big circular woofer cones and golden Art Deco chevron trim.
- Bottom 18% of image: crisp straight horizontal dark plum-and-brass baseboard transitioning cleanly to a deep-plum & midnight-violet checkered ballroom floor.
Rich painterly 1930s gouache brushwork, dazzling Art Deco purple-gold-turquoise contrast, ZERO characters, ZERO UI.`,
  },
  {
    id: "level5_bg_boss_arena",
    aspectRatio: "16:9",
    refs: ["art/reference/berties-bustling-bubbles-keyart.jpeg", "art/reference/bessie-turnaround.jpeg"],
    chroma: "none",
    prompt: `Paint a gorgeous 1930s Cuphead-style gouache and watercolor TRUE SIDE-VIEW BOSS FIGHT ARENA background of "Bessie's Bouncing Ballroom" Art Deco nightclub, completely EMPTY of characters and DJ booth (NO Bessie, NO DJ booth, NO Sonny, NO crowd).
Composition for a 2D side-scrolling nightclub boss fight (FULL-BLEED edge-to-edge painting, ZERO white/parchment margin or outer border):
- Upper 72% (background ballroom set): grand Art Deco deep-purple and gold geometric sunburst arches across the ballroom wall, locked glowing turquoise-and-gold sunrise glass double doors centered at back, towering twin vintage Art Deco speaker stacks flanking left & right, warm gold-and-violet ceiling spotlight beams angling gently down, brass sconces & velvet lounge alcoves at far edges.
- Lower 28% (playable fighting floor): wide, super-clean, well-lit Art Deco royal-plum & cream-gold checkered ballroom dancefloor in gentle slight perspective bathed in a warm golden spotlight center pool so Sonny & sleek black-and-purple Bessie pop with crisp contrast!
Rich painterly gouache depth, dark velvety edges, luminous golden center stage, ZERO characters, ZERO DJ booth, ZERO UI.`,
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

// Strict concurrency = 1 against OpenRouter google/gemini-3-pro-image-preview to avoid in_flight_budget_exhausted
const CONCURRENCY = 1;
const MAX_ATTEMPTS = 5;
let cursor = 0;
let okCount = 0;
let failCount = 0;

async function generateWithRetry(job: SheetJob): Promise<{ ok: boolean; path?: string; error?: string }> {
  let lastErr = "unknown error";
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const res = await generateOne(job);
      if (res.ok) return res;
      lastErr = res.error ?? "unknown error";
      const transient = /HTTP (402|429|5\d\d)|budget|timeout|No image/i.test(lastErr);
      if (!transient || attempt === MAX_ATTEMPTS) return { ok: false, error: lastErr };
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
      if (attempt === MAX_ATTEMPTS) return { ok: false, error: lastErr };
    }
    const waitMs = 8000 * attempt;
    console.warn(`RETRY ${job.id} (attempt ${attempt + 1}/${MAX_ATTEMPTS}) after ${waitMs}ms: ${lastErr.slice(0, 140)}`);
    await new Promise((r) => setTimeout(r, waitMs));
  }
  return { ok: false, error: lastErr };
}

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
    const res = await generateWithRetry(job);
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
  }
}

await Promise.all(Array.from({ length: Math.min(CONCURRENCY, selected.length) }, () => worker()));
console.log(`Done: ${okCount} ok, ${failCount} failed`);
if (failCount > 0) process.exitCode = 1;
