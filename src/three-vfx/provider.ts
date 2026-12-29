import {loadEarth} from './earth.ts'
import {components,graph,orderComponents} from './components.ts'
// Cyclone profile bindings adapted from threejs-vfx (MIT, vendor/LICENSE).
// Only the reference runs the original createShaders and _sync. Both share
// the cast clock, particle cues, and touchdown logic.
import { compileSpell, spell, timeline, object } from './spells.ts'
import { bindProfile, follower } from './followers.ts'
import { CycloneAbility } from './vendor/abilities/aether/CycloneAbility.js'
import { Vector3 } from 'three';
import { AbilityPhase } from './vendor/abilities/Ability.js';
import { Tube, TubePath } from './vendor/vfx/Tube.js';
import { FilamentPaths, filamentLook } from './vendor/vfx/FilamentPaths.js';
import { Swarm, Silhouette, LeadPath, swarmParams } from './vendor/vfx/Swarm.js';
import { GroundField, GroundMode, groundFieldParams } from './vendor/vfx/GroundField.js';
import { settings } from './vendor/config/settings.js';
import { saturate, lerp, Easing } from './vendor/utils/math.js';
/** Hard ceilings per ribbon role. The editor's sliders clamp here. */
const MAX_WALL = 18;
const MAX_INTAKE = 12;
/** Samples along one ribbon. Above this a kink is finer than two nodes and only aliases. */
const RIBBON_NODES = 64;
/** Agents the flock's buffer is built with. `swarmCount` clamps here. */
const SWARM_CAPACITY = 192;
const TAU = Math.PI * 2;

/* Module-scope scratch — I3. Nothing below allocates on a frame. */
const _centre = new Vector3();
const _a = new Vector3();
const _b = new Vector3();
/** Filled from settings every frame; the modules read canonical names off these. */
const _look = filamentLook();
const _flock = {...swarmParams(),leadMode:0 as number,silhouette:0 as number};
const _ground = {...groundFieldParams(),centre:_centre};

const definitions:Record<string,Record<string,[string,number,number]>> = {
  tube: { skirt: ['funnelSkirtFlare',0,5], rise:['spinUp',.05,4], opacity: ['funnelOpacity',0,1], height: ['height', 2, 12], mouth: ['funnelMouthFlare', 0, 6] },
  filaments: { count: ['wallRibbons', 0, MAX_WALL], turns: ['ribbonTurns', 0, 8] },
  swarm: { count: ['swarmCount', 0, SWARM_CAPACITY] },
  ground: { reach: ['scourReach', 0.1, 3] },
}

function layer(kind:string, options:Record<string,number> = {}) {
  const values:Record<string,number> = {}
  for (const [key, value] of Object.entries(options)) {
    const spec = definitions[kind][key]
    if (!Array.isArray(spec) || !Number.isFinite(value) || value < spec[1] || value > spec[2])
      throw new RangeError('Invalid ' + kind + '.' + key)
    values[spec[0]] = value
  }
  return { kind, values }
}

