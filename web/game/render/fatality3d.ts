/**
 * Real-time Three.js WebGL 3D gory cinematic fatality renderer.
 * Dynamically imported ONLY from host.ts so initial boot / title / room bundles pay 0 KB.
 *
 * Key guarantees:
 * - Stacked GPU-composited opaque WebGL canvas (`alpha: false, preserveDrawingBuffer: false, shadowMap: false`)
 * - 100% deterministic from fixed-60 Hz `sf` via `evalFatalityTimeline()` + `evalGoreBallistic()`
 * - Zero redundant WebGL renders on 120 Hz zero-step frames via full state/size/epoch memoization
 * - Zero per-frame heap allocations in the hot render loop (all scratch math pre-allocated)
 * - Canon-faithful sculpted 3D rigs for Sonny + all 8 bosses (including Charlie's crab+mouse duo)
 * - Full resource `.dispose()` + `renderer.forceContextLoss()` on teardown + instant 2D fallback on context loss
 */
import {
  ACESFilmicToneMapping,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DataTexture,
  DirectionalLight,
  DodecahedronGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Euler,
  ExtrudeGeometry,
  FogExp2,
  Group,
  HemisphereLight,
  InstancedMesh,
  LatheGeometry,
  LinearFilter,
  Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhongMaterial,
  MeshStandardMaterial,
  Object3D,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  Shape,
  SphereGeometry,
  SpotLight,
  SRGBColorSpace,
  TetrahedronGeometry,
  Texture,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  type WebGLRenderTarget,
} from "three";
import { getBoss } from "../data/bosses";
import type { BossId } from "../data/types";
import type { OverhaulImages } from "../engine/overhaulAssets";
import {
  BOSS_FATALITY_THEMES,
  bossSeedOffset,
  evalFatalityTimeline,
  evalGoreBallistic,
  type BallisticSample,
  type BossFatalityTheme,
  type LensBloodSplat,
} from "./fatalityDirector";
import type { Fonts } from "./hud";

const MAX_DROPLETS = 280;
const MAX_CHUNKS = 72;
const MAX_DEBRIS = 48;

export interface Fatality3DRenderOpts {
  bossId: BossId;
  sf: number;
  reducedFlashing: boolean;
  shakeScale: number;
  filmGrain: boolean;
  fonts: Fonts;
  overhaul?: OverhaulImages;
  renderW: number;
  renderH: number;
}

interface BossRigHandles {
  root: Group;
  upperBody: Group;
  head: Group;
  jaw: Object3D;
  leftArm: Object3D;
  rightArm: Object3D;
  belly: Object3D;
  woundGroup: Group;
  specialProp: Group;
  rider?: Group; // Charlie's tuxedo mouse chef riding Claude the crab!
  wings?: [Object3D, Object3D]; // Tippi / Ivy wings
  voltageGlow?: MeshStandardMaterial; // Ivy Tiffany lamp glow
  disposables: Array<BufferGeometry | Material | Texture>;
}

interface SonnyRigHandles {
  root: Group;
  torso: Group;
  head: Group;
  jaw: Object3D;
  rightArm: Group;
  leftArm: Group;
  towel: Object3D;
  weaponMount: Group;
  activeWeapon: Group | null;
  activeWeaponDisposables: Array<BufferGeometry | Material | Texture>;
  kewpieBalls: Mesh[];
  muzzleGlowMesh: Mesh;
}

function makeStudioEnvMap(renderer: WebGLRenderer): WebGLRenderTarget {
  // Tiny 64x32 dark noir studio with 3 razor-sharp overhead/rim softbox strips on pitch black
  const w = 64;
  const h = 32;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      let r = 8;
      let g = 5;
      let b = 6;
      // Overhead warm tungsten key strip
      if (y >= 2 && y <= 7 && x >= 18 && x <= 46) {
        r = 255;
        g = 212;
        b = 152;
      }
      // Left arterial crimson cinema rim strip
      if (y >= 9 && y <= 21 && x >= 4 && x <= 12) {
        r = 255;
        g = 34;
        b = 48;
      }
      // Right cold slate rim strip
      if (y >= 10 && y <= 20 && x >= 52 && x <= 59) {
        r = 120;
        g = 170;
        b = 215;
      }
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }
  const srcTex = new DataTexture(data, w, h, RGBAFormat);
  srcTex.colorSpace = SRGBColorSpace;
  srcTex.needsUpdate = true;
  const pmrem = new PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(srcTex);
  srcTex.dispose();
  pmrem.dispose();
  return rt;
}

function makeFloorTextures(): { map: CanvasTexture; roughMap: CanvasTexture } {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const cells = 8;
  const step = size / cells;
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const light = (x + y) % 2 === 0;
      ctx.fillStyle = light ? "#2d2520" : "#120e0d";
      ctx.fillRect(x * step, y * step, step, step);
      // Subtle distressed 1935 scuffing
      ctx.fillStyle = light ? "rgba(18,10,8,0.18)" : "rgba(70,40,30,0.08)";
      ctx.fillRect(x * step + 4, y * step + 4, step - 8, 5);
    }
  }
  ctx.strokeStyle = "#080504";
  ctx.lineWidth = 3;
  for (let i = 0; i <= cells; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, size);
    ctx.moveTo(0, i * step);
    ctx.lineTo(size, i * step);
    ctx.stroke();
  }
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = RepeatWrapping;
  map.wrapT = RepeatWrapping;
  map.repeat.set(5, 5);

  const rc = document.createElement("canvas");
  rc.width = 256;
  rc.height = 256;
  const rctx = rc.getContext("2d")!;
  rctx.fillStyle = "#484848";
  rctx.fillRect(0, 0, 256, 256);
  // Glossy wet streaks across floor for noir specular reflections
  for (let i = 0; i < 42; i++) {
    const px = ((i * 73) % 256);
    const py = ((i * 119) % 256);
    const rr = 14 + (i % 24);
    const grd = rctx.createRadialGradient(px, py, 2, px, py, rr);
    grd.addColorStop(0, "#141414");
    grd.addColorStop(1, "rgba(72,72,72,0)");
    rctx.fillStyle = grd;
    rctx.beginPath();
    rctx.arc(px, py, rr, 0, Math.PI * 2);
    rctx.fill();
  }
  const roughMap = new CanvasTexture(rc);
  roughMap.wrapS = RepeatWrapping;
  roughMap.wrapT = RepeatWrapping;
  roughMap.repeat.set(4, 4);
  return { map, roughMap };
}

