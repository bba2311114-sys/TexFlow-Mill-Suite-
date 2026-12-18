import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { ArcadeHud } from '../components/ArcadeHud';
import { ASSETS, FIGHTERS } from '../data/fighters';
import {
  Difficulty,
  FighterId,
  FighterRuntime,
  FloatingWord,
  GameMode,
  GameState,
  HudSnapshot,
  InputState,
  Particle,
  Projectile,
} from '../types/game';
import {
  drawFighter,
  drawFloatingWord,
  drawParticle,
  drawProjectile,
} from './drawFighters';

const STAGE_W = 1280;
const STAGE_H = 720;
const GROUND_Y = 636;
const GRAVITY = 0.82;
const ROUND_SECONDS = 99;

interface BrawlerCanvasProps {
  p1Fighter: FighterId;
  gameMode: GameMode;
  difficulty: Difficulty;
  autoStartSignal: number;
  onSelectP1Fighter: (id: FighterId) => void;
  onChangeMode: (mode: GameMode) => void;
  onChangeDifficulty: (diff: Difficulty) => void;
}

function emptyInput(): InputState {
  return {
    left: false,
    right: false,
    jump: false,
    block: false,
    light: false,
    heavy: false,
    projectile: false,
    superMove: false,
  };
}

function createFighterRuntime(
  id: FighterId,
  slot: 1 | 2,
  roundsWon = 0
): FighterRuntime {
  return {
    id,
    slot,
    x: slot === 1 ? 350 : 930,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing: slot === 1 ? 1 : -1,
    hp: 100,
    trailHp: 100,
    maxHp: 100,
    superMeter: 0,
    action: 'idle',
    actionTimer: 0,
    actionDuration: 0,
    hasHitThisAction: false,
    comboCount: 0,
    comboResetTimer: 0,
    invulnTimer: 0,
    hitsLanded: 0,
    maxCombo: 0,
    damageDealt: 0,
    roundsWon,
  };
}