export const threeVfx = {
  ...components, spell, timeline, object,
  tube: ({id='tube',bare=false,...options}={}) => {
    const part=layer('tube',options)
    if(bare) Object.assign(part.values,{funnelOpacity:0,whorlRate:0,dustRate:0,debrisRate:0,
      gritRate:0,lightIntensity:0,touchIntensity:0})
    return {...part,id,bare}
  },
  flame: (options:Record<string,any>) => follower('flame',options),
  embers: (options:Record<string,any>) => follower('embers',options),
  light: (options:Record<string,any>) => follower('light',options),
  distortion: (options:Record<string,any>) => follower('distortion',options),
  filaments: (options:Record<string,any>) => Object.assign(components.filaments(options),{tubeLayer:true}),
  swarm: (options:Record<string,any>) => layer('swarm', options),
  ground: (options:Record<string,any>) => layer('ground', options),
  compile(all:Record<string,any>[]) {
    if(all.some(p=>p.kind==='tube')){
      all=all.map(p=>p.tubeLayer?layer('filaments',p.options):p)
    }
    const components=all.filter(p=>p.kind==='component')
    if(components.length){
      let base=all.find(p=>p.kind==='spell')??timeline()
      if(components.some(p=>p.type==='earth')){
        const original=base
        base={...original,descriptor:{...original.descriptor,load:async()=>{
          await loadEarth()
          return original.descriptor.load()
        }}}
        all=all.filter(p=>p!==original)
      }
      const ordered=orderComponents(components as import('./components').Part[],new Set([base.id,base.id+'.origin',base.id+'.impact']))
      all=[base,...all.filter(p=>p!==base&&p.kind!=='component'),graph(ordered,{id:base.id})]
    }
    const parts=all.filter(p=>!('target' in p))
    const links=all.filter(p=>'target' in p)
    const root=parts.find(p=>p.kind==='tube')
    for(const link of links){
      if(!parts.some(p=>p.kind==='spell') && (!root || link.target!==root.id)) throw new Error('Unknown profile '+link.target)
      for(const [key,value] of Object.entries(link.options ?? {})){
        if(key==='color') continue
        if(typeof value!=='number'||!Number.isFinite(value) || value<0 || value>5000 ||
          (key==='at' && value>1) || (key==='count' && !Number.isInteger(value)))
          throw new RangeError('Invalid '+link.kind+'.'+key)
      }
    }
    if(parts.some(p=>p.kind==='spell')) return compileSpell(all)
    if(links.some(p=>p.kind==='object')) throw new Error('Custom objects need a spell anchor')
    const kinds = new Set(parts.map(p => p.kind))
    if (!kinds.has('tube') || kinds.size !== parts.length || parts.some(p => !Object.hasOwn(definitions,p.kind)))
      throw new Error('Use one funnel tube and at most one of each follower')
    const config = Object.assign({}, settings.cyclone, ...parts.map(p => p.values))
    return {
      mount(ctx:Record<string,any>) {
        const cast = new ComposedVortex({...ctx, kinds, links, bare:root!.bare, config:{...config}})
        ctx.scene.add(cast.group)
        return cast
      }
    }
  }
}

class ComposedVortex extends CycloneAbility {
  declare ctx:Record<string,any>
  // The upstream JavaScript class initializes these in createShaders.
  declare funnel:Tube
  declare paths:FilamentPaths
  declare swarm:Swarm
  declare scour:GroundField
  declare _seed:number
  declare _yawRoll:number
  declare _state:{origin:Vector3;target:Vector3;side:Vector3;progress:number;fade:number;widthFade:number;seed:number;time:number}
  declare followers:ReturnType<typeof bindProfile>

  onImpact(){ if(!this.ctx.bare) super.onImpact() }
  _vortexFx(dt:number,scale:number){ if(!this.ctx.bare) super._vortexFx(dt,scale) }
  get config() { return this.ctx.config }
  createShaders() {
    const {kinds} = this.ctx
    /* --- the column: 3 draw calls, and the profile everything reads --- */
    this.funnel = new Tube({
      path: TubePath.FUNNEL,
      prefix: 'funnel',
      // A vortex is smooth along its length and detailed around it: the sway
      // and the mouth flare are low-frequency, but the barrel needs facets or
      // the silhouette polygonises the moment the camera comes close.
      nodes: 72,
      sides: 34,
      renderOrder: 10
    });
    this.group.add(this.funnel.group);
    if(this.ctx.links.length) this.followers=bindProfile(this.group,this.funnel,this.ctx.links)
    if (kinds.has('filaments')) {
      /* --- the ribbons: 2 draw calls for both roles --- */
      this.paths = new FilamentPaths(this.group, {
        samples: RIBBON_NODES,
        capacity: MAX_WALL + MAX_INTAKE,
        renderOrder: 12
      });
    }
    if (kinds.has('swarm')) {
      /* --- the flock: 1 draw call --- */
      this.swarm = new Swarm(this.group, {
        capacity: SWARM_CAPACITY,
        // Leaves, not birds: torn debris tumbles and curls, it does not flap with
        // intent. The silhouette is what stops the flock reading as wildlife.
        silhouette: Silhouette.LEAF,
        additive: false,
        renderOrder: 13
      } as unknown as ConstructorParameters<typeof Swarm>[1]);
    }
    if (kinds.has('ground')) {
      /* --- the floor: 1 draw call --- */
      this.scour = new GroundField(this.group, {
        mode: GroundMode.SCOUR,
        additive: false,
        depthTest: true,
        name: 'CycloneScour'
      });
    }
    /** Unitless dice rolls, re-rolled per cast. The only things a cast keeps. */
    this._seed = 0;
    this._yawRoll = 0;

    /**
     * Scratch state handed to the tube each frame. One object, reused — syncing
     * the column allocates nothing.
     */
    this._state = {
      origin: new Vector3(),
      target: new Vector3(),
      side: new Vector3(),
      progress: 1,
      fade: 1,
      widthFade: 1,
      seed: 0,
      time: 0
    };
  }

