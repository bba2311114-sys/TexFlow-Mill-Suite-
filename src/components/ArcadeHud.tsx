import { FIGHTERS } from '../data/fighters';
import { FighterId } from '../types/game';

interface ArcadeHudProps {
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
  compact?: boolean;
}

export function ArcadeHud({
  p1Id,
  p2Id,
  p1Hp,
  p1TrailHp,
  p1Super,
  p1Combo,
  p1Rounds,
  p2Hp,
  p2TrailHp,
  p2Super,
  p2Combo,
  p2Rounds,
  timer,
  roundNumber,
  compact = false,
}: ArcadeHudProps) {
  const p1 = FIGHTERS[p1Id];
  const p2 = FIGHTERS[p2Id];
  const p1Pct = Math.max(0, Math.min(100, p1Hp));
  const p1TrailPct = Math.max(p1Pct, Math.min(100, p1TrailHp));
  const p2Pct = Math.max(0, Math.min(100, p2Hp));
  const p2TrailPct = Math.max(p2Pct, Math.min(100, p2TrailHp));

  return (
    <div
      className={`pointer-events-none select-none w-full ${
        compact ? 'px-3 pt-2.5 sm:px-5 sm:pt-3' : 'px-3 pt-2.5 sm:px-5 sm:pt-3.5'
      }`}
    >
      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2 sm:gap-4">
        {/* Left Fighter (P1) */}
        <div className="flex items-start gap-2 sm:gap-3">
          <div className="relative shrink-0 h-11 w-11 sm:h-14 sm:w-14 rounded-lg border-2 border-amber-300 bg-slate-900 shadow-[0_4px_0_#0f172a] overflow-hidden">
            <img
              src={p1.portraitSrc}
              alt={p1.name}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>

          <div className="flex-1 min-w-0 pt-0.5">
            <div className="flex items-baseline justify-between gap-2 mb-1">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-display font-extrabold text-xs sm:text-base tracking-tight text-white drop-shadow-[0_2px_0_rgba(0,0,0,0.9)] truncate">
                  {p1.name}
                </span>
                <div className="flex items-center gap-1" aria-label={`Player 1 rounds won: ${p1Rounds}`}>
                  {[0, 1].map((idx) => (
                    <span
                      key={idx}
                      className={`h-2.5 w-2.5 rotate-45 border border-slate-950 ${
                        idx < p1Rounds ? 'bg-amber-400' : 'bg-slate-800/80'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <span className="font-mono tabular-nums text-[11px] sm:text-xs font-bold text-amber-200 drop-shadow-[0_1px_0_rgba(0,0,0,0.9)] whitespace-nowrap">
                HP {Math.ceil(p1Pct)}/100
              </span>
            </div>

            {/* Health Bar */}
            <div className="relative h-4 sm:h-5 w-full rounded-sm border-2 border-slate-950 bg-slate-900/90 shadow-[0_3px_0_#090d16] overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-amber-200/85 transition-all duration-300"
                style={{ width: `${p1TrailPct}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-400 transition-all duration-75"
                style={{ width: `${p1Pct}%` }}
              />
              <div className="absolute inset-x-0 top-0 h-1 bg-white/30" />
            </div>

            {/* Super Meter */}
            <div className="mt-1 flex items-center gap-2">
              <div className="relative h-2 flex-1 rounded-sm border border-slate-950 bg-slate-900/90 overflow-hidden">
                <div
                  className={`h-full transition-all duration-100 ${
                    p1Super >= 100
                      ? 'bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500'
                      : 'bg-gradient-to-r from-emerald-500 to-teal-300'
                  }`}
                  style={{ width: `${Math.min(100, p1Super)}%` }}
                />
              </div>
              <span className="font-mono tabular-nums text-[10px] font-bold text-white/90 drop-shadow-[0_1px_0_rgba(0,0,0,0.9)] whitespace-nowrap">
                {p1Super >= 100 ? 'SUPER READY' : `${Math.floor(p1Super)}%`}
              </span>
            </div>

            {p1Combo >= 2 && (
              <div className="mt-1.5 font-display font-extrabold text-sm sm:text-lg text-amber-300 drop-shadow-[0_2px_0_#090d16]">
                <span className="font-mono tabular-nums">{p1Combo}</span> HIT COMBO
              </div>
            )}
          </div>
        </div>

        {/* Center VS Emblem & Countdown Timer */}
        <div className="flex flex-col items-center shrink-0 -mt-0.5">
          <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1 rounded-md border-2 border-slate-950 bg-slate-900/95 shadow-[0_4px_0_#090d16]">
            <span className="font-display font-extrabold text-xs sm:text-sm tracking-tight text-amber-400">
              VS
            </span>
            <span className="text-slate-500" aria-hidden="true">·</span>
            <span
              className={`font-mono tabular-nums font-bold text-lg sm:text-2xl leading-none ${
                timer <= 15 ? 'text-rose-400' : 'text-white'
              }`}
            >
              {String(Math.max(0, Math.ceil(timer))).padStart(2, '0')}
            </span>
          </div>
          <span className="mt-1 text-[10px] sm:text-[11px] font-bold tracking-wide text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] whitespace-nowrap">
            Round {roundNumber}
          </span>
        </div>

        {/* Right Fighter (P2 / CPU) */}
        <div className="flex items-start gap-2 sm:gap-3 flex-row-reverse">
          <div className="relative shrink-0 h-11 w-11 sm:h-14 sm:w-14 rounded-lg border-2 border-rose-400 bg-slate-900 shadow-[0_4px_0_#0f172a] overflow-hidden">
            <img
              src={p2.portraitSrc}
              alt={p2.name}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>

          <div className="flex-1 min-w-0 pt-0.5">
            <div className="flex items-baseline justify-between gap-2 mb-1 flex-row-reverse">
              <div className="flex items-center gap-2 flex-row-reverse min-w-0">
                <span className="font-display font-extrabold text-xs sm:text-base tracking-tight text-white drop-shadow-[0_2px_0_rgba(0,0,0,0.9)] truncate">
                  {p2.name}
                </span>
                <div className="flex items-center gap-1" aria-label={`Player 2 rounds won: ${p2Rounds}`}>
                  {[0, 1].map((idx) => (
                    <span
                      key={idx}
                      className={`h-2.5 w-2.5 rotate-45 border border-slate-950 ${
                        idx < p2Rounds ? 'bg-amber-400' : 'bg-slate-800/80'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <span className="font-mono tabular-nums text-[11px] sm:text-xs font-bold text-amber-200 drop-shadow-[0_1px_0_rgba(0,0,0,0.9)] whitespace-nowrap">
                HP {Math.ceil(p2Pct)}/100
              </span>
            </div>

            {/* Mirrored Health Bar */}
            <div className="relative h-4 sm:h-5 w-full rounded-sm border-2 border-slate-950 bg-slate-900/90 shadow-[0_3px_0_#090d16] overflow-hidden">
              <div
                className="absolute inset-y-0 right-0 bg-amber-200/85 transition-all duration-300"
                style={{ width: `${p2TrailPct}%` }}
              />
              <div
                className="absolute inset-y-0 right-0 bg-gradient-to-l from-rose-600 via-red-500 to-orange-400 transition-all duration-75"
                style={{ width: `${p2Pct}%` }}
              />
              <div className="absolute inset-x-0 top-0 h-1 bg-white/30" />
            </div>

            {/* Super Meter */}
            <div className="mt-1 flex items-center gap-2 flex-row-reverse">
              <div className="relative h-2 flex-1 rounded-sm border border-slate-950 bg-slate-900/90 overflow-hidden">
                <div
                  className={`ml-auto h-full transition-all duration-100 ${
                    p2Super >= 100
                      ? 'bg-gradient-to-l from-amber-300 via-yellow-400 to-amber-500'
                      : 'bg-gradient-to-l from-emerald-500 to-teal-300'
                  }`}
                  style={{ width: `${Math.min(100, p2Super)}%` }}
                />
              </div>
              <span className="font-mono tabular-nums text-[10px] font-bold text-white/90 drop-shadow-[0_1px_0_rgba(0,0,0,0.9)] whitespace-nowrap">
                {p2Super >= 100 ? 'SUPER READY' : `${Math.floor(p2Super)}%`}
              </span>
            </div>

            {p2Combo >= 2 && (
              <div className="mt-1.5 text-right font-display font-extrabold text-sm sm:text-lg text-rose-300 drop-shadow-[0_2px_0_#090d16]">
                <span className="font-mono tabular-nums">{p2Combo}</span> HIT COMBO
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
