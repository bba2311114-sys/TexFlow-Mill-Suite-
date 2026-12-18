import { useState } from 'react';
import { Swords } from 'lucide-react';
import { FIGHTERS } from '../data/fighters';
import { FighterId } from '../types/game';

interface FighterRosterProps {
  selectedFighter: FighterId;
  onPlayAs: (id: FighterId) => void;
}

export function FighterRoster({ selectedFighter, onPlayAs }: FighterRosterProps) {
  const [brokenImg, setBrokenImg] = useState<Record<string, boolean>>({});

  return (
    <section aria-label="Fighter Roster" className="w-full">
      <div className="mb-6">
        <p className="text-xs font-semibold text-amber-400">
          Classroom Brawler Roster · Move Sets & Loadouts
        </p>
        <h1 className="mt-1 font-display font-extrabold text-2xl sm:text-4xl text-white text-balance">
          Meet the Contenders
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {(['teacher', 'student'] as FighterId[]).map((fid) => {
          const f = FIGHTERS[fid];
          const isCurrent = selectedFighter === fid;

          return (
            <article
              key={f.id}
              className={`flex flex-col rounded-xl border bg-slate-900/90 overflow-hidden transition-colors ${
                isCurrent ? 'border-amber-400/80' : 'border-slate-800'
              }`}
            >
              <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-5 p-5 border-b border-slate-800">
                <div className="aspect-square w-full sm:w-[180px] rounded-lg border border-slate-700 bg-slate-950 overflow-hidden shrink-0">
                  {!brokenImg[f.id] ? (
                    <img
                      src={f.portraitSrc}
                      alt={f.name}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImg((prev) => ({ ...prev, [f.id]: true }))
                      }
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center bg-slate-900 text-amber-400 font-display font-bold">
                      {f.name}
                    </div>
                  )}
                </div>

                <div className="flex flex-col justify-between min-w-0">
                  <div>
                    <div className="text-xs font-medium text-slate-400">
                      {f.role}
                    </div>
                    <h2 className="mt-1 font-display font-extrabold text-2xl text-white">
                      {f.name}
                    </h2>
                    <p className="text-sm font-semibold text-amber-400">
                      {f.title}
                    </p>
                    <p className="mt-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
                      <span className="font-semibold text-white">Loadout:</span>{' '}
                      {f.weapon}
                    </p>
                  </div>

                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={() => onPlayAs(f.id)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Swords className="h-4 w-4" />
                      Play as {f.name}
                    </button>
                  </div>
                </div>
              </div>

              {/* Move Set List */}
              <div className="p-5 flex-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                  Signature Moves
                </h3>
                <div className="divide-y divide-slate-800/80">
                  {f.moves.map((m) => (
                    <div
                      key={m.name}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2">
                          <span className="font-display font-bold text-sm text-white">
                            {m.name}
                          </span>
                          <span className="text-xs text-slate-400">
                            · {m.type}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {m.description}
                        </p>
                      </div>
                      <div className="shrink-0 font-mono tabular-nums text-xs font-bold text-amber-300 whitespace-nowrap">
                        P1: {m.keyP1} / P2: {m.keyP2}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