  get instanceCount() { return (this.paths?.liveCount ?? 0) + (this.swarm?.count ?? 0) }
  onDestroy() {
    this.paths?.clear()
    this.swarm?.reset()
    this.scour?.setVisible(false)
    this.funnel.visible = false
  }
  dispose() {
    for (const node of [this.funnel, this.paths, this.swarm, this.scour]) node?.dispose()
    this.followers?.dispose()
    this.group.removeFromParent()
  }
  _sync(fade:number) {
    const c = this.config;
    const g = settings.global;
    const stand = this._standAmount();
    const rope = this._ropeAmount();
    const base = this._baseHeight();

    this._centrePoint(_centre);

    /* --- 1 · the column ------------------------------------------------ */
    const state = this._state;
    state.origin.set(_centre.x, base, _centre.z);
    // The mouth stays where it was put; only the foot climbs.
    const height = this.ctx.bare ? base + (c.height-base)*stand : c.height
    state.target.set(_centre.x, Math.max(base + 0.25, height), _centre.z);
    state.side.copy(this.side);
    state.progress = 1;
    state.fade = fade * stand;
    // Two collapses on one number: the touchdown thread on the way up and the
    // rope on the way out. Both are widths, so both belong here rather than in
    // the profile — dragging the profile while it is roping out still works.
    state.widthFade = lerp(c.touchTaper, 1, stand) * lerp(1, c.ropeTaper, Easing.inQuad(rope));
    state.seed = this._seed;
    state.time = this.age;
    this.funnel.sync(c, state, g);
    this.funnel.visible = state.fade > 0.002;

    const footRadius = this.funnel.radiusAt(0)
    if (this.paths) this.syncFilaments(c, g, stand, rope, base, fade, footRadius)
    if (this.swarm) this.syncSwarm(c, g, stand, rope, fade)
    if (this.scour) this.syncGround(c, g, rope, footRadius)
    this.syncParticles(c, g)
    this.followers?.update(this.age,state.fade)
  }

