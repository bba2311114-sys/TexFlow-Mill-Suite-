import { useState } from 'react';
import { Download, Eye, EyeOff, Swords } from 'lucide-react';
import { ASSETS } from '../data/fighters';
import { ArcadeHud } from './ArcadeHud';

interface KeyArtStudioProps {
  onLaunchBrawl: () => void;
}

const PALETTE_SWATCHES = [
  { name: 'Royal Blue', hex: '#1D4ED8', role: 'Hoodie & Lockers' },
  { name: 'Chalkboard Green', hex: '#166534', role: 'Classroom Arena Wall' },
  { name: 'Warm Gold', hex: '#F59E0B', role: 'Glowing Yardstick & Sparks' },
  { name: 'Crimson', hex: '#DC2626', role: 'Graded Textbooks & Accents' },
];

export function KeyArtStudio({ onLaunchBrawl }: KeyArtStudioProps) {
  const [showHudOverlay, setShowHudOverlay] = useState(true);
  const [imgError, setImgError] = useState(false);

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = ASSETS.keyArt;
    link.download = 'chalkboard-clash-teachers-vs-students-key-art.jpg';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <section aria-label="Key Art Showcase" className="w-full">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <div>
          <p className="text-xs font-semibold text-amber-400">
            16:9 Widescreen Key Art · Stylized 3D Arcade Render
          </p>
          <h1 className="mt-1 font-display font-extrabold text-2xl sm:text-4xl text-white text-balance">
            Teachers vs. Students Key Art
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowHudOverlay((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            {showHudOverlay ? (
              <>
                <EyeOff className="h-4 w-4 text-amber-400" />
                Hide Mobile HUD
              </>
            ) : (
              <>
                <Eye className="h-4 w-4 text-amber-400" />
                Show Mobile HUD
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Download Art
          </button>

          <button
            type="button"
            onClick={onLaunchBrawl}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-display font-extrabold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Swords className="h-4 w-4" />
            Play Live Arena
          </button>
        </div>
      </div>

      {/* 16:9 Key Art Frame with Toggleable Mobile Game HUD */}
      <div className="relative w-full aspect-video rounded-xl border-2 border-slate-800 bg-slate-900 shadow-2xl overflow-hidden">
        {!imgError ? (
          <img
            src={ASSETS.keyArt}
            alt="Stylized 3D arcade fighting game key art showing Mr. Vance wielding a giant glowing wooden ruler against Leo firing glowing paper airplanes and chalk puffs in a sun-drenched classroom"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center bg-gradient-to-br from-blue-950 via-emerald-950 to-slate-950 p-8 text-center">
            <Swords className="h-12 w-12 text-amber-400 mb-3" />
            <p className="font-display font-bold text-xl text-white">
              Chalkboard Clash Key Art
            </p>
            <p className="text-sm text-slate-400 mt-1">
              Teachers vs. Students Classroom Brawl Illustration
            </p>
          </div>
        )}

        {showHudOverlay && (
          <div className="absolute inset-x-0 top-0 z-10 bg-gradient-to-b from-slate-950/65 via-slate-950/20 to-transparent pb-6">
            <ArcadeHud
              p1Id="teacher"
              p2Id="student"
              p1Hp={82}
              p1TrailHp={92}
              p1Super={68}
              p1Combo={3}
              p1Rounds={1}
              p2Hp={74}
              p2TrailHp={88}
              p2Super={100}
              p2Combo={0}
              p2Rounds={1}
              timer={47}
              roundNumber={3}
              compact
            />
          </div>
        )}
      </div>

      {/* Art Direction & Palette Breakdown */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start border-t border-slate-800/80 pt-7">
        <div className="lg:col-span-7 space-y-3">
          <h2 className="font-display font-bold text-xl text-white">
            Scene Composition & Visual Direction
          </h2>
          <p className="text-sm leading-relaxed text-slate-300">
            Framed in a dynamic low-angle 16:9 side-view perspective inside a sun-drenched high school classroom. Stacked wooden desks, a doodle-filled green chalkboard, and hallway lockers anchor the stage while warm studio rim lighting separates both fighters from the background.
          </p>
          <p className="text-sm leading-relaxed text-slate-300">
            On the left, Mr. Vance clashes mid-swing with a glowing golden yardstick and floating red-graded textbooks; on the right, Leo leaps from the floor firing comic slingshot paper airplanes and chalk puffs amid swirling notebook pages.
          </p>
        </div>

        <div className="lg:col-span-5">
          <h3 className="font-display font-bold text-base text-white mb-3">
            Saturated Brawler Palette
          </h3>
          <div className="grid grid-cols-2 gap-3">
            {PALETTE_SWATCHES.map((sw) => (
              <div
                key={sw.name}
                className="flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-900/70 p-2.5"
              >
                <span
                  className="h-9 w-9 rounded-md border border-slate-950 shrink-0"
                  style={{ backgroundColor: sw.hex }}
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">
                    {sw.name}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {sw.role}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
