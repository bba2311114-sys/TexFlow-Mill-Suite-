import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { FileSpreadsheet, Plus, Printer, Search, Upload } from 'lucide-react';
import type {
  TextileDatabaseSnapshot,
  UserRole,
  YarnBatch,
  YarnType,
} from '../types/textile';
import { kgToLbs, lbsToKg } from '../utils/textileMath';
import { StatusBadge } from './StatusBadge';
import type { PrintableLabelData } from './ThermalLabelModal';

interface YarnInventoryViewProps {
  snapshot: TextileDatabaseSnapshot;
  role: UserRole;
  highlightBatchId?: string | null;
  onCreateYarnBatch: (payload: Record<string, unknown>) => Promise<void>;
  onBulkImport: (rows: Array<Record<string, unknown>>) => Promise<void>;
  onIssueOrReturn: (batch: YarnBatch, mode: 'Yarn Issue' | 'Yarn Return') => void;
  onPrintLabel: (label: PrintableLabelData) => void;
}

export function YarnInventoryView({
  snapshot,
  role,
  highlightBatchId,
  onCreateYarnBatch,
  onBulkImport,
  onIssueOrReturn,
  onPrintLabel,
}: YarnInventoryViewProps) {
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);

  // Form state
  const [yarnCode, setYarnCode] = useState('YRN-30C-NEW');
  const [yarnType, setYarnType] = useState<YarnType>('Combed');
  const [count, setCount] = useState('30s Ne');
  const [ply, setPly] = useState('1');
  const [composition, setComposition] = useState('100% Cotton');
  const [millBrand, setMillBrand] = useState('Sapphire Fibers');
  const [batchBarcode, setBatchBarcode] = useState(`YRN-B${Math.floor(300 + Math.random() * 600)}`);
  const [lotNo, setLotNo] = useState('LOT-SF-330');
  const [numBags, setNumBags] = useState('12');
  const [conesPerBag, setConesPerBag] = useState('24');
  const [unit, setUnit] = useState<'kg' | 'lbs'>('kg');
  const [netWeight, setNetWeight] = useState('544.32');
  const [costPerUnit, setCostPerUnit] = useState('3.70');
  const [reorderLevel, setReorderLevel] = useState('450');
  const [rackLocation, setRackLocation] = useState('Y-A3-02');
  const [supplierId, setSupplierId] = useState(snapshot.suppliers[0]?.id || 'sup-1');

  const canManageCost = role === 'Admin';
  const canAdd = role === 'Admin' || role === 'Warehouse Staff';

  const parsedWeight = Number(netWeight || 0);
  const convertedAlt =
    unit === 'kg' ? `${kgToLbs(parsedWeight)} lbs` : `${lbsToKg(parsedWeight)} kg`;
  const totalCones = Math.round(Number(numBags || 0) * Number(conesPerBag || 0));

  const filteredBatches = snapshot.yarnBatches.filter((b) => {
    const item = snapshot.yarnItems.find((i) => i.id === b.yarnItemId);
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      b.batchBarcode.toLowerCase().includes(q) ||
      b.lotNo.toLowerCase().includes(q) ||
      b.rackLocation.toLowerCase().includes(q) ||
      (item?.yarnCode.toLowerCase().includes(q) ?? false) ||
      (item?.count.toLowerCase().includes(q) ?? false) ||
      (item?.composition.toLowerCase().includes(q) ?? false) ||
      (item?.millBrand.toLowerCase().includes(q) ?? false)
    );
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onCreateYarnBatch({
        yarnCode,
        yarnType,
        count,
        ply: Number(ply),
        composition,
        millBrand,
        batchBarcode,
        lotNo,
        numBags: Number(numBags),
        conesPerBag: Number(conesPerBag),
        unit,
        netWeight: Number(netWeight),
        costPerUnit: Number(costPerUnit),
        reorderLevel: Number(reorderLevel),
        rackLocation,
        supplierId,
      });
      setBatchBarcode(`YRN-B${Math.floor(300 + Math.random() * 600)}`);
      setShowAdd(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save yarn batch');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFileUpload = async (file: File) => {
    setError(null);
    setImportStatus(null);
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf);
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
      await onBulkImport(
        rows.map((r) => ({
          kind: 'yarn',
          ...r,
        }))
      );
      setImportStatus(`Imported ${rows.length} packing list rows from ${file.name}.`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not parse CSV/Excel file. Ensure columns like yarnCode, batchBarcode, lotNo, count, composition, netWeight are present.'
      );
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Bags ↔ Cones ↔ Kg / Lbs Auto-Conversion · Lot & Rack Tracking
          </p>
          <h1 className="mt-1 font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
            Yarn Inventory
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canAdd && (
            <label className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              <span>Import CSV / Excel</span>
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileUpload(file);
                }}
              />
            </label>
          )}
          {canAdd && (
            <button
              type="button"
              onClick={() => setShowAdd((v) => !v)}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {showAdd ? 'Close Form' : 'Receive Yarn Batch'}
            </button>
          )}
        </div>
      </div>

      {importStatus && (
        <div className="rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
          {importStatus}
        </div>
      )}

      {/* Drag & Drop Mill Packing List Dropzone (Windows Desktop Friendly) */}
      {canAdd && showAdd && (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) handleFileUpload(f);
          }}
          className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/60 dark:bg-slate-900/50 p-4 flex items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-300"
        >
          <div className="flex items-center gap-2.5">
            <Upload className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>
              Drag & drop a mill packing list (<strong>.xlsx</strong> or <strong>.csv</strong>) here for bulk import, or enter single yarn batch below.
            </span>
          </div>
        </div>
      )}

      {/* Validated Platform-Adaptive Yarn Entry Form */}
      {showAdd && canAdd && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              Yarn Inventory & Batch Entry
            </h2>
            <span className="font-mono text-xs text-slate-500">
              {totalCones} cones · {netWeight || 0} {unit} ({convertedAlt})
            </span>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-300 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/60 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Yarn Code
              </label>
              <input
                required
                value={yarnCode}
                onChange={(e) => setYarnCode(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Yarn Type
              </label>
              <select
                value={yarnType}
                onChange={(e) => setYarnType(e.target.value as YarnType)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {['Carded', 'Combed', 'Open-End', 'Compact', 'Lycra', 'Polyester'].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Yarn Count (Ne / Denier)
              </label>
              <input
                required
                value={count}
                onChange={(e) => setCount(e.target.value)}
                placeholder="30s Ne"
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Ply
              </label>
              <input
                required
                type="number"
                inputMode="numeric"
                min={1}
                max={12}
                value={ply}
                onChange={(e) => setPly(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Fiber Composition
              </label>
              <input
                required
                value={composition}
                onChange={(e) => setComposition(e.target.value)}
                placeholder="100% Cotton or PC 65/35"
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Mill / Brand
              </label>
              <input
                required
                value={millBrand}
                onChange={(e) => setMillBrand(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Batch Barcode ID
              </label>
              <input
                required
                value={batchBarcode}
                onChange={(e) => setBatchBarcode(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Lot Number
              </label>
              <input
                required
                value={lotNo}
                onChange={(e) => setLotNo(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Bags / Cartons
              </label>
              <input
                required
                type="number"
                inputMode="numeric"
                min={1}
                value={numBags}
                onChange={(e) => setNumBags(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Cones per Bag
              </label>
              <input
                required
                type="number"
                inputMode="numeric"
                min={1}
                value={conesPerBag}
                onChange={(e) => setConesPerBag(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Net Weight ({unit})
              </label>
              <div className="flex gap-1.5">
                <input
                  required
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  min={0.1}
                  value={netWeight}
                  onChange={(e) => setNetWeight(e.target.value)}
                  className="flex-1 min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
                />
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as 'kg' | 'lbs')}
                  className="min-h-[44px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
                >
                  <option value="kg">kg</option>
                  <option value="lbs">lbs</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Rack Location
              </label>
              <input
                required
                value={rackLocation}
                onChange={(e) => setRackLocation(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>

            {canManageCost && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Cost per {unit} ($)
                </label>
                <input
                  required
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  min={0}
                  value={costPerUnit}
                  onChange={(e) => setCostPerUnit(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Reorder Threshold ({unit})
              </label>
              <input
                required
                type="number"
                step="1"
                inputMode="numeric"
                min={0}
                value={reorderLevel}
                onChange={(e) => setReorderLevel(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Spinning Mill / Supplier
              </label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {snapshot.suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="min-h-[44px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Saving Batch...' : 'Save Yarn Batch'}
            </button>
          </div>
        </form>
      )}

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by batch barcode, lot number, yarn count, composition, mill, or rack..."
          className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
      </div>

      {/* Desktop Multi-Column Data Grid */}
      <div className="hidden md:block rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-semibold">Batch Barcode</th>
                <th className="py-3 px-3 font-semibold">Yarn Spec & Mill</th>
                <th className="py-3 px-3 font-semibold">Lot No</th>
                <th className="py-3 px-3 font-semibold text-right">Bags / Cones</th>
                <th className="py-3 px-3 font-semibold text-right">Weight (kg / lbs)</th>
                {canManageCost && <th className="py-3 px-3 font-semibold text-right">Cost/kg</th>}
                <th className="py-3 px-3 font-semibold">Rack</th>
                <th className="py-3 px-3 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredBatches.map((b) => {
                const item = snapshot.yarnItems.find((i) => i.id === b.yarnItemId);
                const highlighted = highlightBatchId === b.id;
                return (
                  <tr
                    key={b.id}
                    className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                      highlighted ? 'bg-emerald-50 dark:bg-emerald-950/40' : ''
                    }`}
                  >
                    <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      {b.batchBarcode}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {item?.count} {item?.yarnType} ({item?.ply}-Ply)
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">
                        {item?.composition} · {item?.millBrand}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {b.lotNo}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {b.numBags} bags · {b.remainingCones} cones
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-right whitespace-nowrap">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {b.netWeightKg.toFixed(2)} kg
                      </div>
                      <div className="text-slate-500">{kgToLbs(b.netWeightKg)} lbs</div>
                    </td>
                    {canManageCost && (
                      <td className="py-3 px-3 font-mono tabular-nums text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        ${item?.costPerKg.toFixed(2)}
                      </td>
                    )}
                    <td className="py-3 px-3 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {b.rackLocation}
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onIssueOrReturn(b, 'Yarn Issue')}
                          className="px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:border-emerald-500 cursor-pointer"
                        >
                          Issue
                        </button>
                        <button
                          type="button"
                          onClick={() => onIssueOrReturn(b, 'Yarn Return')}
                          className="px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:border-blue-500 cursor-pointer"
                        >
                          Return
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onPrintLabel({
                              kind: 'yarn',
                              code: b.batchBarcode,
                              title: `${item?.count || ''} ${item?.yarnType || ''} Yarn`,
                              subtitle: `${item?.composition || ''} · ${item?.millBrand || ''}`,
                              lotOrDyeLot: b.lotNo,
                              qtyText: `${b.netWeightKg} kg (${b.remainingCones} cones)`,
                              rackLocation: b.rackLocation,
                            })
                          }
                          aria-label={`Print label for ${b.batchBarcode}`}
                          className="p-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-500 cursor-pointer"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Swipe-Friendly Cards */}
      <div className="md:hidden space-y-3">
        {filteredBatches.map((b) => {
          const item = snapshot.yarnItems.find((i) => i.id === b.yarnItemId);
          return (
            <div
              key={b.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono font-bold text-sm text-slate-900 dark:text-white">
                    {b.batchBarcode} · {b.lotNo}
                  </div>
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {item?.count} {item?.yarnType} ({item?.composition})
                  </div>
                </div>
                <StatusBadge status={b.status} />
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-2.5">
                <div>
                  <span className="block text-[10px] uppercase">Weight</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {b.netWeightKg} kg
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase">Cones</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {b.remainingCones}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase">Rack</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {b.rackLocation}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onIssueOrReturn(b, 'Yarn Issue')}
                  className="min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Issue
                </button>
                <button
                  type="button"
                  onClick={() => onIssueOrReturn(b, 'Yarn Return')}
                  className="min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Return
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onPrintLabel({
                      kind: 'yarn',
                      code: b.batchBarcode,
                      title: `${item?.count || ''} ${item?.yarnType || ''} Yarn`,
                      subtitle: `${item?.composition || ''} · ${item?.millBrand || ''}`,
                      lotOrDyeLot: b.lotNo,
                      qtyText: `${b.netWeightKg} kg (${b.remainingCones} cones)`,
                      rackLocation: b.rackLocation,
                    })
                  }
                  className="min-h-[44px] rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                >
                  QR Label
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