  syncFilaments(c:typeof settings.cyclone, g:typeof settings.global, stand:number, rope:number, base:number, fade:number, footRadius:number) {
    const wallTop = Math.max(0.05, c.ribbonTop);
    const wall = this.paths.role(0);
    this.funnel.pointAt(0, _a);
    this.funnel.pointAt(wallTop, _b);
    wall.spiralIn(
      _a,
      _b,
      footRadius * c.ribbonHug,
      this.funnel.radiusAt(wallTop) * c.ribbonHug,
      c.ribbonTurns,
      c.ribbonSpin,
      c.ribbonCurve,
      c.ribbonPhase,
      c.ribbonWobble
    );
    wall.style(1, 1, c.ribbonDim, 1).ends(1, 1, 1, 1).draw(2, 0.12, -1e4, 0);
    wall.count = Math.round(clampCount(c.wallRibbons, MAX_WALL) * stand);

    // The intake crawls in from the aim circle to the foot, and it is the one
    // role that touches the floor, so it gets the ground damping and a clamp.
    const intake = this.paths.role(1);
    const floor = base + c.intakeFloor;
    _a.set(_centre.x, floor + Math.max(0.05, c.intakeLift), _centre.z);
    _b.set(_centre.x, floor, _centre.z);
    intake.spiralIn(
      _a,
      _b,
      Math.max(footRadius, c.zoneRadius),
      footRadius,
      c.intakeTurns,
      c.intakeSpin,
      c.intakeCurve,
      c.intakePhase,
      c.intakeWobble
    );
    intake.style(1, 1, c.intakeDim, c.intakeDamp).ends(1, 1, 1, 1).draw(2, 0.2, floor, 0);
    // The intake belongs to the *ground*: it is drawn while the whorl is still
    // gathering and retired as the foot leaves the floor, which is the read
    // that says the vortex has let go.
    intake.count = Math.round(clampCount(c.intakeArms, MAX_INTAKE) * (1 - Easing.outQuad(rope)));

    _look.width = c.ribbonWidth;
    _look.glowWidth = c.ribbonGlowWidth;
    _look.glowOpacity = c.ribbonGlowOpacity;
    _look.jitter = c.ribbonJitter;
    _look.jitterScale = c.ribbonJitterScale;
    _look.octaves = c.ribbonOctaves;
    _look.jitterFalloff = c.ribbonJitterFalloff;
    _look.crawl = c.ribbonCrawl;
    _look.pinch = c.ribbonPinch;
    _look.restrike = c.ribbonRestrike;
    _look.flicker = c.ribbonFlicker;
    _look.flickerSpeed = c.ribbonFlickerSpeed;
    _look.strandFlash = c.ribbonStrandFlash;
    _look.coreSharp = c.ribbonCoreSharp;
    _look.glowFalloff = c.ribbonGlowFalloff;
    _look.softFade = c.ribbonSoftFade;
    _look.opacity = c.ribbonOpacity;
    _look.glow = c.ribbonGlow;
    _look.colorCore = c.colorRibbonCore;
    _look.colorInner = c.colorRibbonInner;
    _look.colorOuter = c.colorRibbonOuter;
    _look.colorHalo = c.colorRibbonHalo;
    _look.randomness = g.randomness;
    _look.noiseStrength = g.noiseStrength;
    _look.noiseFrequency = g.noiseFrequency;
    _look.noiseSpeed = g.noiseSpeed;
    _look.opacityScale = g.opacity;
    _look.glowScale = g.glow;
    this.paths.sync(_look, fade, this._seed);
  }