function makeFabricTexture(
  base: string,
  stripe: string,
  opts: { label?: string; spots?: string; sequins?: boolean } = {},
): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  if (opts.sequins) {
    for (let y = 8; y < 256; y += 16) {
      for (let x = 8; x < 256; x += 16) {
        ctx.fillStyle = (x + y) % 32 === 0 ? stripe : "rgba(255,255,255,0.22)";
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    ctx.fillStyle = stripe;
    for (let x = 0; x < 256; x += 18) {
      ctx.fillRect(x, 0, 3, 256);
    }
  }

  if (opts.spots) {
    ctx.fillStyle = opts.spots;
    for (let i = 0; i < 28; i++) {
      const sx = (i * 53 + 19) % 240 + 8;
      const sy = (i * 89 + 29) % 240 + 8;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 10 + (i % 9), 7 + (i % 6), (i % 5) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (opts.label) {
    ctx.fillStyle = "#52141c";
    ctx.font = "bold 22px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(opts.label, 128, 124);
    ctx.strokeStyle = "#52141c";
    ctx.lineWidth = 3;
    ctx.strokeRect(86, 134, 84, 42);
  }

  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = LinearFilter;
  return tex;
}

function makeLatheTorso(
  radii: Array<[number, number]>,
  segments = 18,
): LatheGeometry {
  const pts = radii.map(([r, y]) => new Vector2(r, y));
  return new LatheGeometry(pts, segments);
}

function makeArterialRibbonGeometry(
  p0: Vector3,
  p1: Vector3,
  p2: Vector3,
  p3: Vector3,
  radius: number,
): TubeGeometry {
  const curve = new CatmullRomCurve3([p0, p1, p2, p3]);
  return new TubeGeometry(curve, 16, radius, 6, false);
}

function makeWingGeometry(scale = 1): ExtrudeGeometry {
  const s = new Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.45 * scale, 0.35 * scale, 1.05 * scale, 0.25 * scale, 1.45 * scale, -0.15 * scale);
  s.lineTo(1.15 * scale, -0.34 * scale);
  s.lineTo(0.88 * scale, -0.48 * scale);
  s.lineTo(0.52 * scale, -0.42 * scale);
  s.lineTo(0, -0.25 * scale);
  s.closePath();
  return new ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
}

function makeCombGeometry(): ExtrudeGeometry {
  const s = new Shape();
  s.moveTo(-0.22, 0);
  s.quadraticCurveTo(-0.26, 0.34, -0.1, 0.32);
  s.quadraticCurveTo(-0.04, 0.44, 0.06, 0.34);
  s.quadraticCurveTo(0.16, 0.42, 0.24, 0.26);
  s.quadraticCurveTo(0.28, 0.14, 0.16, 0);
  s.closePath();
  return new ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
}

/** Draw organic arterial splatter bursts + fine micro-spatter + wavy gravity rivulets onto the transparent lens-blood overlay. */
function drawLensBloodOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, splats: LensBloodSplat[]) {
  ctx.clearRect(0, 0, w, h);
  if (splats.length === 0) return;

  for (const sp of splats) {
    const cx = (sp.ndcX * 0.5 + 0.5) * w;
    const cy = (0.5 - sp.ndcY * 0.5) * h;
    const r = sp.radius * h * 0.42;
    const dripPx = sp.dripLen * h * 0.56;

    ctx.save();
    ctx.globalAlpha = sp.alpha * 0.84;

    // 1. Irregular jagged star-burst splatter silhouette (22 alternating spikes & concave pockets)
    ctx.fillStyle = "#480208";
    ctx.beginPath();
    const pts = 22;
    for (let i = 0; i <= pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const isSpike = i % 2 === 0;
      const h0 = Math.sin(sp.seed * 3.1 + i * 4.7) * 0.5 + 0.5;
      const h1 = Math.cos(sp.seed * 1.9 + i * 2.9) * 0.5 + 0.5;
      const rad = r * (isSpike ? 0.92 + h0 * 0.95 : 0.42 + h1 * 0.34);
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad * 0.92;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // 2. Translucent wet arterial interior wash (lets dark 3D gore stay crisp underneath)
    const coreGrd = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r * 0.82);
    coreGrd.addColorStop(0, "rgba(148, 8, 18, 0.82)");
    coreGrd.addColorStop(0.65, "rgba(110, 4, 12, 0.72)");
    coreGrd.addColorStop(1, "rgba(56, 2, 7, 0.15)");
    ctx.fillStyle = coreGrd;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.78, r * 0.68, (sp.seed % 7) * 0.3, 0, Math.PI * 2);
    ctx.fill();

    // 3. Radiating directional spatter streaks & 14 fine micro-droplets around impact
    for (let k = 0; k < 14; k++) {
      const a = sp.seed * 1.37 + k * 0.45 + Math.sin(k * 2.7 + sp.seed) * 0.22;
      const dist = r * (1.05 + ((k * 37 + sp.seed) % 11) * 0.19);
      const sr = Math.max(1.4, r * (0.045 + ((k * 13) % 5) * 0.032));
      const ex = cx + Math.cos(a) * dist;
      const ey = cy + Math.sin(a) * dist;
      ctx.fillStyle = k % 3 === 0 ? "#8a0612" : k % 3 === 1 ? "#520209" : "#a80a17";
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, 0, sr * 1.9, sr * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Slim organic wavy gravity rivulet trickling down the camera glass
    if (dripPx > 6) {
      const dw = Math.max(2.4, r * 0.13);
      const waveX = Math.sin(sp.seed * 2.3) * dw * 1.4;
      const grd = ctx.createLinearGradient(cx, cy, cx, cy + dripPx);
      grd.addColorStop(0, "rgba(92, 4, 12, 0.85)");
      grd.addColorStop(0.75, "rgba(138, 8, 18, 0.78)");
      grd.addColorStop(1, "rgba(64, 2, 8, 0.92)");
      ctx.strokeStyle = grd;
      ctx.lineWidth = dw;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx, cy + r * 0.28);
      ctx.bezierCurveTo(
        cx + waveX,
        cy + dripPx * 0.35,
        cx - waveX * 0.7,
        cy + dripPx * 0.72,
        cx + waveX * 0.3,
        cy + dripPx,
      );
      ctx.stroke();

      // Tiny glossy droplet bead at rivulet tip
      ctx.fillStyle = "#7c040e";
      ctx.beginPath();
      ctx.ellipse(cx + waveX * 0.3, cy + dripPx + dw * 0.35, dw * 0.78, dw * 1.15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 210, 205, 0.5)";
      ctx.beginPath();
      ctx.arc(cx + waveX * 0.3 - dw * 0.2, cy + dripPx + dw * 0.1, Math.max(1, dw * 0.25), 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle specular wet catch-light
    ctx.fillStyle = "rgba(255, 215, 210, 0.35)";
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.22, cy - r * 0.2, r * 0.16, r * 0.07, -0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

/** Paint embossed metallic-crimson `FATALITY · <FINISHER NAME>` stamp ONCE per boss into a 1024x256 CanvasTexture. */
function renderStampCanvas(canvas: HTMLCanvasElement, finisherName: string, fonts: Fonts) {
  const ctx = canvas.getContext("2d")!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Dark blood-splattered horizontal banner ribbon
  const bg = ctx.createLinearGradient(0, 26, 0, h - 22);
  bg.addColorStop(0, "rgba(18, 4, 6, 0.92)");
  bg.addColorStop(0.5, "rgba(42, 6, 10, 0.95)");
  bg.addColorStop(1, "rgba(14, 3, 5, 0.92)");
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(24, 24, w - 48, h - 48, 14);
  ctx.fill();

  // Embossed gold/crimson double cinema rule
  ctx.strokeStyle = "#d6a13f";
  ctx.lineWidth = 4;
  ctx.strokeRect(32, 32, w - 64, h - 64);
  ctx.strokeStyle = "#a8101c";
  ctx.lineWidth = 2;
  ctx.strokeRect(39, 39, w - 78, h - 78);

  // Blood drips hanging off the bottom rule
  ctx.fillStyle = "#980814";
  const drips = [140, 295, 480, 675, 845];
  drips.forEach((dx, i) => {
    const len = 14 + (i % 3) * 10;
    ctx.beginPath();
    ctx.roundRect(dx - 4, h - 34, 8, len, 4);
    ctx.fill();
  });

  // Main FATALITY display headline with metallic crimson gradient + ink outline
  ctx.save();
  ctx.font = `400 104px ${fonts.display}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = 14;
  ctx.strokeStyle = "#0a0405";
  ctx.strokeText("FATALITY", w / 2, 106);

  const titleGrad = ctx.createLinearGradient(0, 56, 0, 152);
  titleGrad.addColorStop(0, "#ff5850");
  titleGrad.addColorStop(0.45, "#c9121e");
  titleGrad.addColorStop(1, "#66040b");
  ctx.fillStyle = titleGrad;
  ctx.fillText("FATALITY", w / 2, 106);

  // Boss finisher subtitle
  ctx.font = `400 42px ${fonts.hand}`;
  ctx.lineWidth = 7;
  ctx.strokeStyle = "#0a0405";
  const sub = `·  ${finisherName.toUpperCase()}  ·`;
  ctx.strokeText(sub, w / 2, 186);
  ctx.fillStyle = "#f2c14e";
  ctx.fillText(sub, w / 2, 186);
  ctx.restore();
}

export class Fatality3DRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: WebGLRenderer;
  private readonly scene: Scene;
  private readonly camera: PerspectiveCamera;
  private readonly envRt: WebGLRenderTarget;

  // Lights (strictly <= 3 for iPhone GPU perf)
  private readonly spotLight: SpotLight;
  private readonly rimLight: DirectionalLight;
  private readonly fillLight: HemisphereLight;

  // Environment meshes
  private readonly floorMesh: Mesh;
  private readonly cycloramaMesh: Mesh;
  private readonly cycloramaMat: MeshBasicMaterial;
  private cycloramaTex: Texture | null = null;
  private cycloramaImgRef: HTMLImageElement | null = null;
  private readonly bloodPoolMesh: Mesh;
  private readonly bloodPoolCoreMesh: Mesh;

  // Characters
  private readonly sonny: SonnyRigHandles;
  private activeBossId: BossId | null = null;
  private bossRig: BossRigHandles | null = null;

  // Gore systems (pre-allocated InstancedMeshes + continuous arterial ribbons)
  private readonly dropletMesh: InstancedMesh;
  private readonly chunkMesh: InstancedMesh;
  private readonly debrisMesh: InstancedMesh;
  private readonly debrisMat: MeshStandardMaterial;
  private readonly ribbonGroup: Group;
  private readonly ribbonMeshes: Mesh[] = [];

  // Orthographic cinema overlay scene (letterbox, lens blood, impact flash, vignette, 1-shot FATALITY stamp)
  private readonly overlayScene: Scene;
  private readonly overlayCam: OrthographicCamera;
  private readonly flashMat: MeshBasicMaterial;
  private readonly vignetteMat: MeshBasicMaterial;
  private readonly lensCanvas: HTMLCanvasElement;
  private readonly lensCtx: CanvasRenderingContext2D;
  private readonly lensTex: CanvasTexture;
  private lastLensCount = -1;
  private lastLensSf = -1;
  private readonly stampCanvas: HTMLCanvasElement;
  private readonly stampTex: CanvasTexture;
  private readonly stampMesh: Mesh;
  private readonly stampMat: MeshBasicMaterial;
  private stampBossId: BossId | null = null;

  // Shared disposables
  private readonly sharedDisposables: Array<BufferGeometry | Material | Texture> = [];

  // Zero-allocation scratch objects
  private readonly tmpMat = new Matrix4();
  private readonly tmpPos = new Vector3();
  private readonly tmpQuat = new Quaternion();
  private readonly tmpScale = new Vector3();
  private readonly tmpEuler = new Euler();
  private readonly tmpVel = new Vector3();
  private readonly tmpUpZ = new Vector3(0, 0, 1);
  private readonly tmpBallistic: BallisticSample = {
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    scale: 1,
  };

  // Lifecycle & memoization
  private curW = 0;
  private curH = 0;
  private contextLost = false;
  private contextEpoch = 0;
  private lastRenderKey = "";
  private disposed = false;

  private readonly onLost: (e: Event) => void;
  private readonly onRestored: () => void;

  constructor(canvas: HTMLCanvasElement, onContextLostCb?: () => void) {
    this.canvas = canvas;
    this.renderer = new WebGLRenderer({
      canvas,
      alpha: false,
      depth: true,
      stencil: false,
      antialias: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
      failIfMajorPerformanceCaveat: false,
    });
    this.renderer.shadowMap.enabled = false;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.autoClear = true;

    this.onLost = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
      onContextLostCb?.();
    };
    this.onRestored = () => {
      this.contextLost = false;
      this.contextEpoch++;
      this.lastRenderKey = "";
    };
    canvas.addEventListener("webglcontextlost", this.onLost);
    canvas.addEventListener("webglcontextrestored", this.onRestored);

    this.scene = new Scene();
    this.scene.background = new Color(0x0b0406);
    this.scene.fog = new FogExp2(0x110507, 0.048);

    this.envRt = makeStudioEnvMap(this.renderer);
    this.scene.environment = this.envRt.texture;

    this.camera = new PerspectiveCamera(50, 16 / 9, 0.15, 60);

    // 3-point chiaroscuro lighting (no shadows for iPhone 60/120 Hz speed)
    this.spotLight = new SpotLight(0xffcf87, 3.6, 28, Math.PI * 0.28, 0.55, 1.1);
    this.spotLight.position.set(0.4, 7.6, 2.2);
    this.spotLight.target.position.set(0.5, 0.8, 0);
    this.scene.add(this.spotLight, this.spotLight.target);

    this.rimLight = new DirectionalLight(0xe61c2e, 3.0);
    this.rimLight.position.set(-4.5, 3.6, -4.2);
    this.scene.add(this.rimLight);

    this.fillLight = new HemisphereLight(0x4a6b8a, 0x1a0608, 0.85);
    this.scene.add(this.fillLight);

    // Wet reflective checkerboard noir floor
    const floorTex = makeFloorTextures();
    const floorGeo = new PlaneGeometry(26, 26);
    const floorMat = new MeshStandardMaterial({
      map: floorTex.map,
      roughnessMap: floorTex.roughMap,
      roughness: 0.28,
      metalness: 0.22,
    });
    this.floorMesh = new Mesh(floorGeo, floorMat);
    this.floorMesh.rotation.x = -Math.PI / 2;
    this.scene.add(this.floorMesh);
    this.sharedDisposables.push(floorTex.map, floorTex.roughMap, floorGeo, floorMat);

    // Curved dark stage-backdrop cyclorama (reuses loaded stage boss backdrop!)
    // Flip horizontal UV (`u -> 1 - u`) because we view the cylinder from the INSIDE — keeps stage lettering forward!
    const cycGeo = new CylinderGeometry(10.5, 10.5, 8.2, 24, 1, true, Math.PI * 0.62, Math.PI * 0.76);
    const cycUv = cycGeo.attributes.uv;
    for (let i = 0; i < cycUv.count; i++) {
      cycUv.setX(i, 1 - cycUv.getX(i));
    }
    cycUv.needsUpdate = true;
    this.cycloramaMat = new MeshBasicMaterial({
      color: 0x6c5258,
      side: DoubleSide,
      fog: true,
    });
    this.cycloramaMesh = new Mesh(cycGeo, this.cycloramaMat);
    this.cycloramaMesh.position.set(0.4, 3.6, 0.2);
    this.scene.add(this.cycloramaMesh);
    this.sharedDisposables.push(cycGeo, this.cycloramaMat);

    // Expanding wet glossy blood pool (outer arterial sheen + dark venous heart)
    const poolGeo = new CircleGeometry(1, 28);
    const poolMat = new MeshStandardMaterial({
      color: 0x76050e,
      emissive: 0x1c0103,
      roughness: 0.08,
      metalness: 0.14,
    });
    this.bloodPoolMesh = new Mesh(poolGeo, poolMat);
    this.bloodPoolMesh.rotation.x = -Math.PI / 2;
    this.bloodPoolMesh.position.set(1.25, 0.012, -0.08);
    this.bloodPoolMesh.visible = false;
    this.scene.add(this.bloodPoolMesh);

    const poolCoreMat = new MeshStandardMaterial({
      color: 0x3b0207,
      roughness: 0.05,
      metalness: 0.18,
    });
    this.bloodPoolCoreMesh = new Mesh(poolGeo, poolCoreMat);
    this.bloodPoolCoreMesh.rotation.x = -Math.PI / 2;
    this.bloodPoolCoreMesh.position.set(1.25, 0.018, -0.08);
    this.bloodPoolCoreMesh.visible = false;
    this.scene.add(this.bloodPoolCoreMesh);
    this.sharedDisposables.push(poolGeo, poolMat, poolCoreMat);

    // Build articulated 3D Sonny Hero Rig
    this.sonny = this.buildSonnyRig();
    this.scene.add(this.sonny.root);

    // InstancedMesh Pool 1: 280 velocity-oriented sleek wet arterial droplets & fine mist (MeshPhongMaterial + per-instance crimson shades)
    const dropGeo = new SphereGeometry(1, 6, 5);
    const dropMat = new MeshPhongMaterial({
      color: 0xffffff,
      emissive: 0x200103,
      specular: 0xffa4a4,
      shininess: 145,
    });
    this.dropletMesh = new InstancedMesh(dropGeo, dropMat, MAX_DROPLETS);
    this.dropletMesh.frustumCulled = false;
    this.dropletMesh.instanceMatrix.setUsage(DynamicDrawUsage);
    const colArterial = new Color(0xc80a16);
    const colDeepBlood = new Color(0x7c040d);
    const colVenousClot = new Color(0x460207);
    for (let i = 0; i < MAX_DROPLETS; i++) {
      this.dropletMesh.setColorAt(i, i % 3 === 0 ? colArterial : i % 3 === 1 ? colDeepBlood : colVenousClot);
    }
    if (this.dropletMesh.instanceColor) this.dropletMesh.instanceColor.needsUpdate = true;
    this.dropletMesh.count = 0;
    this.scene.add(this.dropletMesh);
    this.sharedDisposables.push(dropGeo, dropMat);

    // InstancedMesh Pool 2: 72 cracked ivory bones, ribs, teeth & dark venous viscera chunks
    const chunkGeo = new DodecahedronGeometry(1, 0);
    const chunkMat = new MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.24,
      metalness: 0.08,
    });
    this.chunkMesh = new InstancedMesh(chunkGeo, chunkMat, MAX_CHUNKS);
    this.chunkMesh.frustumCulled = false;
    this.chunkMesh.instanceMatrix.setUsage(DynamicDrawUsage);
    const colBone = new Color(0xe4d7bc);
    const colVenous = new Color(0x450409);
    const colMeat = new Color(0x880a16);
    for (let i = 0; i < MAX_CHUNKS; i++) {
      const c = i % 3 === 0 ? colBone : i % 3 === 1 ? colVenous : colMeat;
      this.chunkMesh.setColorAt(i, c);
    }
    if (this.chunkMesh.instanceColor) this.chunkMesh.instanceColor.needsUpdate = true;
    this.chunkMesh.count = 0;
    this.scene.add(this.chunkMesh);
    this.sharedDisposables.push(chunkGeo, chunkMat);

    // InstancedMesh Pool 3: 48 boss-themed shattered debris shards
    const debrisGeo = new TetrahedronGeometry(1, 0);
    this.debrisMat = new MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.22,
      metalness: 0.35,
    });
    this.debrisMesh = new InstancedMesh(debrisGeo, this.debrisMat, MAX_DEBRIS);
    this.debrisMesh.frustumCulled = false;
    this.debrisMesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.debrisMesh.count = 0;
    this.scene.add(this.debrisMesh);
    this.sharedDisposables.push(debrisGeo, this.debrisMat);

    // Continuous curved arterial blood ribbons erupting from wound site during slow-mo & cuts
    this.ribbonGroup = new Group();
    const ribbonMat = new MeshStandardMaterial({
      color: 0x980613,
      emissive: 0x240104,
      roughness: 0.09,
      metalness: 0.14,
    });
    const ribbonCurves: Array<[Vector3, Vector3, Vector3, Vector3, number]> = [
      [new Vector3(0, 0, 0), new Vector3(0.45, 0.72, 0.55), new Vector3(1.15, 0.48, 1.25), new Vector3(1.85, -0.85, 1.85), 0.032],
      [new Vector3(0, 0.1, 0), new Vector3(-0.28, 0.85, 0.78), new Vector3(-0.62, 0.52, 1.55), new Vector3(-0.95, -0.75, 2.25), 0.028],
      [new Vector3(0, -0.05, 0), new Vector3(0.72, 0.42, -0.22), new Vector3(1.55, 0.12, -0.35), new Vector3(2.3, -1.1, -0.25), 0.026],
      [new Vector3(0, 0.15, 0), new Vector3(0.18, 1.15, 0.24), new Vector3(0.55, 0.92, 0.85), new Vector3(0.95, -0.55, 1.45), 0.022],
    ];
    for (const [p0, p1, p2, p3, rad] of ribbonCurves) {
      const geo = makeArterialRibbonGeometry(p0, p1, p2, p3, rad);
      const m = new Mesh(geo, ribbonMat);
      this.ribbonGroup.add(m);
      this.ribbonMeshes.push(m);
      this.sharedDisposables.push(geo);
    }
    this.ribbonGroup.visible = false;
    this.scene.add(this.ribbonGroup);
    this.sharedDisposables.push(ribbonMat);

    // Lightweight Orthographic Cinema Overlay Scene (letterbox bars, lens blood drips, impact flash, vignette, 1-shot FATALITY stamp)
    this.overlayScene = new Scene();
    this.overlayCam = new OrthographicCamera(-1, 1, 1, -1, 0, 10);

    // 1. Dark crimson edge vignette quad
    const vigCanvas = document.createElement("canvas");
    vigCanvas.width = 256;
    vigCanvas.height = 144;
    const vctx = vigCanvas.getContext("2d")!;
    const vgrd = vctx.createRadialGradient(128, 72, 42, 128, 72, 142);
    vgrd.addColorStop(0, "rgba(0,0,0,0)");
    vgrd.addColorStop(0.68, "rgba(38, 2, 6, 0.36)");
    vgrd.addColorStop(1, "rgba(8, 1, 2, 0.92)");
    vctx.fillStyle = vgrd;
    vctx.fillRect(0, 0, 256, 144);
    const vigTex = new CanvasTexture(vigCanvas);
    vigTex.colorSpace = SRGBColorSpace;
    vigTex.generateMipmaps = false;
    vigTex.minFilter = LinearFilter;
    const fullQuadGeo = new PlaneGeometry(2, 2);
    this.vignetteMat = new MeshBasicMaterial({ map: vigTex, transparent: true, opacity: 0.4, depthTest: false, depthWrite: false });
    const vigMesh = new Mesh(fullQuadGeo, this.vignetteMat);
    vigMesh.position.z = -4;
    this.overlayScene.add(vigMesh);

    // 2. Impact flash quad (strictly opacity 0 under reducedFlashing)
    this.flashMat = new MeshBasicMaterial({ color: 0xffd2cc, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
    const flashMesh = new Mesh(fullQuadGeo, this.flashMat);
    flashMesh.position.z = -3.5;
    this.overlayScene.add(flashMesh);

    // 3. Camera-lens blood splatter + gravity drip canvas overlay
    this.lensCanvas = document.createElement("canvas");
    this.lensCanvas.width = 768;
    this.lensCanvas.height = 432;
    this.lensCtx = this.lensCanvas.getContext("2d")!;
    this.lensTex = new CanvasTexture(this.lensCanvas);
    this.lensTex.colorSpace = SRGBColorSpace;
    this.lensTex.generateMipmaps = false;
    this.lensTex.minFilter = LinearFilter;
    const lensMat = new MeshBasicMaterial({ map: this.lensTex, transparent: true, opacity: 1, depthTest: false, depthWrite: false });
    const lensMesh = new Mesh(fullQuadGeo, lensMat);
    lensMesh.position.z = -3;
    this.overlayScene.add(lensMesh);

    // 4. 2.39:1 Widescreen Cinema Letterbox Bars (top & bottom ~11% each)
    const barGeo = new PlaneGeometry(2, 0.22);
    const barMat = new MeshBasicMaterial({ color: 0x050203, depthTest: false, depthWrite: false });
    const topBar = new Mesh(barGeo, barMat);
    topBar.position.set(0, 0.89, -2);
    const botBar = new Mesh(barGeo, barMat);
    botBar.position.set(0, -0.89, -2);
    this.overlayScene.add(topBar, botBar);

    // 5. 1-shot embossed FATALITY · <FINISHER NAME> stamp mesh
    this.stampCanvas = document.createElement("canvas");
    this.stampCanvas.width = 1024;
    this.stampCanvas.height = 256;
    this.stampTex = new CanvasTexture(this.stampCanvas);
    this.stampTex.colorSpace = SRGBColorSpace;
    this.stampTex.generateMipmaps = false;
    this.stampTex.minFilter = LinearFilter;
    const stampGeo = new PlaneGeometry(1.52, 0.46);
    this.stampMat = new MeshBasicMaterial({ map: this.stampTex, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
    this.stampMesh = new Mesh(stampGeo, this.stampMat);
    this.stampMesh.position.set(0, -0.52, -1);
    this.overlayScene.add(this.stampMesh);

    this.sharedDisposables.push(vigTex, fullQuadGeo, this.vignetteMat, this.flashMat, this.lensTex, lensMat, barGeo, barMat, this.stampTex, stampGeo, this.stampMat);
  }

  private buildSonnyRig(): SonnyRigHandles {
    const root = new Group();
    const furMat = new MeshStandardMaterial({ color: 0x9b6b43, roughness: 0.62, metalness: 0.04 });
    const darkFurMat = new MeshStandardMaterial({ color: 0x4b2f1c, roughness: 0.68, metalness: 0.04 });
    const shirtMat = new MeshStandardMaterial({ color: 0xf1e8d6, roughness: 0.72, metalness: 0.02 });
    const suspenderMat = new MeshStandardMaterial({ color: 0x981a24, roughness: 0.55, metalness: 0.05 });
    const pantsMat = new MeshStandardMaterial({ color: 0x26262a, roughness: 0.74, metalness: 0.04 });
    const blackGlossMat = new MeshStandardMaterial({ color: 0x110e0e, roughness: 0.14, metalness: 0.12 });
    const eyeWhiteMat = new MeshStandardMaterial({ color: 0xfbf4e2, roughness: 0.12, emissive: 0x281808 });
    const mouthDarkMat = new MeshStandardMaterial({ color: 0x1c0306, roughness: 0.35 });
    const toothMat = new MeshStandardMaterial({ color: 0xf5ecd6, roughness: 0.22 });
    const towelMat = new MeshStandardMaterial({ color: 0x8f1822, roughness: 0.78 });

    // Legs & shoes
    const legGeo = new CylinderGeometry(0.12, 0.1, 0.85, 10);
    const shoeGeo = new SphereGeometry(0.16, 10, 8);
    for (const side of [-1, 1]) {
      const leg = new Mesh(legGeo, pantsMat);
      leg.position.set(side * 0.18, 0.44, 0);
      root.add(leg);
      const shoe = new Mesh(shoeGeo, darkFurMat);
      shoe.scale.set(1.0, 0.62, 1.55);
      shoe.position.set(side * 0.18, 0.09, 0.08);
      root.add(shoe);
    }

    // Sculpted torso (LatheGeometry)
    const torso = new Group();
    torso.position.set(0, 0.88, 0);
    const torsoGeo = makeLatheTorso([
      [0.24, 0.0],
      [0.31, 0.24],
      [0.36, 0.58],
      [0.32, 0.78],
      [0.14, 0.86],
    ]);
    const torsoMesh = new Mesh(torsoGeo, shirtMat);
    torso.add(torsoMesh);

    // Burgundy suspenders
    const strapGeo = new CylinderGeometry(0.036, 0.036, 0.78, 8);
    for (const side of [-1, 1]) {
      const strap = new Mesh(strapGeo, suspenderMat);
      strap.position.set(side * 0.16, 0.42, 0.28);
      strap.rotation.x = 0.08;
      torso.add(strap);
    }

    // Sonny's iconic crimson bowling towel draped on his hip
    const towelCurve = new CatmullRomCurve3([
      new Vector3(-0.32, 0.08, 0.12),
      new Vector3(-0.42, -0.18, 0.08),
      new Vector3(-0.36, -0.45, -0.04),
    ]);
    const towelGeo = new TubeGeometry(towelCurve, 10, 0.07, 6, false);
    const towel = new Mesh(towelGeo, towelMat);
    torso.add(towel);

    // Sculpted hound head with elongated snout, floppy ears & hinged snarling jaw!
    const head = new Group();
    head.position.set(0, 1.02, 0.04);

    const craniumGeo = new SphereGeometry(0.32, 16, 12);
    const cranium = new Mesh(craniumGeo, furMat);
    cranium.scale.set(0.92, 1.04, 1.06);
    head.add(cranium);

    const snoutGeo = new CylinderGeometry(0.14, 0.22, 0.44, 12);
    const snout = new Mesh(snoutGeo, furMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.02, 0.32);
    head.add(snout);

    const noseGeo = new SphereGeometry(0.095, 10, 8);
    const nose = new Mesh(noseGeo, blackGlossMat);
    nose.position.set(0, 0.07, 0.54);
    head.add(nose);

    // Dark oral cavity + upper fangs
    const mouthGeo = new SphereGeometry(0.15, 10, 8);
    const mouth = new Mesh(mouthGeo, mouthDarkMat);
    mouth.position.set(0, -0.09, 0.28);
    head.add(mouth);

    const fangGeo = new ConeGeometry(0.028, 0.085, 6);
    for (const side of [-1, 1]) {
      const f = new Mesh(fangGeo, toothMat);
      f.rotation.x = Math.PI;
      f.position.set(side * 0.085, -0.07, 0.41);
      head.add(f);
    }

    // Hinged lower jaw (opens wide into a feral snarl in Shot 2!)
    const jaw = new Group();
    jaw.position.set(0, -0.1, 0.14);
    const lowerJawMesh = new Mesh(snoutGeo, furMat);
    lowerJawMesh.scale.set(0.84, 0.78, 0.52);
    lowerJawMesh.rotation.x = Math.PI / 2;
    lowerJawMesh.position.set(0, -0.05, 0.18);
    jaw.add(lowerJawMesh);
    for (const side of [-1, 1]) {
      const lf = new Mesh(fangGeo, toothMat);
      lf.position.set(side * 0.075, -0.01, 0.28);
      jaw.add(lf);
    }
    head.add(jaw);

    // Expressive eyes + furrowed angry brows
    const eyeGeo = new SphereGeometry(0.075, 10, 8);
    const pupilGeo = new SphereGeometry(0.04, 8, 6);
    const browGeo = new CylinderGeometry(0.03, 0.03, 0.2, 6);
    for (const side of [-1, 1]) {
      const eye = new Mesh(eyeGeo, eyeWhiteMat);
      eye.position.set(side * 0.13, 0.14, 0.26);
      head.add(eye);
      const pupil = new Mesh(pupilGeo, blackGlossMat);
      pupil.position.set(side * 0.13, 0.14, 0.32);
      head.add(pupil);
      const brow = new Mesh(browGeo, darkFurMat);
      brow.rotation.z = side * -0.45 + Math.PI / 2;
      brow.position.set(side * 0.13, 0.23, 0.29);
      head.add(brow);

      // Long floppy brown hound ears (TubeGeometry)
      const earCurve = new CatmullRomCurve3([
        new Vector3(side * 0.27, 0.14, -0.02),
        new Vector3(side * 0.42, -0.08, -0.06),
        new Vector3(side * 0.37, -0.38, 0.02),
      ]);
      const earGeo = new TubeGeometry(earCurve, 10, 0.085, 7, false);
      const ear = new Mesh(earGeo, darkFurMat);
      head.add(ear);
      this.sharedDisposables.push(earGeo);
    }
    torso.add(head);

    // Arms + weapon mount
    const armGeo = new CylinderGeometry(0.095, 0.08, 0.68, 10);
    const fistGeo = new SphereGeometry(0.13, 10, 8);
    const rightArm = new Group();
    rightArm.position.set(0.4, 0.68, 0.05);
    const rMesh = new Mesh(armGeo, shirtMat);
    rMesh.position.set(0, -0.28, 0);
    const rFist = new Mesh(fistGeo, furMat);
    rFist.position.set(0, -0.62, 0.04);
    const weaponMount = new Group();
    weaponMount.position.set(0, -0.62, 0.1);
    rightArm.add(rMesh, rFist, weaponMount);

    const leftArm = new Group();
    leftArm.position.set(-0.4, 0.68, 0.05);
    const lMesh = new Mesh(armGeo, shirtMat);
    lMesh.position.set(0, -0.28, 0);
    const lFist = new Mesh(fistGeo, furMat);
    lFist.position.set(0, -0.62, 0.04);
    leftArm.add(lMesh, lFist);

    // 3 red-hot bowling balls for Kewpie launcher (hidden unless boss === "kewpie")
    const ballGeo = new SphereGeometry(0.19, 12, 10);
    const ballMat = new MeshStandardMaterial({ color: 0x1a181c, emissive: 0x521208, roughness: 0.18, metalness: 0.72 });
    const kewpieBalls: Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const b = new Mesh(ballGeo, ballMat);
      b.visible = false;
      this.scene.add(b);
      kewpieBalls.push(b);
    }

    // Localized weapon muzzle spark glow (hidden under reducedFlashing)
    const muzzleGeo = new SphereGeometry(0.24, 8, 6);
    const muzzleMat = new MeshBasicMaterial({ color: 0xffaa44, transparent: true, opacity: 0 });
    const muzzleGlowMesh = new Mesh(muzzleGeo, muzzleMat);
    muzzleGlowMesh.position.set(0, 0, 0.65);
    weaponMount.add(muzzleGlowMesh);

    torso.add(rightArm, leftArm);
    root.add(torso);
    root.rotation.y = Math.PI / 2; // Sonny faces +X toward boss

    this.sharedDisposables.push(
      furMat, darkFurMat, shirtMat, suspenderMat, pantsMat, blackGlossMat, eyeWhiteMat,
      mouthDarkMat, toothMat, towelMat, legGeo, shoeGeo, torsoGeo, strapGeo, towelGeo,
      craniumGeo, snoutGeo, noseGeo, mouthGeo, fangGeo, eyeGeo, pupilGeo, browGeo,
      armGeo, fistGeo, ballGeo, ballMat, muzzleGeo, muzzleMat,
    );

    return {
      root,
      torso,
      head,
      jaw,
      rightArm,
      leftArm,
      towel,
      weaponMount,
      activeWeapon: null,
      activeWeaponDisposables: [],
      kewpieBalls,
      muzzleGlowMesh,
    };
  }

  private equipSonnyWeapon(bossId: BossId, theme: BossFatalityTheme) {
    if (this.sonny.activeWeapon) {
      this.sonny.weaponMount.remove(this.sonny.activeWeapon);
      for (const d of this.sonny.activeWeaponDisposables) d.dispose();
      this.sonny.activeWeapon = null;
      this.sonny.activeWeaponDisposables = [];
    }
    const g = new Group();
    const disp: Array<BufferGeometry | Material | Texture> = [];
    const metalMat = new MeshStandardMaterial({ color: theme.weaponHex, roughness: 0.18, metalness: 0.86 });
    const bloodTipMat = new MeshStandardMaterial({ color: 0x8e0612, roughness: 0.08, metalness: 0.2 });
    const handleMat = new MeshStandardMaterial({ color: 0x3b2416, roughness: 0.72 });
    disp.push(metalMat, bloodTipMat, handleMat);

    switch (theme.killKind) {
      case "bottle_barrel": {
        // Jagged shattered green champagne bottle
        const botGeo = makeLatheTorso([[0.05, 0], [0.06, 0.25], [0.15, 0.45], [0.15, 0.68]], 12);
        const botMat = new MeshStandardMaterial({ color: 0x267432, roughness: 0.1, metalness: 0.15 });
        const m = new Mesh(botGeo, botMat);
        m.rotation.x = Math.PI / 2;
        const shardGeo = new ConeGeometry(0.11, 0.34, 5);
        const sh = new Mesh(shardGeo, bloodTipMat);
        sh.rotation.x = Math.PI / 2;
        sh.position.z = 0.72;
        g.add(m, sh);
        disp.push(botGeo, botMat, shardGeo);
        break;
      }
      case "cleaver_pot": {
        // Heavy steel butcher cleaver
        const hGeo = new CylinderGeometry(0.045, 0.045, 0.34, 8);
        const h = new Mesh(hGeo, handleMat);
        h.rotation.x = Math.PI / 2;
        const bladeShape = new Shape();
        bladeShape.moveTo(0, -0.05);
        bladeShape.lineTo(0.68, -0.06);
        bladeShape.lineTo(0.64, 0.28);
        bladeShape.lineTo(0, 0.24);
        bladeShape.closePath();
        const bGeo = new ExtrudeGeometry(bladeShape, { depth: 0.035, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 1 });
        const b = new Mesh(bGeo, metalMat);
        b.rotation.y = -Math.PI / 2;
        b.position.set(0.02, -0.06, 0.18);
        g.add(h, b);
        disp.push(hGeo, bGeo);
        break;
      }
      case "cable_roof": {
        // Coiled taut steel clothesline garrote
        const cGeo = new TorusGeometry(0.24, 0.025, 8, 20);
        const c = new Mesh(cGeo, metalMat);
        const g1 = new CylinderGeometry(0.03, 0.03, 0.22, 8);
        const m1 = new Mesh(g1, handleMat);
        m1.position.set(0, 0, 0.25);
        g.add(c, m1);
        disp.push(cGeo, g1);
        break;
      }
      case "pole_impale": {
        // Long gleaming chrome cabaret spear-pole
        const pGeo = new CylinderGeometry(0.045, 0.045, 2.3, 12);
        const p = new Mesh(pGeo, metalMat);
        p.rotation.x = Math.PI / 2;
        p.position.z = 0.65;
        const tipGeo = new ConeGeometry(0.07, 0.32, 8);
        const tip = new Mesh(tipGeo, bloodTipMat);
        tip.rotation.x = Math.PI / 2;
        tip.position.z = 1.9;
        g.add(p, tip);
        disp.push(pGeo, tipGeo);
        break;
      }
      case "vinyl_doors": {
        // Jagged shattered vinyl buzzsaw disc
        const dGeo = new CylinderGeometry(0.36, 0.36, 0.03, 18);
        const d = new Mesh(dGeo, metalMat);
        d.rotation.z = Math.PI / 2;
        d.position.z = 0.32;
        const lblGeo = new CylinderGeometry(0.13, 0.13, 0.036, 12);
        const lblMat = new MeshStandardMaterial({ color: 0xb8323a, roughness: 0.4 });
        const lbl = new Mesh(lblGeo, lblMat);
        lbl.rotation.z = Math.PI / 2;
        lbl.position.z = 0.32;
        g.add(d, lbl);
        disp.push(dGeo, lblGeo, lblMat);
        break;
      }
      case "hook_winch": {
        // Heavy serrated steel tow-hook & chain links
        const hookCurve = new CatmullRomCurve3([
          new Vector3(0, 0, 0),
          new Vector3(0, 0.1, 0.42),
          new Vector3(0, -0.18, 0.62),
          new Vector3(0, -0.32, 0.38),
        ]);
        const hkGeo = new TubeGeometry(hookCurve, 14, 0.055, 8, false);
        const hk = new Mesh(hkGeo, metalMat);
        const linkGeo = new TorusGeometry(0.08, 0.025, 6, 10);
        for (let i = 0; i < 3; i++) {
          const l = new Mesh(linkGeo, metalMat);
          l.position.set(0, 0.05, -0.14 - i * 0.14);
          l.rotation.y = (i % 2) * (Math.PI / 2);
          g.add(l);
        }
        g.add(hk);
        disp.push(hkGeo, linkGeo);
        break;
      }
      case "lamp_voltage": {
        // Jagged brass Tiffany stained-glass lamp
        const stemGeo = new CylinderGeometry(0.04, 0.05, 0.55, 10);
        const stem = new Mesh(stemGeo, metalMat);
        stem.rotation.x = Math.PI / 2;
        stem.position.z = 0.2;
        const shadeGeo = new ConeGeometry(0.32, 0.28, 8, 1, true);
        const shadeMat = new MeshStandardMaterial({ color: 0x3eb4a4, emissive: 0x805a14, roughness: 0.2, side: DoubleSide });
        const shade = new Mesh(shadeGeo, shadeMat);
        shade.rotation.x = -Math.PI / 2;
        shade.position.z = 0.54;
        g.add(stem, shade);
        disp.push(stemGeo, shadeGeo, shadeMat);
        break;
      }
      case "launcher_rupture": {
        // Smoking heavy steel Bowling Ball Launcher cannon!
        const barrelGeo = new CylinderGeometry(0.22, 0.24, 1.05, 14);
        const barrel = new Mesh(barrelGeo, metalMat);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.z = 0.35;
        const ringGeo = new TorusGeometry(0.23, 0.038, 8, 16);
        const ring = new Mesh(ringGeo, new MeshStandardMaterial({ color: 0xd6a13f, roughness: 0.25, metalness: 0.85 }));
        ring.position.z = 0.86;
        const gripGeo = new CylinderGeometry(0.055, 0.06, 0.3, 8);
        const grip = new Mesh(gripGeo, handleMat);
        grip.position.set(0, -0.22, 0.05);
        g.add(barrel, ring, grip);
        disp.push(barrelGeo, ringGeo, ring.material as Material, gripGeo);
        break;
      }
    }

    this.sonny.weaponMount.add(g);
    this.sonny.activeWeapon = g;
    this.sonny.activeWeaponDisposables = disp;
    for (const b of this.sonny.kewpieBalls) {
      b.visible = bossId === "kewpie";
    }
  }

  private buildBossRig(bossId: BossId, theme: BossFatalityTheme): BossRigHandles {
    const disposables: Array<BufferGeometry | Material | Texture> = [];
    const root = new Group();
    const upperBody = new Group();
    upperBody.position.set(0, 0.92, 0);
    root.add(upperBody);

    const bodyMat = new MeshStandardMaterial({ color: theme.bodyHex, roughness: 0.56, metalness: 0.06 });
    const accentMat = new MeshStandardMaterial({ color: theme.accentHex, roughness: 0.42, metalness: 0.1 });
    const darkMat = new MeshStandardMaterial({ color: 0x161214, roughness: 0.32, metalness: 0.14 });
    const eyeWhiteMat = new MeshStandardMaterial({ color: 0xfbf4e4, roughness: 0.12 });
    const yellowEyeMat = new MeshStandardMaterial({ color: 0xf2c230, emissive: 0x3c2804, roughness: 0.14 });
    const mouthDarkMat = new MeshStandardMaterial({ color: 0x1d0205, roughness: 0.35 });
    const toothMat = new MeshStandardMaterial({ color: 0xf2e6cc, roughness: 0.2 });
    const goreCavityMat = new MeshStandardMaterial({ color: 0x5c030a, emissive: 0x1e0103, roughness: 0.08, metalness: 0.12 });
    const ribBoneMat = new MeshStandardMaterial({ color: 0xe6dac2, roughness: 0.22 });
    disposables.push(bodyMat, accentMat, darkMat, eyeWhiteMat, yellowEyeMat, mouthDarkMat, toothMat, goreCavityMat, ribBoneMat);

    // Boss-specific procedural outfit fabric texture
    let outfitMat: MeshStandardMaterial;
    if (bossId === "bertie") {
      const tex = makeFabricTexture("#1b1a22", "#3a3844");
      outfitMat = new MeshStandardMaterial({ map: tex, roughness: 0.65 });
      disposables.push(tex, outfitMat);
    } else if (bossId === "bessie") {
      const tex = makeFabricTexture("#5c267e", "#c97ae8", { sequins: true });
      outfitMat = new MeshStandardMaterial({ map: tex, roughness: 0.3, metalness: 0.35 });
      disposables.push(tex, outfitMat);
    } else if (bossId === "harry") {
      const tex = makeFabricTexture("#243452", "#1c2840", { spots: "#3b2c20", label: "HARRY" });
      outfitMat = new MeshStandardMaterial({ map: tex, roughness: 0.72 });
      disposables.push(tex, outfitMat);
    } else if (bossId === "kewpie") {
      const tex = makeFabricTexture("#d9a528", "#b98618", { label: "KEWPIE" });
      outfitMat = new MeshStandardMaterial({ map: tex, roughness: 0.62 });
      disposables.push(tex, outfitMat);
    } else if (bossId === "desi") {
      const tex = makeFabricTexture("#146876", "#d6a13f", { label: "DDD" });
      outfitMat = new MeshStandardMaterial({ map: tex, roughness: 0.55 });
      disposables.push(tex, outfitMat);
    } else {
      outfitMat = new MeshStandardMaterial({ color: theme.outfitHex, roughness: 0.55, metalness: 0.08 });
      disposables.push(outfitMat);
    }

    // Legs / lower stance
    const legGeo = new CylinderGeometry(0.16, 0.14, 0.9, 10);
    disposables.push(legGeo);
    if (bossId === "charlie") {
      // 6 segmented red crab legs splayed from lower body
      const cLegGeo = new CylinderGeometry(0.065, 0.045, 0.95, 8);
      disposables.push(cLegGeo);
      for (const side of [-1, 1]) {
        for (let k = -1; k <= 1; k++) {
          const cl = new Mesh(cLegGeo, bodyMat);
          cl.position.set(side * 0.68, 0.36, k * 0.34);
          cl.rotation.z = side * 0.62;
          root.add(cl);
        }
      }
    } else {
      for (const side of [-1, 1]) {
        const leg = new Mesh(legGeo, bossId === "kewpie" ? bodyMat : darkMat);
        leg.position.set(side * 0.28, 0.45, 0);
        root.add(leg);
      }
    }

    // Torso & Swellable Belly (sculpted LatheGeometry)
    const isBulk = bossId === "bertie" || bossId === "kewpie" || bossId === "harry";
    const isCrab = bossId === "charlie";
    const torsoGeo = isCrab
      ? makeLatheTorso([[0.45, 0], [0.82, 0.22], [0.88, 0.56], [0.68, 0.85], [0.3, 0.95]])
      : isBulk
        ? makeLatheTorso([[0.42, 0], [0.58, 0.28], [0.62, 0.68], [0.5, 1.05], [0.22, 1.18]])
        : makeLatheTorso([[0.28, 0], [0.36, 0.3], [0.4, 0.72], [0.34, 1.04], [0.16, 1.15]]);
    const torsoMesh = new Mesh(torsoGeo, isCrab ? bodyMat : outfitMat);
    upperBody.add(torsoMesh);
    disposables.push(torsoGeo);

    // Belly group (swells grotesquely on Kewpie & holds internal gore cavity)
    const bellyGeo = new SphereGeometry(isBulk ? 0.54 : 0.36, 16, 12);
    const belly = new Mesh(bellyGeo, bossId === "bertie" ? accentMat : isCrab ? bodyMat : outfitMat);
    belly.position.set(0, 0.44, 0.22);
    // Align textured front shirt label ("KEWPIE", "HARRY", "DDD") squarely facing the front camera
    if (bossId === "kewpie" || bossId === "harry" || bossId === "desi") {
      belly.rotation.y = -Math.PI * 0.5;
    }
    upperBody.add(belly);
    disposables.push(bellyGeo);

    // Ripped cream tuxedo lapels on Kewpie
    if (bossId === "kewpie") {
      const jacketGeo = new CylinderGeometry(0.58, 0.52, 0.92, 12, 1, true, Math.PI * 0.4, Math.PI * 1.2);
      const jacket = new Mesh(jacketGeo, accentMat);
      jacket.position.set(0, 0.6, -0.02);
      upperBody.add(jacket);
      disposables.push(jacketGeo);
    }

    // Exposed Internal Wound Cavity & Cracked Ivory Ribcage (protrudes cleanly beyond belly on Shot 4->5 impact!)
    const woundGroup = new Group();
    woundGroup.position.set(0, 0.52, isBulk ? 0.56 : 0.42);
    const cavGeo = new SphereGeometry(0.36, 12, 10);
    const cav = new Mesh(cavGeo, goreCavityMat);
    cav.scale.set(1.15, 1.28, 0.68);
    woundGroup.add(cav);
    const ribGeo = new TorusGeometry(0.27, 0.038, 6, 14, Math.PI * 1.18);
    for (let r = 0; r < 5; r++) {
      const rib = new Mesh(ribGeo, ribBoneMat);
      rib.position.set(0, -0.22 + r * 0.11, 0.11);
      rib.rotation.x = Math.PI * 0.42;
      rib.rotation.z = (r % 2 === 0 ? 1 : -1) * 0.22;
      woundGroup.add(rib);
    }
    woundGroup.visible = false;
    upperBody.add(woundGroup);
    disposables.push(cavGeo, ribGeo);

    // Sculpted Boss Head + Hinged Jaw (canon-faithful per species!)
    const head = new Group();
    head.position.set(0, isCrab ? 0.72 : 1.32, isCrab ? 0.42 : 0.08);
    const craniumGeo = new SphereGeometry(isBulk ? 0.42 : 0.34, 16, 12);
    const cranium = new Mesh(craniumGeo, bodyMat);
    head.add(cranium);

    const jaw = new Group();
    jaw.position.set(0, -0.14, 0.14);
    const oralGeo = new SphereGeometry(0.18, 10, 8);
    const oral = new Mesh(oralGeo, mouthDarkMat);
    oral.position.set(0, -0.08, 0.24);
    head.add(oral);

    const toothGeo = new ConeGeometry(0.035, 0.1, 6);
    for (let t = -1; t <= 1; t++) {
      const tooth = new Mesh(toothGeo, toothMat);
      tooth.rotation.x = Math.PI;
      tooth.position.set(t * 0.08, -0.04, 0.36);
      head.add(tooth);
    }
    const lowerJawGeo = new SphereGeometry(isBulk ? 0.26 : 0.18, 10, 8);
    const lowerJaw = new Mesh(lowerJawGeo, bodyMat);
    lowerJaw.scale.set(1.0, 0.52, 1.15);
    lowerJaw.position.set(0, -0.08, 0.14);
    jaw.add(lowerJaw);
    head.add(jaw);
    disposables.push(craniumGeo, oralGeo, toothGeo, lowerJawGeo);

    // Eyes (standard white or glowing golden cat/owl eyes)
    const eyeGeo = new SphereGeometry(0.088, 10, 8);
    const pupilGeo = new SphereGeometry(0.045, 8, 6);
    const useYellowEye = bossId === "bessie" || bossId === "ivy" || bossId === "tippi";
    for (const side of [-1, 1]) {
      const eye = new Mesh(eyeGeo, useYellowEye ? yellowEyeMat : eyeWhiteMat);
      eye.position.set(side * 0.16, 0.12, 0.31);
      head.add(eye);
      const pup = new Mesh(pupilGeo, darkMat);
      pup.position.set(side * 0.16, 0.12, 0.38);
      head.add(pup);
    }
    disposables.push(eyeGeo, pupilGeo);

    let rider: Group | undefined;
    let wings: [Object3D, Object3D] | undefined;
    let voltageGlow: MeshStandardMaterial | undefined;

    // Species-specific sculpted signature details!
    if (bossId === "bertie") {
      // Grizzly snout, round bear ears & bartender bow-tie
      const muzzleGeo = new SphereGeometry(0.24, 12, 10);
      const muz = new Mesh(muzzleGeo, new MeshStandardMaterial({ color: 0xa47b56, roughness: 0.6 }));
      muz.position.set(0, -0.02, 0.32);
      const bearEarGeo = new SphereGeometry(0.14, 10, 8);
      for (const side of [-1, 1]) {
        const ear = new Mesh(bearEarGeo, bodyMat);
        ear.position.set(side * 0.32, 0.34, 0);
        head.add(ear);
      }
      const bowGeo = new ConeGeometry(0.09, 0.18, 6);
      for (const side of [-1, 1]) {
        const b = new Mesh(bowGeo, darkMat);
        b.rotation.z = side * Math.PI / 2;
        b.position.set(side * 0.08, 1.05, 0.44);
        upperBody.add(b);
      }
      head.add(muz);
      disposables.push(muzzleGeo, muz.material as Material, bearEarGeo, bowGeo);
    } else if (bossId === "charlie") {
      // Claude the giant crimson crab: twin tall eyestalks + flowing blonde wig + RIDING MOUSE CHEF CHARLIE!
      const stalkGeo = new CylinderGeometry(0.045, 0.055, 0.44, 8);
      for (const side of [-1, 1]) {
        const st = new Mesh(stalkGeo, bodyMat);
        st.position.set(side * 0.24, 0.42, 0.2);
        const eb = new Mesh(eyeGeo, eyeWhiteMat);
        eb.scale.setScalar(1.35);
        eb.position.set(side * 0.24, 0.66, 0.22);
        const ep = new Mesh(pupilGeo, darkMat);
        ep.position.set(side * 0.24, 0.66, 0.32);
        head.add(st, eb, ep);
      }
      // Flowing blonde wig across carapace
      const wigMat = new MeshStandardMaterial({ color: 0xf0d070, roughness: 0.52 });
      const wigCurve = new CatmullRomCurve3([
        new Vector3(-0.68, 0.88, 0.28),
        new Vector3(-0.1, 1.05, 0.08),
        new Vector3(0.45, 0.96, -0.18),
        new Vector3(0.95, 0.72, -0.45),
      ]);
      const wigGeo = new TubeGeometry(wigCurve, 14, 0.22, 8, false);
      const wig = new Mesh(wigGeo, wigMat);
      upperBody.add(wig);
      disposables.push(stalkGeo, wigMat, wigGeo);

      // Tiny grey tuxedo mouse chef Charlie in tall white chef toque riding on top!
      rider = new Group();
      rider.position.set(0.05, 1.18, 0.04);
      const mBodyGeo = new CylinderGeometry(0.11, 0.14, 0.32, 10);
      const mHeadGeo = new SphereGeometry(0.14, 10, 8);
      const mEarGeo = new SphereGeometry(0.08, 8, 6);
      const toqueGeo = makeLatheTorso([[0.1, 0], [0.12, 0.16], [0.19, 0.28], [0.14, 0.38], [0, 0.4]], 10);
      const toqueMat = new MeshStandardMaterial({ color: 0xfbf8f0, roughness: 0.65 });
      rider.add(new Mesh(mBodyGeo, darkMat));
      const mh = new Mesh(mHeadGeo, accentMat);
      mh.position.y = 0.25;
      rider.add(mh);
      for (const side of [-1, 1]) {
        const me = new Mesh(mEarGeo, accentMat);
        me.position.set(side * 0.13, 0.36, 0);
        rider.add(me);
      }
      const toque = new Mesh(toqueGeo, toqueMat);
      toque.position.y = 0.36;
      rider.add(toque);
      upperBody.add(rider);
      disposables.push(mBodyGeo, mHeadGeo, mEarGeo, toqueGeo, toqueMat);
    } else if (bossId === "desi") {
      // Rooster scalloped crimson comb, yellow beak, red wattle, golden tail plumes
      const combGeo = makeCombGeometry();
      const comb = new Mesh(combGeo, accentMat);
      comb.position.set(0, 0.28, -0.02);
      comb.rotation.y = Math.PI / 2;
      const beakGeo = new ConeGeometry(0.12, 0.36, 8);
      const beakMat = new MeshStandardMaterial({ color: 0xf0be38, roughness: 0.38 });
      const beak = new Mesh(beakGeo, beakMat);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 0, 0.44);
      const watGeo = new SphereGeometry(0.1, 8, 6);
      const wat = new Mesh(watGeo, accentMat);
      wat.position.set(0, -0.22, 0.3);
      head.add(comb, beak, wat);
      const tailGeo = new ConeGeometry(0.14, 0.95, 8);
      const tailMat = new MeshStandardMaterial({ color: 0xd88424, roughness: 0.55 });
      for (let k = -1; k <= 1; k++) {
        const pl = new Mesh(tailGeo, tailMat);
        pl.position.set(k * 0.14, 0.42, -0.58);
        pl.rotation.x = -0.85 + k * 0.12;
        upperBody.add(pl);
      }
      disposables.push(combGeo, beakGeo, beakMat, watGeo, tailGeo, tailMat);
    } else if (bossId === "tippi") {
      // Cabaret raven: yellow beak, tilted black top-hat, huge spread feathered wings!
      const beakGeo = new ConeGeometry(0.11, 0.4, 8);
      const beak = new Mesh(beakGeo, accentMat);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, -0.02, 0.44);
      const hatBrimGeo = new CylinderGeometry(0.24, 0.24, 0.04, 12);
      const hatTopGeo = new CylinderGeometry(0.15, 0.13, 0.26, 12);
      const hat = new Group();
      hat.add(new Mesh(hatBrimGeo, darkMat));
      const ht = new Mesh(hatTopGeo, darkMat);
      ht.position.y = 0.14;
      hat.add(ht);
      hat.position.set(0.12, 0.34, 0);
      hat.rotation.z = -0.25;
      head.add(beak, hat);

      const wingGeo = makeWingGeometry(1.15);
      const lw = new Mesh(wingGeo, bodyMat);
      lw.position.set(-0.32, 0.85, -0.15);
      lw.scale.x = -1;
      const rw = new Mesh(wingGeo, bodyMat);
      rw.position.set(0.32, 0.85, -0.15);
      upperBody.add(lw, rw);
      wings = [lw, rw];
      disposables.push(beakGeo, hatBrimGeo, hatTopGeo, wingGeo);
    } else if (bossId === "bessie") {
      // Black cat DJ: pointed cat ears, chunky metallic studio headphones, curved tail!
      const earGeo = new ConeGeometry(0.12, 0.34, 6);
      const hpBandGeo = new TorusGeometry(0.38, 0.04, 8, 16, Math.PI);
      const hpCupGeo = new CylinderGeometry(0.13, 0.13, 0.1, 12);
      const hpMat = new MeshStandardMaterial({ color: 0xa4acb4, roughness: 0.25, metalness: 0.78 });
      const band = new Mesh(hpBandGeo, hpMat);
      band.position.y = 0.08;
      head.add(band);
      for (const side of [-1, 1]) {
        const ear = new Mesh(earGeo, bodyMat);
        ear.position.set(side * 0.2, 0.36, 0.02);
        ear.rotation.z = side * -0.18;
        const cup = new Mesh(hpCupGeo, hpMat);
        cup.rotation.z = Math.PI / 2;
        cup.position.set(side * 0.38, 0.04, 0);
        head.add(ear, cup);
      }
      const tailCurve = new CatmullRomCurve3([
        new Vector3(0, 0.15, -0.28),
        new Vector3(-0.35, 0.38, -0.58),
        new Vector3(-0.55, 0.88, -0.42),
      ]);
      const tailGeo = new TubeGeometry(tailCurve, 12, 0.055, 7, false);
      upperBody.add(new Mesh(tailGeo, bodyMat));
      disposables.push(earGeo, hpBandGeo, hpCupGeo, hpMat, tailGeo);
    } else if (bossId === "harry") {
      // Spotted bulldog mechanic: heavy jowls, curled black handlebar mustache, backwards red cap!
      const jowlGeo = new SphereGeometry(0.24, 10, 8);
      const jowlMat = new MeshStandardMaterial({ color: 0xdec296, roughness: 0.62 });
      const jowl = new Mesh(jowlGeo, jowlMat);
      jowl.scale.set(1.25, 0.78, 1.0);
      jowl.position.set(0, -0.08, 0.32);
      const stacheCurve = new CatmullRomCurve3([
        new Vector3(-0.42, -0.02, 0.44),
        new Vector3(-0.18, -0.06, 0.48),
        new Vector3(0.18, -0.06, 0.48),
        new Vector3(0.42, -0.02, 0.44),
      ]);
      const stacheGeo = new TubeGeometry(stacheCurve, 14, 0.05, 7, false);
      const capGeo = new SphereGeometry(0.36, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
      const brimGeo = new CylinderGeometry(0.26, 0.26, 0.04, 12);
      const cap = new Mesh(capGeo, accentMat);
      cap.position.set(0, 0.16, -0.02);
      const brim = new Mesh(brimGeo, accentMat);
      brim.position.set(0, 0.22, -0.34);
      head.add(jowl, new Mesh(stacheGeo, darkMat), cap, brim);
      disposables.push(jowlGeo, jowlMat, stacheGeo, capGeo, brimGeo);
    } else if (bossId === "ivy") {
      // Great-horned owl socialite: ear tufts, hooked beak, grey pillbox hat, pearls, spread spotted wings!
      const tuftGeo = new ConeGeometry(0.08, 0.36, 6);
      for (const side of [-1, 1]) {
        const tf = new Mesh(tuftGeo, darkMat);
        tf.position.set(side * 0.25, 0.34, 0.06);
        tf.rotation.z = side * -0.45;
        head.add(tf);
      }
      const beakGeo = new ConeGeometry(0.09, 0.24, 8);
      const beak = new Mesh(beakGeo, darkMat);
      beak.rotation.x = Math.PI * 0.62;
      beak.position.set(0, -0.02, 0.38);
      const pillGeo = new CylinderGeometry(0.18, 0.19, 0.16, 12);
      const pill = new Mesh(pillGeo, outfitMat);
      pill.position.set(0, 0.38, -0.02);
      head.add(beak, pill);

      const pearlGeo = new TorusGeometry(0.28, 0.036, 6, 16);
      const pearlMat = new MeshStandardMaterial({ color: 0xf7f2e8, roughness: 0.12, metalness: 0.25 });
      const pearls = new Mesh(pearlGeo, pearlMat);
      pearls.rotation.x = Math.PI * 0.35;
      pearls.position.set(0, 0.94, 0.24);
      upperBody.add(pearls);

      const wingGeo = makeWingGeometry(1.1);
      const lw = new Mesh(wingGeo, bodyMat);
      lw.position.set(-0.32, 0.85, -0.15);
      lw.scale.x = -1;
      const rw = new Mesh(wingGeo, bodyMat);
      rw.position.set(0.32, 0.85, -0.15);
      upperBody.add(lw, rw);
      wings = [lw, rw];
      disposables.push(tuftGeo, beakGeo, pillGeo, pearlGeo, pearlMat, wingGeo);
    } else if (bossId === "kewpie") {
      // Pink pig kingpin: flat pink snout with nostrils, small pig ears, slicked glossy black pompadour!
      const pigSnoutGeo = new CylinderGeometry(0.14, 0.16, 0.18, 12);
      const pigSnoutMat = new MeshStandardMaterial({ color: 0xe88a96, roughness: 0.45 });
      const ps = new Mesh(pigSnoutGeo, pigSnoutMat);
      ps.rotation.x = Math.PI / 2;
      ps.position.set(0, 0.0, 0.42);
      const pompGeo = new SphereGeometry(0.32, 12, 8);
      const pomp = new Mesh(pompGeo, darkMat);
      pomp.scale.set(1.05, 0.52, 1.32);
      pomp.position.set(0, 0.34, 0.08);
      const pEarGeo = new ConeGeometry(0.11, 0.22, 6);
      for (const side of [-1, 1]) {
        const pe = new Mesh(pEarGeo, bodyMat);
        pe.position.set(side * 0.34, 0.28, 0.02);
        pe.rotation.z = side * -0.55;
        head.add(pe);
      }
      head.add(ps, pomp);
      disposables.push(pigSnoutGeo, pigSnoutMat, pompGeo, pEarGeo);
    }
    upperBody.add(head);

    // Boss arms / pincers
    const armGeo = isCrab ? new SphereGeometry(0.28, 10, 8) : new CylinderGeometry(0.12, 0.1, 0.78, 10);
    const armMat = isCrab ? new MeshStandardMaterial({ color: 0xe87624, roughness: 0.35 }) : bodyMat;
    if (isCrab) disposables.push(armMat);
    const leftArm = new Mesh(armGeo, armMat);
    leftArm.position.set(isCrab ? -0.92 : -0.62, 0.78, isCrab ? 0.35 : 0.08);
    if (isCrab) leftArm.scale.set(1.2, 0.85, 1.65);
    const rightArm = new Mesh(armGeo, armMat);
    rightArm.position.set(isCrab ? 0.92 : 0.62, 0.78, isCrab ? 0.35 : 0.08);
    if (isCrab) rightArm.scale.set(1.2, 0.85, 1.65);
    upperBody.add(leftArm, rightArm);
    disposables.push(armGeo);

    // Boss signature stage kill prop (trash barrel, copper stockpot, impaling pole, Tiffany dome, etc.)
    const specialProp = new Group();
    if (bossId === "bertie") {
      // Riveted steel trash barrel behind Bertie
      const canGeo = new CylinderGeometry(0.62, 0.56, 1.15, 16, 1, true);
      const canMat = new MeshStandardMaterial({ color: 0x7a848c, roughness: 0.32, metalness: 0.82, side: DoubleSide });
      const can = new Mesh(canGeo, canMat);
      can.position.set(0.65, 0.58, -0.45);
      specialProp.add(can);
      disposables.push(canGeo, canMat);
    } else if (bossId === "charlie") {
      // Steaming riveted copper stockpot
      const potGeo = new CylinderGeometry(0.76, 0.7, 1.1, 18, 1, true);
      const potMat = new MeshStandardMaterial({ color: 0xb6683c, roughness: 0.25, metalness: 0.84, side: DoubleSide });
      const pot = new Mesh(potGeo, potMat);
      pot.position.set(0.55, 0.55, -0.45);
      specialProp.add(pot);
      disposables.push(potGeo, potMat);
    } else if (bossId === "ivy") {
      // Glowing Tiffany dome slammed onto Ivy's head on Shot 5
      const domeGeo = new ConeGeometry(0.58, 0.48, 10, 1, true);
      voltageGlow = new MeshStandardMaterial({ color: 0x42b8a8, emissive: 0xd69628, emissiveIntensity: 0.2, roughness: 0.2, side: DoubleSide });
      const dome = new Mesh(domeGeo, voltageGlow);
      dome.position.set(0, 2.55, 0);
      dome.visible = false;
      specialProp.add(dome);
      disposables.push(domeGeo, voltageGlow);
    }
    root.add(specialProp);

    root.rotation.y = -Math.PI / 2; // Boss faces -X toward Sonny

    return {
      root,
      upperBody,
      head,
      jaw,
      leftArm,
      rightArm,
      belly,
      woundGroup,
      specialProp,
      rider,
      wings,
      voltageGlow,
      disposables,
    };
  }

  private ensureBoss(bossId: BossId, fonts: Fonts, overhaul?: OverhaulImages) {
    const theme = BOSS_FATALITY_THEMES[bossId];
    if (this.activeBossId !== bossId) {
      if (this.bossRig) {
        this.scene.remove(this.bossRig.root);
        for (const d of this.bossRig.disposables) d.dispose();
        this.bossRig = null;
      }
      this.activeBossId = bossId;
      this.bossRig = this.buildBossRig(bossId, theme);
      this.scene.add(this.bossRig.root);
      this.equipSonnyWeapon(bossId, theme);

      this.debrisMat.color.setHex(theme.debrisHex);
      this.rimLight.color.setHex(theme.rimHex);
      (this.scene.fog as FogExp2).color.setHex(theme.fogHex);

      // Update 1-shot embossed FATALITY stamp texture once per boss
      if (this.stampBossId !== bossId) {
        this.stampBossId = bossId;
        renderStampCanvas(this.stampCanvas, getBoss(bossId).finisherName, fonts);
        this.stampTex.needsUpdate = true;
      }
    }

    // Bind already-loaded stage boss backdrop onto dark curved cyclorama (generateMipmaps=false to save ~33% VRAM!)
    const bgImg = overhaul?.[theme.backdropKey];
    if (bgImg && bgImg.naturalWidth > 0 && bgImg !== this.cycloramaImgRef) {
      if (this.cycloramaTex) {
        this.cycloramaTex.dispose();
        this.cycloramaTex = null;
      }
      const tex = new Texture(bgImg);
      tex.colorSpace = SRGBColorSpace;
      tex.generateMipmaps = false;
      tex.minFilter = LinearFilter;
      tex.needsUpdate = true;
      this.cycloramaTex = tex;
      this.cycloramaImgRef = bgImg;
      this.cycloramaMat.map = tex;
      this.cycloramaMat.color.setHex(0x6e5458);
      this.cycloramaMat.needsUpdate = true;
    } else if (!bgImg && this.cycloramaTex) {
      this.cycloramaTex.dispose();
      this.cycloramaTex = null;
      this.cycloramaImgRef = null;
      this.cycloramaMat.map = null;
      this.cycloramaMat.color.setHex(0x281014);
      this.cycloramaMat.needsUpdate = true;
    }
  }

  /** Pre-compile shaders for a boss during loading / bossCard (never mid-fight!). */
  warmCompile(bossId: BossId, fonts: Fonts, overhaul?: OverhaulImages) {
    if (this.disposed || this.contextLost) return;
    this.ensureBoss(bossId, fonts, overhaul);
    this.renderer.compile(this.scene, this.camera);
    this.renderer.compile(this.overlayScene, this.overlayCam);
  }

  isContextLost(): boolean {
    return this.contextLost;
  }

  render(opts: Fatality3DRenderOpts): boolean {
    if (this.disposed || this.contextLost) return false;
    const { bossId, sf, reducedFlashing, shakeScale, filmGrain, fonts, overhaul, renderW, renderH } = opts;

    const w = Math.max(320, Math.round(renderW));
    const h = Math.max(180, Math.round(renderH));
    if (w !== this.curW || h !== this.curH) {
      this.curW = w;
      this.curH = h;
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }

    const key = `${bossId}|${sf}|${reducedFlashing ? 1 : 0}|${shakeScale.toFixed(2)}|${filmGrain ? 1 : 0}|${w}x${h}|${this.contextEpoch}`;
    if (key === this.lastRenderKey) {
      // 120 Hz zero-step memoization hit: 0.0 ms GPU/CPU, CoreAnimation retains last IOSurface!
      return true;
    }
    this.lastRenderKey = key;

    this.ensureBoss(bossId, fonts, overhaul);
    const boss = this.bossRig!;
    const st = evalFatalityTimeline(sf, bossId, reducedFlashing, shakeScale);
    const seed = bossSeedOffset(bossId);

    // Camera pose + single-source deterministic 3D shake
    this.camera.fov = st.fov;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(
      st.camPos[0] + st.shakeOffset[0],
      st.camPos[1] + st.shakeOffset[1],
      st.camPos[2] + st.shakeOffset[2],
    );
    this.camera.lookAt(
      st.camLook[0] + st.shakeOffset[0] * 0.4,
      st.camLook[1] + st.shakeOffset[1] * 0.4,
      st.camLook[2],
    );
    if (st.roll !== 0) {
      this.camera.rotateZ(st.roll);
    }

    // Lighting (strictly 0 flicker when reducedFlashing is ON)
    this.spotLight.intensity = st.spotIntensity + st.lightFlicker;
    this.rimLight.intensity = st.rimIntensity;
    this.fillLight.intensity = st.fillIntensity;

    // Sonny animation
    this.sonny.root.position.set(st.sonnyX, 0, st.sonnyZ);
    this.sonny.torso.rotation.x = st.sonnyAttack * 0.24;
    this.sonny.torso.rotation.y = st.sonnyTowelWipe * -0.42;
    this.sonny.jaw.rotation.x = st.sonnyJaw * 0.52;
    this.sonny.rightArm.rotation.x = -0.35 - st.sonnyAttack * 1.38;
    this.sonny.leftArm.rotation.x = st.sonnyTowelWipe > 0 ? -0.9 * Math.sin(st.sonnyTowelWipe * Math.PI) : 0.25 + st.sonnyAttack * 0.35;
    this.sonny.towel.rotation.z = st.sonnyTowelWipe * 0.48;

    const muzzleMat = this.sonny.muzzleGlowMesh.material as MeshBasicMaterial;
    muzzleMat.opacity = st.muzzleFlash;
    this.sonny.muzzleGlowMesh.visible = st.muzzleFlash > 0.01;

    // Kewpie 3-ball launcher rapid volley streaming into Kewpie's gut
    if (bossId === "kewpie") {
      const ballStarts = [104, 198, 230];
      for (let bi = 0; bi < 3; bi++) {
        const bm = this.sonny.kewpieBalls[bi];
        const age = sf - ballStarts[bi];
        if (age >= 0 && age < 22 && sf < 265) {
          const prog = age / 22;
          bm.visible = true;
          bm.position.set(st.sonnyX + 0.85 + prog * (st.bossX - st.sonnyX - 0.85), 1.48 + Math.sin(prog * Math.PI) * 0.16, 0.22);
          bm.rotation.z -= 0.45;
        } else {
          bm.visible = false;
        }
      }
    }

    // Boss animation, structural trauma & collapse
    boss.root.position.set(st.bossX, -st.bossCollapse * 0.52, st.bossZ);
    boss.root.rotation.x = -st.bossCollapse * 1.18;
    boss.root.rotation.z = st.bossCollapse * 0.42;
    boss.upperBody.rotation.x = -st.bossRecoil * 0.52;
    boss.upperBody.rotation.z = st.bossTrauma * 0.18;
    boss.head.rotation.x = -st.bossRecoil * 0.35;
    boss.jaw.rotation.x = st.bossJaw * 0.65;
    boss.leftArm.rotation.z = 0.25 + st.bossRecoil * 0.95;
    boss.rightArm.rotation.z = -0.25 - st.bossRecoil * 0.95;

    // Belly inflation (Kewpie) or structural rupture shrinkage!
    const swellScale = bossId === "kewpie" ? 1 + st.bossSwell * 1.25 : 1;
    const ruptured = bossId === "kewpie" && sf >= 235;
    boss.belly.visible = !ruptured;
    boss.belly.scale.set(swellScale, swellScale * 0.96, swellScale * 1.12);

    // Reveal glistening wound cavity + protruding cracked ribs on Shot 4->5 impact!
    if (st.bossTrauma >= 0.25) {
      boss.woundGroup.visible = true;
      const ws = 0.6 + st.bossTrauma * 0.85;
      boss.woundGroup.scale.setScalar(ws);
    } else {
      boss.woundGroup.visible = false;
    }

    if (boss.rider) {
      // Charlie's mouse chef panics and gets launched into the stockpot on Shot 5!
      boss.rider.position.y = 1.18 + Math.sin(sf * 0.35) * 0.08 + st.bossTrauma * 0.35;
      boss.rider.rotation.z = Math.sin(sf * 0.42) * 0.35 - st.bossRecoil * 0.7;
    }
    if (boss.wings) {
      const flap = Math.sin(sf * 0.24) * 0.28 + st.bossRecoil * 0.55;
      boss.wings[0].rotation.y = flap;
      boss.wings[1].rotation.y = -flap;
    }
    if (boss.voltageGlow) {
      const dome = boss.specialProp.children[0];
      if (dome) {
        dome.visible = sf >= 196;
        dome.position.y = sf >= 196 ? Math.max(1.52, 2.55 - (sf - 196) * 0.045) : 2.55;
      }
      boss.voltageGlow.emissiveIntensity = sf >= 106 ? (reducedFlashing ? 1.1 : 1.1 + st.lightFlicker * 3) : 0.2;
    }

    // Expanding glossy blood pool on reflective floor
    if (st.bloodPoolRadius > 0.01) {
      this.bloodPoolMesh.visible = true;
      this.bloodPoolCoreMesh.visible = true;
      this.bloodPoolMesh.position.x = st.bossX;
      this.bloodPoolCoreMesh.position.x = st.bossX;
      this.bloodPoolMesh.scale.set(st.bloodPoolRadius, st.bloodPoolRadius * 0.82, 1);
      this.bloodPoolCoreMesh.scale.set(st.bloodPoolRadius * 0.68, st.bloodPoolRadius * 0.56, 1);
    } else {
      this.bloodPoolMesh.visible = false;
      this.bloodPoolCoreMesh.visible = false;
    }

    // Continuous curved arterial spray ribbons erupting from boss wound site
    if (st.ribbonStrength > 0.01) {
      this.ribbonGroup.visible = true;
      this.ribbonGroup.position.set(st.bossX - 0.15, 1.48 - st.bossCollapse * 0.4, st.bossZ + 0.18);
      for (let i = 0; i < this.ribbonMeshes.length; i++) {
        const rm = this.ribbonMeshes[i];
        const s = st.ribbonStrength * (0.85 + 0.22 * Math.sin(st.warpedImpactSec * 5 + i * 1.4));
        rm.scale.set(s, s, s);
      }
    } else {
      this.ribbonGroup.visible = false;
    }

    // Update InstancedMesh Gore Pools (0 heap allocations!)
    const ox = st.bossX - 0.1;
    const oy = 1.45;
    const oz = st.bossZ + 0.15;

    // 1. Velocity-oriented sleek arterial blood droplets & fine mist (3x thinner liquid needles, never chunky capsules!)
    let dCount = 0;
    for (let i = 0; i < st.activeDroplets; i++) {
      evalGoreBallistic(this.tmpBallistic, "droplet", i, seed, st.warpedImpactSec, ox, oy, oz);
      if (!this.tmpBallistic.active) continue;
      this.tmpPos.set(this.tmpBallistic.x, this.tmpBallistic.y, this.tmpBallistic.z);
      this.tmpVel.set(this.tmpBallistic.vx, this.tmpBallistic.vy, this.tmpBallistic.vz);
      const spd = this.tmpVel.length();
      const fine = i % 3 === 0 ? 0.22 : i % 3 === 1 ? 0.32 : 0.42;
      if (spd > 0.25 && this.tmpBallistic.y > 0.05) {
        this.tmpVel.multiplyScalar(1 / spd);
        this.tmpQuat.setFromUnitVectors(this.tmpUpZ, this.tmpVel);
        const stretch = Math.min(3.1, 0.95 + spd * 0.22);
        this.tmpScale.set(
          this.tmpBallistic.scale * fine,
          this.tmpBallistic.scale * fine,
          this.tmpBallistic.scale * stretch * 0.65,
        );
      } else {
        // Organic flat wet floor splatter
        this.tmpQuat.identity();
        const puddleR = this.tmpBallistic.scale * (0.95 + (i % 4) * 0.28);
        this.tmpScale.set(puddleR, this.tmpBallistic.scale * 0.08, puddleR * 0.86);
      }
      this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.dropletMesh.setMatrixAt(dCount++, this.tmpMat);
    }
    this.dropletMesh.count = dCount;
    if (dCount > 0) this.dropletMesh.instanceMatrix.needsUpdate = true;

    // 2. Cracked bones, ribs, teeth & dark venous chunks
    let cCount = 0;
    for (let i = 0; i < st.activeChunks; i++) {
      evalGoreBallistic(this.tmpBallistic, "chunk", i, seed + 17, st.warpedImpactSec, ox, oy, oz);
      if (!this.tmpBallistic.active) continue;
      this.tmpPos.set(this.tmpBallistic.x, this.tmpBallistic.y, this.tmpBallistic.z);
      this.tmpEuler.set(this.tmpBallistic.rx, this.tmpBallistic.ry, this.tmpBallistic.rz);
      this.tmpQuat.setFromEuler(this.tmpEuler);
      const isBone = i % 3 === 0;
      this.tmpScale.set(
        this.tmpBallistic.scale * (isBone ? 1.85 : 1.0),
        this.tmpBallistic.scale * (isBone ? 0.42 : 0.85),
        this.tmpBallistic.scale * (isBone ? 0.42 : 1.1),
      );
      this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.chunkMesh.setMatrixAt(cCount++, this.tmpMat);
    }
    this.chunkMesh.count = cCount;
    if (cCount > 0) this.chunkMesh.instanceMatrix.needsUpdate = true;

    // 3. Boss-themed shattered debris
    let bCount = 0;
    for (let i = 0; i < st.activeDebris; i++) {
      evalGoreBallistic(this.tmpBallistic, "debris", i, seed + 53, st.warpedImpactSec, ox, oy, oz);
      if (!this.tmpBallistic.active) continue;
      this.tmpPos.set(this.tmpBallistic.x, this.tmpBallistic.y, this.tmpBallistic.z);
      this.tmpEuler.set(this.tmpBallistic.rx, this.tmpBallistic.ry, this.tmpBallistic.rz);
      this.tmpQuat.setFromEuler(this.tmpEuler);
      this.tmpScale.set(this.tmpBallistic.scale * 1.4, this.tmpBallistic.scale * 0.45, this.tmpBallistic.scale * 1.1);
      this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.debrisMesh.setMatrixAt(bCount++, this.tmpMat);
    }
    this.debrisMesh.count = bCount;
    if (bCount > 0) this.debrisMesh.instanceMatrix.needsUpdate = true;

    // Update Orthographic Overlay Pass (lens blood drips, impact flash, crimson vignette, FATALITY stamp)
    this.vignetteMat.opacity = filmGrain ? st.crimsonVignette : st.crimsonVignette * 0.72;
    this.flashMat.opacity = st.flashAlpha;
    this.stampMat.opacity = st.stampAlpha;
    this.stampMesh.visible = st.stampAlpha > 0.01;
    this.stampMesh.scale.setScalar(st.stampScale);

    // Repaint lens blood canvas ONLY when splatters appear or drip (every 2 sim ticks once splatters exist)
    const quantSf = st.lensSplats.length > 0 ? Math.floor(sf / 2) : -1;
    if (st.lensSplats.length !== this.lastLensCount || quantSf !== this.lastLensSf) {
      this.lastLensCount = st.lensSplats.length;
      this.lastLensSf = quantSf;
      drawLensBloodOverlay(this.lensCtx, this.lensCanvas.width, this.lensCanvas.height, st.lensSplats);
      this.lensTex.needsUpdate = true;
    }

    // Pass 1: 3D Noir-Gore World
    this.renderer.autoClear = true;
    this.renderer.render(this.scene, this.camera);

    // Pass 2: Lightweight Orthographic Cinema Overlay (letterbox, lens blood, flash, embossed FATALITY stamp)
    this.renderer.autoClear = false;
    this.renderer.clearDepth();
    this.renderer.render(this.overlayScene, this.overlayCam);

    return true;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.canvas.removeEventListener("webglcontextlost", this.onLost);
    this.canvas.removeEventListener("webglcontextrestored", this.onRestored);

    if (this.bossRig) {
      this.scene.remove(this.bossRig.root);
      for (const d of this.bossRig.disposables) d.dispose();
      this.bossRig = null;
    }
    if (this.sonny.activeWeapon) {
      for (const d of this.sonny.activeWeaponDisposables) d.dispose();
      this.sonny.activeWeaponDisposables = [];
    }
    if (this.cycloramaTex) {
      this.cycloramaTex.dispose();
      this.cycloramaTex = null;
      this.cycloramaImgRef = null;
    }
    this.envRt.dispose();
    for (const d of this.sharedDisposables) d.dispose();
    this.sharedDisposables.length = 0;

    this.dropletMesh.dispose();
    this.chunkMesh.dispose();
    this.debrisMesh.dispose();

    this.renderer.dispose();
    try {
      this.renderer.forceContextLoss();
    } catch {
      /* ignore if context already lost */
    }
    this.canvas.width = 0;
    this.canvas.height = 0;
  }
}

export function createFatality3DRenderer(
  canvas: HTMLCanvasElement,
  onContextLost?: () => void,
): Fatality3DRenderer | null {
  try {
    return new Fatality3DRenderer(canvas, onContextLost);
  } catch {
    return null;
  }
}
