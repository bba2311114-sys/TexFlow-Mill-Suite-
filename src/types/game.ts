export type FighterId = 'teacher' | 'student';

export type GameState =
  | 'TITLE_MENU'
  | 'ROUND_INTRO'
  | 'PLAYING'
  | 'PAUSED'
  | 'ROUND_OVER'
  | 'GAME_OVER';

export type GameMode = 'CPU' | 'LOCAL_2P';
export type Difficulty = 'easy' | 'normal' | 'hard';
export type ActiveView = 'brawl' | 'keyart' | 'roster';

export interface MoveSpec {
  name: string;
  keyP1: string;
  keyP2: string;
  type: string;
  description: string;
}

export interface FighterConfig {
  id: FighterId;
  name: string;
  title: string;
  role: string;
  portraitSrc: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  weapon: string;
  superName: string;
  speed: number;
  jumpPower: number;
  powerMultiplier: number;
  moves: MoveSpec[];
}

export type ActionType =
  | 'idle'
  | 'walk'
  | 'jump'
  | 'block'
  | 'light'
  | 'heavy'
  | 'projectile'
  | 'super'
  | 'hitstun'
  | 'ko'
  | 'victory';

export interface FighterRuntime {
  id: FighterId;
  slot: 1 | 2;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  trailHp: number;
  maxHp: number;
  superMeter: number;
  action: ActionType;
  actionTimer: number;
  actionDuration: number;
  hasHitThisAction: boolean;
  comboCount: number;
  comboResetTimer: number;
  invulnTimer: number;
  hitsLanded: number;
  maxCombo: number;
  damageDealt: number;
  roundsWon: number;
}

export interface Projectile {
  id: number;
  ownerSlot: 1 | 2;
  kind: 'textbook' | 'airplane' | 'chalk';
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  spin: number;
  damage: number;
  radius: number;
  life: number;
  trail: Array<{ x: number; y: number }>;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vRot: number;
  life: number;
  maxLife: number;
  kind: 'spark' | 'chalk' | 'page' | 'ring';
  color: string;
  gradeLabel?: string;
}

export interface FloatingWord {
  text: string;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  scale: number;
}

export interface HudSnapshot {
  p1Id: FighterId;
  p2Id: FighterId;
  p1Hp: number;
  p1TrailHp: number;
  p1Super: number;
  p1Combo: number;
  p1Rounds: number;
  p2Hp: number;
  p2TrailHp: number;
  p2Super: number;
  p2Combo: number;
  p2Rounds: number;
  timer: number;
  roundNumber: number;
  gameState: GameState;
  bannerText: string;
  winnerSlot: 1 | 2 | 'draw' | null;
  p1Stats: { hitsLanded: number; maxCombo: number; damageDealt: number };
  p2Stats: { hitsLanded: number; maxCombo: number; damageDealt: number };
}

export interface InputState {
  left: boolean;
  right: boolean;
  jump: boolean;
  block: boolean;
  light: boolean;
  heavy: boolean;
  projectile: boolean;
  superMove: boolean;
}
