import { useState } from 'react';
import { Search, X } from 'lucide-react';
import type { DesktopNavSection, TextileDatabaseSnapshot } from '../types/textile';

interface GlobalSearchModalProps {
  open: boolean;
  snapshot: TextileDatabaseSnapshot;
  onClose: () => void;
  onSelectResult: (section: DesktopNavSection, targetId?: string) => void;
}

export function GlobalSearchModal({
  open,
  snapshot,
  onClose,
  onSelectResult,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');

  if (!open) return null;

  const q = query.trim().toLowerCase();

  const yarnMatches = snapshot.yarnBatches
    .filter((b) => {
      const item = snapshot.yarnItems.find((i) => i.id === b.yarnItemId);
      if (!q) return true;
      return (
        b.batchBarcode.toLowerCase().includes(q) ||
        b.lotNo.toLowerCase().includes(q) ||
        (item?.count.toLowerCase().includes(q) ?? false) ||
        (item?.composition.toLowerCase().includes(q) ?? false)
      );
    })
    .slice(0, 4);

  const rollMatches = snapshot.fabricRolls
    .filter((r) => {
      const fab = snapshot.fabrics.find((f) => f.id === r.fabricId);
      if (!q) return true;
      return (
        r.rollBarcode.toLowerCase().includes(q) ||
        r.dyeLot.toLowerCase().includes(q) ||
        r.colorName.toLowerCase().includes(q) ||
        (fab?.name.toLowerCase().includes(q) ?? false)
      );
    })
    .slice(0, 4);

  const batchMatches = snapshot.dyeBatches
    .filter((d) => {
      if (!q) return true;
      return (
        d.batchCode.toLowerCase().includes(q) ||
        d.targetShade.toLowerCase().includes(q) ||
        d.labDipRef.toLowerCase().includes(q)
      );
    })
    .slice(0, 4);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search yarn lots, roll barcodes, dye batches, shades... (Esc to close)"
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close global search"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3 space-y-4 text-xs">
          {yarnMatches.length > 0 && (
            <div>
              <div className="px-2 pb-1 text-[11px] font-bold uppercase text-slate-400">
                Yarn Batches
              </div>
              {yarnMatches.map((b) => {
                const item = snapshot.yarnItems.find((i) => i.id === b.yarnItemId);
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      onSelectResult('yarn', b.id);
                      onClose();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left cursor-pointer"
                  >
                    <span>
                      <strong className="font-mono">{b.batchBarcode}</strong> · {item?.count}{' '}
                      {item?.yarnType} ({b.lotNo})
                    </span>
                    <span className="font-mono text-slate-500">{b.netWeightKg} kg</span>
                  </button>
                );
              })}
            </div>
          )}

          {rollMatches.length > 0 && (
            <div>
              <div className="px-2 pb-1 text-[11px] font-bold uppercase text-slate-400">
                Fabric Rolls
              </div>
              {rollMatches.map((r) => {
                const fab = snapshot.fabrics.find((f) => f.id === r.fabricId);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      onSelectResult('fabrics', r.id);
                      onClose();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-xs border border-slate-400"
                        style={{ backgroundColor: r.shadeHex }}
                      />
                      <strong className="font-mono">{r.rollBarcode}</strong> · {fab?.name} (
                      {r.colorName})
                    </span>
                    <span className="font-mono text-slate-500">
                      {r.remainingQty} {r.unit}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {batchMatches.length > 0 && (
            <div>
              <div className="px-2 pb-1 text-[11px] font-bold uppercase text-slate-400">
                Dyeing Pipeline Batches
              </div>
              {batchMatches.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    onSelectResult('pipeline', d.id);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left cursor-pointer"
                >
                  <span>
                    <strong className="font-mono">{d.batchCode}</strong> · {d.targetShade} (
                    {d.labDipRef})
                  </span>
                  <span className="text-slate-500">{d.currentStage}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