export function BrawlerCanvas({
  p1Fighter,
  gameMode,
  difficulty,
  autoStartSignal,
  onSelectP1Fighter,
  onChangeMode,
  onChangeDifficulty,
}: BrawlerCanvasProps) {
  const p2Fighter: FighterId = p1Fighter === 'teacher' ? 'student' : 'teacher';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgImageRef = useRef<HTMLImageElement | null>(null);
  const bgLoadedRef = useRef(false);

  const p1InputRef = useRef<InputState>(emptyInput());
  const p2InputRef = useRef<InputState>(emptyInput());
  const touchInputRef = useRef<InputState>(emptyInput());

  const [muted, setMuted] = useState(false);
  const [showTouchPad, setShowTouchPad] = useState(false);

  const engineRef = useRef<{
    p1: FighterRuntime;
    p2: FighterRuntime;
    projectiles: Projectile[];
    particles: Particle[];
    words: FloatingWord[];
    nextProjId: number;
    timer: number;
    roundNumber: number;
    gameState: GameState;
    stateTimer: number;
    bannerText: string;
    winnerSlot: 1 | 2 | 'draw' | null;
    shakeTimer: number;
    shakeIntensity: number;
    hitstopTimer: number;
    aiThinkTimer: number;
    aiDesiredInput: InputState;
  }>({
    p1: createFighterRuntime(p1Fighter, 1, 0),
    p2: createFighterRuntime(p2Fighter, 2, 0),
    projectiles: [],
    particles: [],
    words: [],
    nextProjId: 1,
    timer: ROUND_SECONDS,
    roundNumber: 1,
    gameState: 'TITLE_MENU',
    stateTimer: 0,
    bannerText: '',
    winnerSlot: null,
    shakeTimer: 0,
    shakeIntensity: 0,
    hitstopTimer: 0,
    aiThinkTimer: 0,
    aiDesiredInput: emptyInput(),
  });

  const [hud, setHud] = useState<HudSnapshot>(() => ({
    p1Id: p1Fighter,
    p2Id: p2Fighter,
    p1Hp: 100,
    p1TrailHp: 100,
    p1Super: 0,
    p1Combo: 0,
    p1Rounds: 0,
    p2Hp: 100,
    p2TrailHp: 100,
    p2Super: 0,
    p2Combo: 0,
    p2Rounds: 0,
    timer: ROUND_SECONDS,
    roundNumber: 1,
    gameState: 'TITLE_MENU',
    bannerText: '',
    winnerSlot: null,
    p1Stats: { hitsLanded: 0, maxCombo: 0, damageDealt: 0 },
    p2Stats: { hitsLanded: 0, maxCombo: 0, damageDealt: 0 },
  }));

  const syncHudSnapshot = useCallback(() => {
    const e = engineRef.current;
    setHud({
      p1Id: e.p1.id,
      p2Id: e.p2.id,
      p1Hp: e.p1.hp,
      p1TrailHp: e.p1.trailHp,
      p1Super: e.p1.superMeter,
      p1Combo: e.p1.comboCount,
      p1Rounds: e.p1.roundsWon,
      p2Hp: e.p2.hp,
      p2TrailHp: e.p2.trailHp,
      p2Super: e.p2.superMeter,
      p2Combo: e.p2.comboCount,
      p2Rounds: e.p2.roundsWon,
      timer: e.timer,
      roundNumber: e.roundNumber,
      gameState: e.gameState,
      bannerText: e.bannerText,
      winnerSlot: e.winnerSlot,
      p1Stats: {
        hitsLanded: e.p1.hitsLanded,
        maxCombo: e.p1.maxCombo,
        damageDealt: Math.round(e.p1.damageDealt),
      },
      p2Stats: {
        hitsLanded: e.p2.hitsLanded,
        maxCombo: e.p2.maxCombo,
        damageDealt: Math.round(e.p2.damageDealt),
      },
    });
  }, []);

  const resetRound = useCallback(
    (roundNumber: number, p1Rounds: number, p2Rounds: number) => {
      const e = engineRef.current;
      const prevP1Stats = {
        hitsLanded: e.p1.hitsLanded,
        maxCombo: e.p1.maxCombo,
        damageDealt: e.p1.damageDealt,
      };
      const prevP2Stats = {
        hitsLanded: e.p2.hitsLanded,
        maxCombo: e.p2.maxCombo,
        damageDealt: e.p2.damageDealt,
      };

      e.p1 = createFighterRuntime(p1Fighter, 1, p1Rounds);
      e.p2 = createFighterRuntime(p2Fighter, 2, p2Rounds);
      if (roundNumber > 1) {
        e.p1.hitsLanded = prevP1Stats.hitsLanded;
        e.p1.maxCombo = prevP1Stats.maxCombo;
        e.p1.damageDealt = prevP1Stats.damageDealt;
        e.p2.hitsLanded = prevP2Stats.hitsLanded;
        e.p2.maxCombo = prevP2Stats.maxCombo;
        e.p2.damageDealt = prevP2Stats.damageDealt;
      }
      e.projectiles = [];
      e.particles = [];
      e.words = [];
      e.timer = ROUND_SECONDS;
      e.roundNumber = roundNumber;
      e.gameState = 'ROUND_INTRO';
      e.stateTimer = 1.45;
      e.bannerText = roundNumber >= 3 ? 'FINAL ROUND' : `ROUND ${roundNumber}`;
      e.winnerSlot = null;
      e.hitstopTimer = 0;
      e.shakeTimer = 0;
      soundEngine.playBell();
      syncHudSnapshot();
    },
    [p1Fighter, p2Fighter, syncHudSnapshot]
  );

  const startNewMatch = useCallback(() => {
    resetRound(1, 0, 0);
  }, [resetRound]);

  // Sync fighter selection on Title Menu or when player swaps sides
  useEffect(() => {
    const e = engineRef.current;
    if (e.gameState === 'TITLE_MENU') {
      e.p1 = createFighterRuntime(p1Fighter, 1, 0);
      e.p2 = createFighterRuntime(p2Fighter, 2, 0);
      syncHudSnapshot();
    } else {
      startNewMatch();
    }
  }, [p1Fighter, p2Fighter, startNewMatch, syncHudSnapshot]);

  // Trigger match start from header Quick Match CTA
  const lastSignalRef = useRef(autoStartSignal);
  useEffect(() => {
    if (autoStartSignal !== lastSignalRef.current) {
      lastSignalRef.current = autoStartSignal;
      startNewMatch();
    }
  }, [autoStartSignal, startNewMatch]);

  // Load classroom arena backdrop
  useEffect(() => {
    const img = new Image();
    img.src = ASSETS.arenaBackdrop;
    img.onload = () => {
      bgImageRef.current = img;
      bgLoadedRef.current = true;
    };
  }, []);

  // Keyboard listener
  useEffect(() => {
    const handleKey = (isDown: boolean) => (ev: KeyboardEvent) => {
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(ev.code) &&
        engineRef.current.gameState === 'PLAYING'
      ) {
        ev.preventDefault();
      }

      const p1 = p1InputRef.current;
      const p2 = p2InputRef.current;

      // P1 WASD + J/K/L/U
      if (ev.code === 'KeyA') p1.left = isDown;
      if (ev.code === 'KeyD') p1.right = isDown;
      if (ev.code === 'KeyW') p1.jump = isDown;
      if (ev.code === 'KeyS') p1.block = isDown;
      if (ev.code === 'KeyJ') p1.light = isDown;
      if (ev.code === 'KeyK') p1.heavy = isDown;
      if (ev.code === 'KeyL') p1.projectile = isDown;
      if (ev.code === 'KeyU') p1.superMove = isDown;

      if (gameMode === 'CPU') {
        // Allow Arrow keys + Z/X/C/V in 1P CPU mode for ergonomic comfort
        if (ev.code === 'ArrowLeft') p1.left = isDown;
        if (ev.code === 'ArrowRight') p1.right = isDown;
        if (ev.code === 'ArrowUp') p1.jump = isDown;
        if (ev.code === 'ArrowDown') p1.block = isDown;
        if (ev.code === 'KeyZ') p1.light = isDown;
        if (ev.code === 'KeyX') p1.heavy = isDown;
        if (ev.code === 'KeyC') p1.projectile = isDown;
        if (ev.code === 'KeyV') p1.superMove = isDown;
      } else {
        // P2 Controls in 2P Local Versus
        if (ev.code === 'ArrowLeft') p2.left = isDown;
        if (ev.code === 'ArrowRight') p2.right = isDown;
        if (ev.code === 'ArrowUp') p2.jump = isDown;
        if (ev.code === 'ArrowDown') p2.block = isDown;
        if (ev.code === 'Digit1' || ev.code === 'Numpad1') p2.light = isDown;
        if (ev.code === 'Digit2' || ev.code === 'Numpad2') p2.heavy = isDown;
        if (ev.code === 'Digit3' || ev.code === 'Numpad3') p2.projectile = isDown;
        if (ev.code === 'Digit4' || ev.code === 'Numpad4') p2.superMove = isDown;
      }

      if (isDown && ev.code === 'Escape') {
        const e = engineRef.current;
        if (e.gameState === 'PLAYING') {
          e.gameState = 'PAUSED';
          syncHudSnapshot();
        } else if (e.gameState === 'PAUSED') {
          e.gameState = 'PLAYING';
          syncHudSnapshot();
        }
      }
    };

    const downHandler = handleKey(true);
    const upHandler = handleKey(false);
    window.addEventListener('keydown', downHandler);
    window.addEventListener('keyup', upHandler);
    return () => {
      window.removeEventListener('keydown', downHandler);
      window.removeEventListener('keyup', upHandler);
    };
  }, [gameMode, syncHudSnapshot]);

  // Main 60fps simulation & render loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudAccumulator = 0;

    const spawnBurst = (
      x: number,
      y: number,
      kind: 'light' | 'heavy' | 'super' | 'block',
      word?: string,
      wordColor = '#FDE047'
    ) => {
      const e = engineRef.current;
      const sparkCount = kind === 'super' ? 16 : kind === 'heavy' ? 11 : 6;
      const colors =
        kind === 'block'
          ? ['#60A5FA', '#E0F2FE', '#93C5FD']
          : ['#FDE047', '#F97316', '#EF4444', '#FFFFFF'];

      for (let i = 0; i < sparkCount; i++) {
        const angle = (Math.PI * 2 * i) / sparkCount + (Math.random() - 0.5) * 0.4;
        const speed = (kind === 'super' ? 9 : 6) * (0.5 + Math.random() * 0.8);
        e.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.5,
          size: kind === 'super' ? 16 : 11,
          rotation: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 0.25,
          life: 0.36 + Math.random() * 0.16,
          maxLife: 0.52,
          kind: 'spark',
          color: colors[i % colors.length],
        });
      }

      // Flying notebook pages & chalk puffs on heavy/super hits
      if (kind === 'heavy' || kind === 'super') {
        const pageCount = kind === 'super' ? 6 : 3;
        const grades = ['A+', 'F!', 'QUIZ', 'B-'];
        for (let i = 0; i < pageCount; i++) {
          e.particles.push({
            x: x + (Math.random() - 0.5) * 30,
            y: y - 20 + (Math.random() - 0.5) * 20,
            vx: (Math.random() - 0.5) * 8,
            vy: -4 - Math.random() * 6,
            size: 13,
            rotation: Math.random() * Math.PI,
            vRot: (Math.random() - 0.5) * 0.22,
            life: 1.0 + Math.random() * 0.5,
            maxLife: 1.5,
            kind: 'page',
            color: '#FFFBEB',
            gradeLabel: grades[i % grades.length],
          });
        }
        for (let i = 0; i < 4; i++) {
          e.particles.push({
            x: x + (Math.random() - 0.5) * 24,
            y: y + (Math.random() - 0.5) * 24,
            vx: (Math.random() - 0.5) * 4,
            vy: -1.5 - Math.random() * 2,
            size: 16 + Math.random() * 12,
            rotation: 0,
            vRot: 0,
            life: 0.45,
            maxLife: 0.45,
            kind: 'chalk',
            color: 'rgba(248, 250, 252, 0.75)',
          });
        }
        e.particles.push({
          x,
          y,
          vx: 0,
          vy: 0,
          size: kind === 'super' ? 68 : 42,
          rotation: 0,
          vRot: 0,
          life: 0.3,
          maxLife: 0.3,
          kind: 'ring',
          color: wordColor,
        });
      }

      if (word) {
        e.words.push({
          text: word,
          x: x + (Math.random() - 0.5) * 26,
          y: y - 34,
          vy: -1.8,
          life: 0.65,
          maxLife: 0.65,
          color: wordColor,
          scale: kind === 'super' ? 1.25 : kind === 'heavy' ? 1.05 : 0.85,
        });
      }
    };

    const applyDamage = (
      attacker: FighterRuntime,
      defender: FighterRuntime,
      rawDamage: number,
      knockbackX: number,
      knockbackY: number,
      hitKind: 'light' | 'heavy' | 'super',
      word: string
    ) => {
      const e = engineRef.current;
      if (defender.action === 'ko' || defender.invulnTimer > 0) return;

      const blocked = defender.action === 'block';
      const finalDamage = blocked ? Math.max(2, rawDamage * 0.25) : rawDamage;
      defender.hp = Math.max(0, defender.hp - finalDamage);

      attacker.damageDealt += finalDamage;
      if (!blocked) {
        attacker.hitsLanded += 1;
        attacker.comboCount += 1;
        attacker.comboResetTimer = 1.65;
        if (attacker.comboCount > attacker.maxCombo) {
          attacker.maxCombo = attacker.comboCount;
        }
      }

      attacker.superMeter = Math.min(100, attacker.superMeter + (blocked ? 7 : hitKind === 'heavy' ? 18 : 12));
      defender.superMeter = Math.min(100, defender.superMeter + (blocked ? 10 : 8));

      defender.vx = attacker.facing * (blocked ? knockbackX * 0.45 : knockbackX);
      if (!blocked && knockbackY < 0) {
        defender.vy = knockbackY;
      }

      if (!blocked) {
        defender.action = defender.hp <= 0 ? 'ko' : 'hitstun';
        defender.actionTimer = 0;
        defender.actionDuration = hitKind === 'super' ? 0.45 : hitKind === 'heavy' ? 0.34 : 0.22;
      }

      soundEngine.playHit(hitKind !== 'light', blocked);
      const impactX = (attacker.x + defender.x) / 2;
      const impactY = defender.y - 84;
      spawnBurst(
        impactX,
        impactY,
        blocked ? 'block' : hitKind,
        blocked ? 'BLOCK!' : word,
        blocked ? '#93C5FD' : hitKind === 'super' ? '#FBBF24' : '#FEF08A'
      );

      if (!blocked && (hitKind === 'heavy' || hitKind === 'super')) {
        e.hitstopTimer = hitKind === 'super' ? 0.08 : 0.045;
        e.shakeTimer = hitKind === 'super' ? 0.28 : 0.16;
        e.shakeIntensity = hitKind === 'super' ? 11 : 6;
      }
    };

    const spawnProjectile = (
      owner: FighterRuntime,
      kind: 'textbook' | 'airplane' | 'chalk',
      vyOffset = 0,
      speedMult = 1
    ) => {
      const e = engineRef.current;
      const baseSpeed = kind === 'airplane' ? 12.2 : kind === 'chalk' ? 10.5 : 9.6;
      e.projectiles.push({
        id: e.nextProjId++,
        ownerSlot: owner.slot,
        kind,
        x: owner.x + owner.facing * 54,
        y: owner.y - 92,
        vx: owner.facing * baseSpeed * speedMult,
        vy: vyOffset,
        rotation: owner.facing === 1 ? 0 : Math.PI,
        spin: kind === 'textbook' ? owner.facing * 0.22 : 0,
        damage: kind === 'chalk' ? 13 : 10,
        radius: 22,
        life: 1.8,
        trail: [],
      });
      soundEngine.playProjectile(kind);
    };

    const computeCpuInput = (cpu: FighterRuntime, target: FighterRuntime, dt: number): InputState => {
      const e = engineRef.current;
      e.aiThinkTimer -= dt;
      if (e.aiThinkTimer > 0) {
        return e.aiDesiredInput;
      }

      const reactDelay = difficulty === 'hard' ? 0.12 : difficulty === 'normal' ? 0.22 : 0.36;
      e.aiThinkTimer = reactDelay + Math.random() * 0.12;

      const inp = emptyInput();
      const dx = target.x - cpu.x;
      const dist = Math.abs(dx);
      const towardLeft = dx < 0;

      // Dodge/jump over incoming projectiles
      const incoming = e.projectiles.find(
        (p) => p.ownerSlot !== cpu.slot && Math.abs(p.x - cpu.x) < 220
      );
      if (incoming && Math.random() < (difficulty === 'hard' ? 0.78 : 0.45)) {
        if (cpu.y >= GROUND_Y - 2) {
          inp.jump = true;
        } else {
          inp.block = true;
        }
      }

      // Guard if target is swinging close
      if (
        dist < 145 &&
        (target.action === 'light' || target.action === 'heavy' || target.action === 'super') &&
        Math.random() < (difficulty === 'hard' ? 0.65 : difficulty === 'normal' ? 0.38 : 0.18)
      ) {
        inp.block = true;
        e.aiDesiredInput = inp;
        return inp;
      }

      // Use Super when ready & in range
      if (cpu.superMeter >= 100 && dist < 340 && Math.random() < 0.6) {
        inp.superMove = true;
        e.aiDesiredInput = inp;
        return inp;
      }

      if (dist > 155) {
        if (towardLeft) inp.left = true;
        else inp.right = true;

        if (dist > 260 && Math.random() < (difficulty === 'hard' ? 0.38 : 0.24)) {
          inp.projectile = true;
        }
      } else {
        const roll = Math.random();
        if (roll < 0.44) inp.light = true;
        else if (roll < 0.78) inp.heavy = true;
        else if (roll < 0.9) inp.block = true;
        else if (cpu.y >= GROUND_Y - 2) inp.jump = true;
      }

      e.aiDesiredInput = inp;
      return inp;
    };

    const updateFighter = (f: FighterRuntime, opp: FighterRuntime, inp: InputState, dt: number) => {
      const cfg = FIGHTERS[f.id];
      const e = engineRef.current;

      // Trail HP catch-up
      if (f.trailHp > f.hp) {
        f.trailHp = Math.max(f.hp, f.trailHp - dt * 28);
      }
      if (f.comboResetTimer > 0) {
        f.comboResetTimer -= dt;
        if (f.comboResetTimer <= 0) f.comboCount = 0;
      }
      if (f.invulnTimer > 0) {
        f.invulnTimer -= dt;
      }

      // Action progression
      const locked =
        f.action === 'light' ||
        f.action === 'heavy' ||
        f.action === 'projectile' ||
        f.action === 'super' ||
        f.action === 'hitstun' ||
        f.action === 'ko' ||
        f.action === 'victory';

      if (locked) {
        f.actionTimer += dt;

        // Active melee hitboxes
        const progress = f.actionDuration > 0 ? f.actionTimer / f.actionDuration : 1;
        if (!f.hasHitThisAction && f.action !== 'hitstun' && f.action !== 'ko' && f.action !== 'victory') {
          if (f.action === 'light' && progress >= 0.32 && progress <= 0.7) {
            const reach = f.id === 'teacher' ? 128 : 112;
            const dx = (opp.x - f.x) * f.facing;
            if (dx > -20 && dx < reach && Math.abs(opp.y - f.y) < 95) {
              f.hasHitThisAction = true;
              applyDamage(
                f,
                opp,
                8 * cfg.powerMultiplier,
                6.5,
                -2.5,
                'light',
                f.id === 'teacher' ? 'SMACK!' : 'KICK!'
              );
            }
          } else if (f.action === 'heavy' && progress >= 0.38 && progress <= 0.75) {
            if (f.id === 'student') {
              // Student fires close-range explosive chalk puff!
              f.hasHitThisAction = true;
              spawnProjectile(f, 'chalk', -0.4, 1.0);
            } else {
              const reach = 158;
              const dx = (opp.x - f.x) * f.facing;
              if (dx > -20 && dx < reach && Math.abs(opp.y - f.y) < 115) {
                f.hasHitThisAction = true;
                applyDamage(f, opp, 16 * cfg.powerMultiplier, 11, -6.5, 'heavy', 'THWACK!');
              }
            }
          } else if (f.action === 'projectile' && progress >= 0.42) {
            f.hasHitThisAction = true;
            spawnProjectile(f, f.id === 'teacher' ? 'textbook' : 'airplane', 0, 1.0);
          } else if (f.action === 'super' && progress >= 0.35) {
            f.hasHitThisAction = true;
            if (f.id === 'teacher') {
              // Detention Decree shockwave!
              e.shakeTimer = 0.25;
              e.shakeIntensity = 9;
              spawnBurst(f.x + f.facing * 95, GROUND_Y - 30, 'super', 'DETENTION!', '#FBBF24');
              const dx = (opp.x - f.x) * f.facing;
              if (dx > -30 && dx < 260 && Math.abs(opp.y - f.y) < 140) {
                applyDamage(f, opp, 28 * cfg.powerMultiplier, 14, -9.5, 'super', 'BAM!');
              }
            } else {
              // Recess Barrage: fan of 4 airplanes + chalk!
              spawnProjectile(f, 'airplane', -2.6, 1.15);
              spawnProjectile(f, 'airplane', -0.6, 1.25);
              spawnProjectile(f, 'airplane', 1.2, 1.1);
              spawnProjectile(f, 'chalk', -1.4, 0.95);
              spawnBurst(f.x + f.facing * 48, f.y - 95, 'super', 'RECESS!', '#38BDF8');
            }
          }
        }

        if (f.actionTimer >= f.actionDuration && f.action !== 'ko' && f.action !== 'victory') {
          f.action = 'idle';
          f.actionTimer = 0;
        }
      } else {
        // Auto-face opponent
        f.facing = opp.x >= f.x ? 1 : -1;

        if (inp.superMove && f.superMeter >= 100) {
          f.superMeter = 0;
          f.action = 'super';
          f.actionTimer = 0;
          f.actionDuration = 0.58;
          f.hasHitThisAction = false;
          if (f.id === 'student' && f.y >= GROUND_Y - 2) {
            f.vy = -12.5;
          }
          soundEngine.playSuper();
        } else if (inp.heavy) {
          f.action = 'heavy';
          f.actionTimer = 0;
          f.actionDuration = 0.44;
          f.hasHitThisAction = false;
          soundEngine.playSwing(true);
        } else if (inp.light) {
          f.action = 'light';
          f.actionTimer = 0;
          f.actionDuration = 0.28;
          f.hasHitThisAction = false;
          soundEngine.playSwing(false);
        } else if (inp.projectile) {
          const activeOwned = e.projectiles.filter((p) => p.ownerSlot === f.slot).length;
          if (activeOwned < 2) {
            f.action = 'projectile';
            f.actionTimer = 0;
            f.actionDuration = 0.36;
            f.hasHitThisAction = false;
          }
        } else if (inp.block && f.y >= GROUND_Y - 2) {
          f.action = 'block';
          f.vx *= 0.6;
        } else {
          // Walk & Jump
          let move = 0;
          if (inp.left) move -= 1;
          if (inp.right) move += 1;
          f.vx = move * cfg.speed;

          if (inp.jump && f.y >= GROUND_Y - 2) {
            f.vy = -cfg.jumpPower;
            f.action = 'jump';
          } else if (f.y < GROUND_Y - 2) {
            f.action = 'jump';
          } else if (move !== 0) {
            f.action = 'walk';
          } else {
            f.action = 'idle';
          }
        }
      }

      // Physics integration
      f.x += f.vx * (dt * 60);
      f.y += f.vy * (dt * 60);
      f.vy += GRAVITY * (dt * 60);

      if (locked && f.action !== 'hitstun') {
        f.vx *= 0.86;
      } else if (f.action === 'hitstun' || f.action === 'ko') {
        f.vx *= 0.91;
      }

      if (f.y >= GROUND_Y) {
        if (f.vy > 8) {
          // Landing chalk dust puff
          e.particles.push({
            x: f.x,
            y: GROUND_Y - 2,
            vx: (Math.random() - 0.5) * 2,
            vy: -0.8,
            size: 14,
            rotation: 0,
            vRot: 0,
            life: 0.25,
            maxLife: 0.25,
            kind: 'chalk',
            color: 'rgba(241, 245, 249, 0.55)',
          });
        }
        f.y = GROUND_Y;
        f.vy = 0;
      }

      // Stage bounds
      f.x = Math.max(84, Math.min(STAGE_W - 84, f.x));
    };

    const resolveFighterOverlap = (a: FighterRuntime, b: FighterRuntime) => {
      const minSep = 74;
      const dx = b.x - a.x;
      if (Math.abs(dx) < minSep && Math.abs(a.y - b.y) < 110) {
        const push = (minSep - Math.abs(dx)) * 0.5;
        const dir = dx >= 0 ? 1 : -1;
        a.x = Math.max(84, Math.min(STAGE_W - 84, a.x - dir * push));
        b.x = Math.max(84, Math.min(STAGE_W - 84, b.x + dir * push));
      }
    };

    const stepSimulation = (dt: number) => {
      const e = engineRef.current;

      if (e.shakeTimer > 0) e.shakeTimer = Math.max(0, e.shakeTimer - dt);
      if (e.hitstopTimer > 0) {
        e.hitstopTimer = Math.max(0, e.hitstopTimer - dt);
        return;
      }

      if (e.gameState === 'ROUND_INTRO') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0.45) {
          e.bannerText = 'FIGHT!';
        }
        if (e.stateTimer <= 0) {
          e.gameState = 'PLAYING';
          e.bannerText = '';
          syncHudSnapshot();
        }
        return;
      }

      if (e.gameState === 'ROUND_OVER') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          if (e.p1.roundsWon >= 2 || e.p2.roundsWon >= 2) {
            e.gameState = 'GAME_OVER';
            e.winnerSlot = e.p1.roundsWon >= 2 ? 1 : 2;
            soundEngine.playVictory();
            syncHudSnapshot();
          } else {
            resetRound(e.roundNumber + 1, e.p1.roundsWon, e.p2.roundsWon);
          }
        }
        return;
      }

      if (e.gameState !== 'PLAYING') {
        return;
      }

      // Countdown timer
      e.timer = Math.max(0, e.timer - dt);

      // Combine keyboard + touch for P1
      const p1Combined: InputState = {
        left: p1InputRef.current.left || touchInputRef.current.left,
        right: p1InputRef.current.right || touchInputRef.current.right,
        jump: p1InputRef.current.jump || touchInputRef.current.jump,
        block: p1InputRef.current.block || touchInputRef.current.block,
        light: p1InputRef.current.light || touchInputRef.current.light,
        heavy: p1InputRef.current.heavy || touchInputRef.current.heavy,
        projectile: p1InputRef.current.projectile || touchInputRef.current.projectile,
        superMove: p1InputRef.current.superMove || touchInputRef.current.superMove,
      };

      const p2Combined =
        gameMode === 'CPU' ? computeCpuInput(e.p2, e.p1, dt) : p2InputRef.current;

      updateFighter(e.p1, e.p2, p1Combined, dt);
      updateFighter(e.p2, e.p1, p2Combined, dt);
      resolveFighterOverlap(e.p1, e.p2);

      // Update projectiles
      for (let i = e.projectiles.length - 1; i >= 0; i--) {
        const p = e.projectiles[i];
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 8) p.trail.shift();

        p.x += p.vx * (dt * 60);
        p.y += p.vy * (dt * 60);
        p.rotation += p.spin * (dt * 60);
        p.life -= dt;

        const target = p.ownerSlot === 1 ? e.p2 : e.p1;
        const owner = p.ownerSlot === 1 ? e.p1 : e.p2;
        const hitDx = Math.abs(p.x - target.x);
        const hitDy = Math.abs(p.y - (target.y - 82));

        if (hitDx < 42 + p.radius && hitDy < 64 + p.radius) {
          applyDamage(
            owner,
            target,
            p.damage * FIGHTERS[owner.id].powerMultiplier,
            p.kind === 'chalk' ? 8 : 5.5,
            -3.5,
            p.kind === 'chalk' ? 'heavy' : 'light',
            p.kind === 'airplane' ? 'ZAP!' : p.kind === 'chalk' ? 'POOF!' : 'F!'
          );
          e.projectiles.splice(i, 1);
          continue;
        }

        if (p.life <= 0 || p.x < -60 || p.x > STAGE_W + 60) {
          e.projectiles.splice(i, 1);
        }
      }

      // Update particles & comic words
      for (let i = e.particles.length - 1; i >= 0; i--) {
        const pt = e.particles[i];
        pt.x += pt.vx * (dt * 60);
        pt.y += pt.vy * (dt * 60);
        if (pt.kind === 'page') {
          pt.vy += 0.14 * (dt * 60);
          pt.vx *= 0.985;
        }
        pt.rotation += pt.vRot * (dt * 60);
        pt.life -= dt;
        if (pt.life <= 0) e.particles.splice(i, 1);
      }

      for (let i = e.words.length - 1; i >= 0; i--) {
        const w = e.words[i];
        w.y += w.vy * (dt * 60);
        w.life -= dt;
        if (w.life <= 0) e.words.splice(i, 1);
      }

      // Check round end (KO or Time Over)
      if (e.p1.hp <= 0 || e.p2.hp <= 0 || e.timer <= 0) {
        if (e.p1.hp <= 0 && e.p2.hp <= 0) {
          e.bannerText = 'DOUBLE K.O.!';
          e.p1.roundsWon += 1;
          e.p2.roundsWon += 1;
        } else if (e.p2.hp <= 0 || (e.timer <= 0 && e.p1.hp > e.p2.hp)) {
          e.p1.roundsWon += 1;
          e.p1.action = 'victory';
          e.bannerText = e.p2.hp <= 0 ? 'K.O.!' : 'TIME OVER!';
        } else if (e.p1.hp <= 0 || (e.timer <= 0 && e.p2.hp > e.p1.hp)) {
          e.p2.roundsWon += 1;
          e.p2.action = 'victory';
          e.bannerText = e.p1.hp <= 0 ? 'K.O.!' : 'TIME OVER!';
        } else {
          e.bannerText = 'DRAW!';
        }
        e.gameState = 'ROUND_OVER';
        e.stateTimer = 1.9;
        soundEngine.playBell();
        syncHudSnapshot();
      }
    };

    const renderFrame = (nowMs: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const e = engineRef.current;
      const timeSec = nowMs / 1000;

      ctx.save();
      if (e.shakeTimer > 0) {
        const sx = (Math.random() - 0.5) * e.shakeIntensity * 2;
        const sy = (Math.random() - 0.5) * e.shakeIntensity * 2;
        ctx.translate(sx, sy);
      }

      // Draw Sun-Drenched Classroom Arena Backdrop
      if (bgLoadedRef.current && bgImageRef.current) {
        ctx.drawImage(bgImageRef.current, -14, -10, STAGE_W + 28, STAGE_H + 20);
        // Gentle warm ground contrast tint for readability
        const floorFade = ctx.createLinearGradient(0, GROUND_Y - 140, 0, STAGE_H);
        floorFade.addColorStop(0, 'rgba(15, 23, 42, 0)');
        floorFade.addColorStop(1, 'rgba(15, 23, 42, 0.32)');
        ctx.fillStyle = floorFade;
        ctx.fillRect(0, GROUND_Y - 140, STAGE_W, STAGE_H - (GROUND_Y - 140));
      } else {
        const grad = ctx.createLinearGradient(0, 0, 0, STAGE_H);
        grad.addColorStop(0, '#1E3A8A');
        grad.addColorStop(0.7, '#166534');
        grad.addColorStop(1, '#78350F');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, STAGE_W, STAGE_H);
      }

      // Fighters
      drawFighter(ctx, e.p1, timeSec, GROUND_Y);
      drawFighter(ctx, e.p2, timeSec, GROUND_Y);

      // Projectiles & FX
      for (const proj of e.projectiles) {
        drawProjectile(ctx, proj);
      }
      for (const pt of e.particles) {
        drawParticle(ctx, pt);
      }
      for (const w of e.words) {
        drawFloatingWord(ctx, w);
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      stepSimulation(dt);
      renderFrame(now);

      hudAccumulator += dt;
      if (hudAccumulator >= 0.05) {
        hudAccumulator = 0;
        if (engineRef.current.gameState === 'PLAYING') {
          syncHudSnapshot();
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [difficulty, gameMode, resetRound, syncHudSnapshot]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const togglePause = () => {
    const e = engineRef.current;
    if (e.gameState === 'PLAYING') {
      e.gameState = 'PAUSED';
      syncHudSnapshot();
    } else if (e.gameState === 'PAUSED') {
      e.gameState = 'PLAYING';
      syncHudSnapshot();
    }
  };

  const bindTouch = (key: keyof InputState) => ({
    onPointerDown: (ev: React.PointerEvent) => {
      ev.preventDefault();
      touchInputRef.current[key] = true;
    },
    onPointerUp: () => {
      touchInputRef.current[key] = false;
    },
    onPointerLeave: () => {
      touchInputRef.current[key] = false;
    },
    onPointerCancel: () => {
      touchInputRef.current[key] = false;
    },
  });

  const p1Config = FIGHTERS[hud.p1Id];
  const p2Config = FIGHTERS[hud.p2Id];

  return (
    <section aria-label="Classroom Arcade Fighting Arena" className="w-full">
      {/* 16:9 Widescreen Arcade Stage Container */}
      <div className="relative w-full aspect-video rounded-xl border-2 border-slate-800 bg-slate-900 shadow-2xl overflow-hidden select-none">
        <canvas
          ref={canvasRef}
          width={STAGE_W}
          height={STAGE_H}
          className="block h-full w-full object-cover"
        />

        {/* Top Mobile Game HUD Overlay */}
        <div className="absolute inset-x-0 top-0 z-10">
          <ArcadeHud
            p1Id={hud.p1Id}
            p2Id={hud.p2Id}
            p1Hp={hud.p1Hp}
            p1TrailHp={hud.p1TrailHp}
            p1Super={hud.p1Super}
            p1Combo={hud.p1Combo}
            p1Rounds={hud.p1Rounds}
            p2Hp={hud.p2Hp}
            p2TrailHp={hud.p2TrailHp}
            p2Super={hud.p2Super}
            p2Combo={hud.p2Combo}
            p2Rounds={hud.p2Rounds}
            timer={hud.timer}
            roundNumber={hud.roundNumber}
          />
        </div>

        {/* Round Intro / KO Banner */}
        {(hud.gameState === 'ROUND_INTRO' || hud.gameState === 'ROUND_OVER') &&
          hud.bannerText && (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
              <div className="px-7 py-3 rounded-lg border-2 border-slate-950 bg-amber-400 text-slate-950 shadow-[0_6px_0_#090d16] -rotate-2">
                <span className="font-display font-extrabold text-3xl sm:text-5xl tracking-tight">
                  {hud.bannerText}
                </span>
              </div>
            </div>
          )}

        {/* Title Menu Overlay */}
        {hud.gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4">
            <div className="w-full max-w-xl rounded-xl border border-slate-700 bg-slate-900/95 p-5 sm:p-7 text-center shadow-2xl">
              <p className="text-xs font-semibold tracking-wide text-amber-400">
                Teachers vs. Students · Best of 3 Rounds
              </p>
              <h1 className="mt-1.5 font-display font-extrabold text-2xl sm:text-4xl text-white text-balance">
                Chalkboard Clash
              </h1>
              <p className="mt-2 text-sm text-slate-300 max-w-md mx-auto">
                Square off inside Room 204. Swing Mr. Vance&apos;s glowing yardstick or fire Leo&apos;s paper-airplane slingshot.
              </p>

              {/* Fighter Picker */}
              <div className="mt-5 grid grid-cols-2 gap-3">
                {(['teacher', 'student'] as FighterId[]).map((fid) => {
                  const fc = FIGHTERS[fid];
                  const active = p1Fighter === fid;
                  return (
                    <button
                      key={fid}
                      type="button"
                      onClick={() => onSelectP1Fighter(fid)}
                      className={`flex items-center gap-3 p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-amber-400 bg-slate-800 text-white'
                          : 'border-slate-700 bg-slate-950/60 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <img
                        src={fc.portraitSrc}
                        alt={fc.name}
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 rounded-md object-cover shrink-0 border border-slate-700"
                      />
                      <div className="min-w-0">
                        <div className="font-display font-bold text-sm truncate">
                          {fc.name}
                        </div>
                        <div className="text-xs text-slate-400 truncate">
                          {fc.title}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={startNewMatch}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Swords className="h-4 w-4" />
                  Start Match
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeMode(gameMode === 'CPU' ? 'LOCAL_2P' : 'CPU')
                  }
                  className="px-4 py-2.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Mode: {gameMode === 'CPU' ? '1P vs CPU' : '2P Local Versus'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Pause Overlay */}
        {hud.gameState === 'PAUSED' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/65 backdrop-blur-[2px] p-4">
            <div className="rounded-xl border border-slate-700 bg-slate-900 p-6 text-center shadow-2xl max-w-sm w-full">
              <h2 className="font-display font-extrabold text-2xl text-white">
                Match Paused
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Press Esc or click Resume to continue the brawl.
              </p>
              <div className="mt-5 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={togglePause}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm cursor-pointer whitespace-nowrap"
                >
                  <Play className="h-4 w-4" />
                  Resume
                </button>
                <button
                  type="button"
                  onClick={startNewMatch}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="h-4 w-4" />
                  Restart
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Game Over Victory Modal */}
        {hud.gameState === 'GAME_OVER' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/70 backdrop-blur-[2px] p-4">
            <div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900/95 p-6 text-center shadow-2xl">
              <p className="text-xs font-semibold text-amber-400">
                Match Complete · Room 204
              </p>
              <h2 className="mt-1 font-display font-extrabold text-2xl sm:text-3xl text-white">
                {hud.winnerSlot === 1
                  ? `${p1Config.name} Wins!`
                  : `${p2Config.name} Wins!`}
              </h2>

              <div className="mt-4 grid grid-cols-2 gap-3 text-left text-xs border-y border-slate-800 py-3">
                <div>
                  <div className="font-bold text-sky-300">{p1Config.name}</div>
                  <div className="mt-1 text-slate-300 font-mono tabular-nums">
                    Hits: {hud.p1Stats.hitsLanded} · Max Combo: {hud.p1Stats.maxCombo}
                  </div>
                  <div className="text-slate-400 font-mono tabular-nums">
                    Damage: {hud.p1Stats.damageDealt}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-rose-300">{p2Config.name}</div>
                  <div className="mt-1 text-slate-300 font-mono tabular-nums">
                    Hits: {hud.p2Stats.hitsLanded} · Max Combo: {hud.p2Stats.maxCombo}
                  </div>
                  <div className="text-slate-400 font-mono tabular-nums">
                    Damage: {hud.p2Stats.damageDealt}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={startNewMatch}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-sm cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="h-4 w-4" />
                  Play Again
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSelectP1Fighter(p1Fighter === 'teacher' ? 'student' : 'teacher')
                  }
                  className="px-4 py-2.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
                >
                  Switch Fighter
                </button>
              </div>
            </div>
          </div>
        )}

        {/* On-Screen Mobile Touch Arcade Controls (Optional Toggle) */}
        {showTouchPad && hud.gameState === 'PLAYING' && (
          <div className="absolute inset-x-0 bottom-3 z-20 flex items-end justify-between px-4 pointer-events-none">
            <div className="flex items-center gap-2 pointer-events-auto">
              <button
                type="button"
                aria-label="Move Left"
                {...bindTouch('left')}
                className="h-12 w-12 rounded-lg border border-slate-700 bg-slate-900/85 text-white flex items-center justify-center active:bg-amber-400 active:text-slate-950"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Jump"
                {...bindTouch('jump')}
                className="h-12 w-12 rounded-lg border border-slate-700 bg-slate-900/85 text-white flex items-center justify-center active:bg-amber-400 active:text-slate-950"
              >
                <ArrowUp className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Guard"
                {...bindTouch('block')}
                className="h-12 w-12 rounded-lg border border-slate-700 bg-slate-900/85 text-sky-300 flex items-center justify-center active:bg-sky-400 active:text-slate-950"
              >
                <Shield className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Move Right"
                {...bindTouch('right')}
                className="h-12 w-12 rounded-lg border border-slate-700 bg-slate-900/85 text-white flex items-center justify-center active:bg-amber-400 active:text-slate-950"
              >
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center gap-2 pointer-events-auto">
              <button
                type="button"
                aria-label="Light Attack"
                {...bindTouch('light')}
                className="h-12 px-3.5 rounded-lg border border-slate-700 bg-slate-900/85 text-white font-bold text-xs active:bg-amber-400 active:text-slate-950"
              >
                Light
              </button>
              <button
                type="button"
                aria-label="Heavy Attack"
                {...bindTouch('heavy')}
                className="h-12 px-3.5 rounded-lg border border-slate-700 bg-rose-600/90 text-white font-bold text-xs active:bg-rose-400"
              >
                Heavy
              </button>
              <button
                type="button"
                aria-label="Launch Projectile"
                {...bindTouch('projectile')}
                className="h-12 px-3.5 rounded-lg border border-slate-700 bg-blue-600/90 text-white font-bold text-xs active:bg-blue-400"
              >
                Shot
              </button>
              <button
                type="button"
                aria-label="Super Move"
                {...bindTouch('superMove')}
                disabled={hud.p1Super < 100}
                className={`h-12 px-3.5 rounded-lg border font-bold text-xs flex items-center gap-1 ${
                  hud.p1Super >= 100
                    ? 'border-amber-300 bg-amber-400 text-slate-950'
                    : 'border-slate-700 bg-slate-900/60 text-slate-500'
                }`}
              >
                <Zap className="h-3.5 w-3.5" />
                Super
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Arena Toolbar & Keyboard Legend Below Stage */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => onSelectP1Fighter('teacher')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                p1Fighter === 'teacher'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Play as Mr. Vance
            </button>
            <button
              type="button"
              onClick={() => onSelectP1Fighter('student')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                p1Fighter === 'student'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Play as Leo
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => onChangeMode('CPU')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                gameMode === 'CPU'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              1P vs CPU
            </button>
            <button
              type="button"
              onClick={() => onChangeMode('LOCAL_2P')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                gameMode === 'LOCAL_2P'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              2P Local
            </button>
          </div>

          {gameMode === 'CPU' && (
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
              {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onChangeDifficulty(d)}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-md capitalize transition-colors cursor-pointer whitespace-nowrap ${
                    difficulty === d
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTouchPad((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              showTouchPad
                ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                : 'border-slate-700 bg-slate-950 text-slate-300 hover:text-white'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            On-Screen Pad
          </button>

          <button
            type="button"
            onClick={togglePause}
            disabled={hud.gameState !== 'PLAYING' && hud.gameState !== 'PAUSED'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-300 hover:text-white disabled:opacity-40 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            {hud.gameState === 'PAUSED' ? (
              <>
                <Play className="h-3.5 w-3.5" />
                Resume
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5" />
                Pause
              </>
            )}
          </button>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute Sound Effects' : 'Mute Sound Effects'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-slate-300 hover:text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            {muted ? (
              <>
                <VolumeX className="h-3.5 w-3.5" />
                Muted
              </>
            ) : (
              <>
                <Volume2 className="h-3.5 w-3.5" />
                Sound On
              </>
            )}
          </button>
        </div>
      </div>

      {/* Clean Unboxed Controls Guide */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-slate-400">
        <div>
          <span className="font-semibold text-slate-200">Player 1 Controls:</span>{' '}
          <span>A / D Move · W Jump · S Guard · J Light · K Heavy · L Projectile · U Super</span>
          {gameMode === 'CPU' && (
            <span className="text-slate-500"> (or Arrow Keys + Z / X / C / V)</span>
          )}
        </div>
        {gameMode === 'LOCAL_2P' && (
          <div>
            <span className="font-semibold text-slate-200">Player 2 Controls:</span>{' '}
            <span>Left / Right Move · Up Jump · Down Guard · 1 Light · 2 Heavy · 3 Projectile · 4 Super</span>
          </div>
        )}
      </div>
    </section>
  );
}