  syncSwarm(c:typeof settings.cyclone, g:typeof settings.global, stand:number, rope:number, fade:number) {
    const ride = saturate(c.swarmRide);
    _flock.count = c.swarmCount;
    _flock.leadMode = LeadPath.ORBIT;
    // A parameter, not a position: `leadS` is the cast's own clock times a live
    // rate, so dragging `swarmRate` while paused moves the flock round.
    _flock.leadS = this.age * c.swarmRate;
    _flock.leadRate = c.swarmRate;
    _flock.orbitTurns = c.swarmTurns;
    _flock.orbitRadius = this.funnel.radiusAt(ride) * c.swarmHug;
    _flock.orbitHeight = this.funnel.pointAt(ride, _a).y;
    _flock.endHeight = 0;
    _flock.latticeX = c.swarmLatticeX;
    _flock.latticeY = c.swarmLatticeY;
    _flock.latticeZ = c.swarmLatticeZ;
    _flock.spacingSide = c.swarmSpacingSide;
    _flock.spacingUp = c.swarmSpacingUp;
    _flock.lag = c.swarmLag;
    _flock.jitter = c.swarmJitter;
    _flock.churn = c.swarmChurn;
    _flock.breathe = c.swarmBreathe;
    _flock.breatheRate = c.swarmBreatheRate;
    _flock.wander = c.swarmWander;
    _flock.wanderScale = c.swarmWanderScale;
    _flock.wanderSpeed = c.swarmWanderSpeed;
    _flock.gather = c.swarmGather;
    _flock.size = c.swarmSize;
    _flock.aspect = c.swarmAspect;
    _flock.sizeJitter = c.swarmSizeJitter;
    _flock.billboard = c.swarmBillboard;
    _flock.bank = c.swarmBank;
    _flock.bankMax = c.swarmBankMax;
    _flock.dihedral = c.swarmDihedral;
    _flock.flapRate = c.swarmFlapRate;
    _flock.curl = c.swarmCurl;
    _flock.edgeStretch = c.swarmEdgeStretch;
    _flock.edgeGain = c.swarmEdgeGain;
    // Debris is picked up as the column stands and dropped as it lets go.
    _flock.reveal = stand * (1 - Easing.inQuad(rope));
    _flock.revealSpread = c.swarmRevealSpread;
    _flock.silhouette = Silhouette.LEAF;
    _flock.lit = c.swarmLit;
    _flock.tint = c.swarmTint;
    _flock.tintJitter = c.swarmTintJitter;
    _flock.tintAlong = c.swarmTintAlong;
    _flock.opacity = c.swarmOpacity * g.opacity * fade;
    _flock.glow = c.swarmGlow * g.glow;
    _flock.softFade = c.swarmSoftFade;
    this.swarm.setBasis(this.origin, this.direction, this.side, this.length);
    this.swarm.setColors(c.colorSwarmA, c.colorSwarmB, c.colorSwarmC, c.colorSwarmD);
    this.swarm.update(this.age, _flock);
  }

  syncGround(c:typeof settings.cyclone, g:typeof settings.global, rope:number, footRadius:number) {
    _ground.centre = _centre;
    _ground.yaw = this._yawRoll * TAU;
    _ground.radius = footRadius * c.scourReach;
    _ground.height = c.scourHeight;
    // The grooves are cut as the whorl arrives and weather out from the outside
    // in once the vortex has gone: `grow` is the front, `recede` eats it back.
    _ground.grow = String(this.phase) === AbilityPhase.TRAVEL ? Easing.outQuad(this.u) : 1;
    _ground.recede = Easing.inQuad(rope) * 0.85;
    _ground.fade = 1;
    _ground.seed = this._seed;
    _ground.edge = c.scourEdge;
    _ground.ragged = c.scourRagged;
    _ground.raggedScale = c.scourRaggedScale;
    _ground.warp = c.scourWarp;
    _ground.relief = c.scourRelief;
    _ground.normalStep = c.scourNormalStep;
    _ground.ambient = c.scourAmbient;
    _ground.wrap = c.scourWrap;
    _ground.specular = c.scourSpecular;
    _ground.gloss = c.scourGloss;
    _ground.parallax = c.scourParallax;
    _ground.depth = c.scourDepth;
    _ground.lift = c.scourLift;
    _ground.sharp = c.scourSharp;
    _ground.detail = c.scourDetail;
    _ground.swirl = c.scourSwirl;
    _ground.arms = c.scourArms;
    _ground.speed = c.scourSpin;
    _ground.additive = c.scourAdditive;
    _ground.emissive = c.scourEmissive;
    _ground.opacity = c.scourOpacity;
    _ground.depthFade = c.scourDepthFade;
    _ground.colorBase = c.colorScourBase;
    _ground.colorEdge = c.colorScourEdge;
    _ground.colorGlow = c.colorScourGlow;
    _ground.colorDeep = c.colorScourDeep;
    _ground.noiseStrength = g.noiseStrength;
    _ground.noiseFrequency = g.noiseFrequency;
    _ground.noiseSpeed = g.noiseSpeed;
    _ground.opacityScale = g.opacity;
    this.scour.update(_ground);
  }
}
/** Whole filaments, never more than the buffer holds. */
function clampCount(value:number, max:number) {
  return Math.max(0, Math.min(max, Math.round(value)));
}
