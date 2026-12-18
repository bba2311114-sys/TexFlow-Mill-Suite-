import React, { useEffect, useState } from 'react';
import { AlertTriangle, Printer, Scissors, Send } from 'lucide-react';
import type {
  MovementType,
  TextileDatabaseSnapshot,
} from '../types/textile';
import { checkDyeLotAndShadeMatch } from '../utils/textileMath';
import { StatusBadge } from './StatusBadge';

interface MovementsAndDispatchViewProps {
  snapshot: TextileDatabaseSnapshot;
  mode: 'movements' | 'dispatch';
  preselectedRollId?: string | null;
  preselectedYarnBatchId?: string | null;
  preselectedType?: MovementType;
  onExecuteMovement: (payload: Record<string, unknown>) => Promise<void>;
}

export function MovementsAndDispatchView({
  snapshot,
  mode,
  preselectedRollId,
  preselectedYarnBatchId,
  preselectedType,
  onExecuteMovement,
}: MovementsAndDispatchViewProps) {
  const [itemType, setItemType] = useState<'yarn' | 'fabric'>(
    preselectedYarnBatchId ? 'yarn' : 'fabric'
  );
  const [batchOrRollId, setBatchOrRollId] = useState<string>(
    preselectedYarnBatchId ||
      preselectedRollId ||
      snapshot.fabricRolls[0]?.id ||
      snapshot.yarnBatches[0]?.id ||
      ''
  );
  const [moveType, setMoveType] = useState<MovementType>(
    preselectedType || (mode === 'dispatch' ? 'Partial Roll Cut' : 'Yarn Issue')
  );
  const [qty, setQty] = useState('15');
  const [wastageQty, setWastageQty] = useState('0.25');
  const [unit, setUnit] = useState<'meters' | 'yards' | 'kg' | 'lbs'>('meters');
  const [referenceNo, setReferenceNo] = useState(
    `WO-${Math.floor(1000 + Math.random() * 8999)}`
  );
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Dispatch allocation shade-check cart
  const [selectedDispatchRollIds, setSelectedDispatchRollIds] = useState<string[]>(() =>
    snapshot.fabricRolls.slice(0, 2).map((r) => r.id)
  );

  useEffect(() => {
    if (preselectedYarnBatchId) {
      setItemType('yarn');
      setBatchOrRollId(preselectedYarnBatchId);
      setMoveType(preselectedType || 'Yarn Issue');
      setUnit('kg');
    } else if (preselectedRollId) {
      setItemType('fabric');
      setBatchOrRollId(preselectedRollId);
      setMoveType(preselectedType || 'Partial Roll Cut');
      const found = snapshot.fabricRolls.find((r) => r.id === preselectedRollId);
      if (found) setUnit(found.unit);
    }
  }, [preselectedRollId, preselectedYarnBatchId, preselectedType, snapshot.fabricRolls]);

  const selectedRolls = snapshot.fabricRolls.filter((r) =>
    selectedDispatchRollIds.includes(r.id)
  );
  const shadeCheck = checkDyeLotAndShadeMatch(selectedRolls);

  const selectedBatch =
    itemType === 'yarn'
      ? snapshot.yarnBatches.find((b) => b.id === batchOrRollId)
      : undefined;
  const selectedRoll =
    itemType === 'fabric'
      ? snapshot.fabricRolls.find((r) => r.id === batchOrRollId)
      : undefined;

  const toggleRollInCart = (id: string) => {
    setSelectedDispatchRollIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      await onExecuteMovement({
        itemType,
        batchOrRollId,
        type: moveType,
        qty: Number(qty),
        wastageQty: Number(wastageQty || 0),
        unit,
        referenceNo,
        notes,
      });
      setSuccessMsg(`Recorded ${moveType} (${qty} ${unit}) for ref ${referenceNo}.`);
      setReferenceNo(`WO-${Math.floor(1000 + Math.random() * 8999)}`);
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Stock movement failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Atomic Deductions · Partial Roll Cutting · Dye-Lot & Shade Allocation Check
        </p>
        <h1 className="mt-1 font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
          {mode === 'dispatch' ? 'Dispatch & Partial Roll Cutting' : 'Stock Movements & Audit Ledger'}
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Atomic Movement / Partial Cut Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
            <Scissors className="h-4 w-4 text-emerald-600" />
            Log Movement / Partial Cut
          </h2>

          {error && (
            <div className="rounded-lg border border-rose-300 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/60 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="rounded-lg border border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/60 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
              {successMsg}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setItemType('fabric');
                setBatchOrRollId(snapshot.fabricRolls[0]?.id || '');
                setMoveType('Partial Roll Cut');
                setUnit(snapshot.fabricRolls[0]?.unit || 'meters');
              }}
              className={`min-h-[40px] rounded-md text-xs font-semibold cursor-pointer ${
                itemType === 'fabric'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Fabric Roll
            </button>
            <button
              type="button"
              onClick={() => {
                setItemType('yarn');
                setBatchOrRollId(snapshot.yarnBatches[0]?.id || '');
                setMoveType('Yarn Issue');
                setUnit('kg');
              }}
              className={`min-h-[40px] rounded-md text-xs font-semibold cursor-pointer ${
                itemType === 'yarn'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Yarn Batch
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {itemType === 'yarn' ? 'Select Yarn Batch' : 'Select Fabric Roll'}
            </label>
            <select
              value={batchOrRollId}
              onChange={(e) => {
                setBatchOrRollId(e.target.value);
                if (itemType === 'fabric') {
                  const found = snapshot.fabricRolls.find((r) => r.id === e.target.value);
                  if (found) setUnit(found.unit);
                }
              }}
              className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
            >
              {itemType === 'yarn'
                ? snapshot.yarnBatches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.batchBarcode} ({b.netWeightKg} kg · {b.lotNo})
                    </option>
                  ))
                : snapshot.fabricRolls.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.rollBarcode} ({r.remainingQty} {r.unit} · {r.colorName} · {r.dyeLot})
                    </option>
                  ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Movement Type
              </label>
              <select
                value={moveType}
                onChange={(e) => setMoveType(e.target.value as MovementType)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {itemType === 'yarn'
                  ? ['Yarn Issue', 'Yarn Return', 'Audit Adjustment'].map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))
                  : ['Partial Roll Cut', 'Dispatch', 'Fabric Stock In', 'Audit Adjustment'].map(
                      (t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      )
                    )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Reference / Work Order
              </label>
              <input
                required
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Quantity ({unit})
              </label>
              <div className="flex gap-1.5">
                <input
                  required
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  min={0.01}
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  className="flex-1 min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
                />
                <select
                  value={unit}
                  onChange={(e) =>
                    setUnit(e.target.value as 'meters' | 'yards' | 'kg' | 'lbs')
                  }
                  className="min-h-[44px] px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
                >
                  {itemType === 'yarn' ? (
                    <>
                      <option value="kg">kg</option>
                      <option value="lbs">lbs</option>
                    </>
                  ) : (
                    <>
                      <option value="meters">m</option>
                      <option value="yards">yds</option>
                      <option value="kg">kg</option>
                    </>
                  )}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                End-Bit Wastage ({unit})
              </label>
              <input
                type="number"
                step="0.01"
                inputMode="decimal"
                min={0}
                value={wastageQty}
                onChange={(e) => setWastageQty(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>
          </div>

          {(selectedBatch || selectedRoll) && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs font-mono">
              Current Available:{' '}
              <strong>
                {selectedBatch
                  ? `${selectedBatch.netWeightKg} kg`
                  : `${selectedRoll?.remainingQty} ${selectedRoll?.unit}`}
              </strong>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Operator Notes
            </label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Loom #, cutting marker ref, or buyer PO..."
              className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {submitting ? 'Committing Transaction...' : `Commit ${moveType}`}
          </button>
        </form>

        {/* Right: Multi-Roll Dispatch Shade-Match Checker OR Audit Ledger */}
        <div className="lg:col-span-7 space-y-5">
          {mode === 'dispatch' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                    Order Allocation & Dye-Lot Continuity Check
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Select rolls for a single cutting/dispatch lot to verify shade matching
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="no-print min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print Packing List
                </button>
              </div>

              {shadeCheck.hasMismatch ? (
                <div className="rounded-lg border border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/60 p-3 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block">Shade / Dye Lot Variation Warning</strong>
                    <span>{shadeCheck.reason}</span>
                  </div>
                </div>
              ) : selectedRolls.length > 0 ? (
                <div className="rounded-lg border border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/50 p-3 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                  Dye Lot Continuity Verified — All {selectedRolls.length} selected rolls match Dye Lot{' '}
                  <span className="font-mono font-bold">{shadeCheck.uniqueLots[0]}</span>.
                </div>
              ) : null}

              <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                {snapshot.fabricRolls
                  .filter((r) => r.remainingQty > 0 && r.status !== 'Rejected')
                  .map((r) => {
                    const checked = selectedDispatchRollIds.includes(r.id);
                    const fab = snapshot.fabrics.find((f) => f.id === r.fabricId);
                    return (
                      <label
                        key={r.id}
                        className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleRollInCart(r.id)}
                            className="h-4 w-4 accent-emerald-600"
                          />
                          <span
                            className="h-4 w-4 rounded-sm border border-slate-400 shrink-0"
                            style={{ backgroundColor: r.shadeHex }}
                          />
                          <div className="min-w-0">
                            <span className="font-mono font-bold text-slate-900 dark:text-white">
                              {r.rollBarcode}
                            </span>{' '}
                            <span className="text-slate-600 dark:text-slate-300">
                              · {fab?.name} ({r.colorName})
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                          <span className="text-slate-500">{r.dyeLot}</span>
                          <span className="font-bold text-slate-900 dark:text-white">
                            {r.remainingQty} {r.unit}
                          </span>
                        </div>
                      </label>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Immutable Audit Ledger */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white mb-3">
              Immutable Stock & Batch Audit Ledger
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-3 font-semibold">Timestamp</th>
                    <th className="py-2 pr-3 font-semibold">Barcode</th>
                    <th className="py-2 pr-3 font-semibold">Type</th>
                    <th className="py-2 pr-3 font-semibold text-right">Change</th>
                    <th className="py-2 pr-3 font-semibold text-right">Waste</th>
                    <th className="py-2 pr-3 font-semibold text-right">Balance</th>
                    <th className="py-2 font-semibold">Ref</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {snapshot.stockMovements.slice(0, 12).map((m) => (
                    <tr key={m.id}>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {new Date(m.createdAt).toLocaleString([], {
                          month: 'short',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-2.5 pr-3 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {m.barcode}
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <StatusBadge status={m.type} />
                      </td>
                      <td
                        className={`py-2.5 pr-3 font-mono tabular-nums text-right font-semibold whitespace-nowrap ${
                          m.qtyChange < 0 ? 'text-rose-600' : 'text-emerald-600'
                        }`}
                      >
                        {m.qtyChange > 0 ? `+${m.qtyChange}` : m.qtyChange} {m.unit}
                      </td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-right text-slate-500 whitespace-nowrap">
                        {m.wastageQty > 0 ? `${m.wastageQty} ${m.unit}` : '—'}
                      </td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-right font-semibold whitespace-nowrap">
                        {m.newQty} {m.unit}
                      </td>
                      <td className="py-2.5 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {m.referenceNo}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
