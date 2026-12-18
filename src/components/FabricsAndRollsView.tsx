import React, { useState } from 'react';
import { Camera, Plus, Printer, Scissors, Search } from 'lucide-react';
import type {
  FabricCategory,
  FabricRoll,
  TextileDatabaseSnapshot,
  UserRole,
} from '../types/textile';
import { convertFabricQty } from '../utils/textileMath';
import { StatusBadge } from './StatusBadge';
import type { PrintableLabelData } from './ThermalLabelModal';

interface FabricsAndRollsViewProps {
  snapshot: TextileDatabaseSnapshot;
  role: UserRole;
  mode: 'fabrics' | 'dyelots';
  highlightRollId?: string | null;
  onCreateRoll: (payload: Record<string, unknown>) => Promise<void>;
  onCutOrDispatchRoll: (roll: FabricRoll, action: 'Partial Roll Cut' | 'Dispatch') => void;
  onPrintLabel: (label: PrintableLabelData) => void;
}

export function FabricsAndRollsView({
  snapshot,
  role,
  mode,
  highlightRollId,
  onCreateRoll,
  onCutOrDispatchRoll,
  onPrintLabel,
}: FabricsAndRollsViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [showAdd, setShowAdd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Entry form state
  const [qualityCode, setQualityCode] = useState('FAB-POP-4040');
  const [fabricName, setFabricName] = useState('Combed Cotton Poplin 40x40');
  const [category, setCategory] = useState<FabricCategory>('Finished');
  const [composition, setComposition] = useState('100% Combed Cotton');
  const [gsm, setGsm] = useState('125');
  const [widthValue, setWidthValue] = useState('58');
  const [widthUnit, setWidthUnit] = useState<'in' | 'cm'>('in');
  const [rollBarcode, setRollBarcode] = useState(`ROL-${Math.floor(5100 + Math.random() * 800)}`);
  const [colorName, setColorName] = useState('Emerald Forest');
  const [shadeHex, setShadeHex] = useState('#1B5E3F');
  const [dyeLot, setDyeLot] = useState('DL-415-E');
  const [quantity, setQuantity] = useState('120');
  const [unit, setUnit] = useState<'meters' | 'yards' | 'kg'>('meters');
  const [costPerUnit, setCostPerUnit] = useState('2.50');
  const [sellingPrice, setSellingPrice] = useState('3.65');
  const [rackLocation, setRackLocation] = useState('F-R1-C');
  const [supplierId, setSupplierId] = useState(snapshot.suppliers[1]?.id || 'sup-2');
  const [imageUrl, setImageUrl] = useState('');

  const canViewCost = role === 'Admin';
  const widthInches =
    widthUnit === 'cm'
      ? Number((Number(widthValue || 0) / 2.54).toFixed(1))
      : Number(widthValue || 0);
  const qtyNum = Number(quantity || 0);
  const gsmNum = Number(gsm || 120);

  const eqMeters = convertFabricQty(qtyNum, unit, 'meters', gsmNum, widthInches);
  const eqYards = convertFabricQty(qtyNum, unit, 'yards', gsmNum, widthInches);
  const eqKg = convertFabricQty(qtyNum, unit, 'kg', gsmNum, widthInches);

  const handlePhotoUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onCreateRoll({
        qualityCode,
        name: fabricName,
        category,
        composition,
        gsm: Number(gsm),
        widthInches,
        rollBarcode,
        colorName,
        shadeHex,
        dyeLot,
        quantity: Number(quantity),
        unit,
        costPerUnit: Number(costPerUnit),
        sellingPrice: Number(sellingPrice),
        rackLocation,
        supplierId,
        imageUrl,
      });
      setRollBarcode(`ROL-${Math.floor(5100 + Math.random() * 800)}`);
      setImageUrl('');
      setShowAdd(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to register fabric roll.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredRolls = snapshot.fabricRolls.filter((r) => {
    const fab = snapshot.fabrics.find((f) => f.id === r.fabricId);
    if (categoryFilter !== 'All' && fab?.category !== categoryFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      r.rollBarcode.toLowerCase().includes(q) ||
      r.dyeLot.toLowerCase().includes(q) ||
      r.colorName.toLowerCase().includes(q) ||
      r.rackLocation.toLowerCase().includes(q) ||
      (fab?.name.toLowerCase().includes(q) ?? false) ||
      (fab?.qualityCode.toLowerCase().includes(q) ?? false)
    );
  });

  // Grouped by Dye Lot & Shade for 'dyelots' view
  const dyeLotGroups = Array.from(
    filteredRolls.reduce((map, roll) => {
      const key = `${roll.dyeLot}__${roll.shadeHex}`;
      const existing = map.get(key) || {
        dyeLot: roll.dyeLot,
        colorName: roll.colorName,
        shadeHex: roll.shadeHex,
        fabricId: roll.fabricId,
        rolls: [] as FabricRoll[],
      };
      existing.rolls.push(roll);
      map.set(key, existing);
      return map;
    }, new Map<string, { dyeLot: string; colorName: string; shadeHex: string; fabricId: string; rolls: FabricRoll[] }>())
  ).map(([, v]) => v);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Meters ↔ Yards ↔ Kg (GSM × Width) · Swatches & Dye-Lot Traceability
          </p>
          <h1 className="mt-1 font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
            {mode === 'dyelots' ? 'Dye Lots & Shade Matrix' : 'Greige & Finished Fabric Rolls'}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          {showAdd ? 'Close Form' : 'Add Fabric Roll'}
        </button>
      </div>

      {/* Fabric Master & Roll Entry Form */}
      {showAdd && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              Fabric Master & Roll Entry
            </h2>
            <span className="font-mono text-xs text-slate-500">
              Auto-Convert: {eqMeters} m · {eqYards} yds · {eqKg} kg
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
                Quality Code
              </label>
              <input
                required
                value={qualityCode}
                onChange={(e) => setQualityCode(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Fabric Name
              </label>
              <input
                required
                value={fabricName}
                onChange={(e) => setFabricName(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FabricCategory)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {['Greige', 'Dyed', 'Printed', 'Yarn-Dyed', 'Finished'].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Composition
              </label>
              <input
                required
                value={composition}
                onChange={(e) => setComposition(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                GSM
              </label>
              <input
                required
                type="number"
                inputMode="numeric"
                min={20}
                max={1200}
                value={gsm}
                onChange={(e) => setGsm(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Width ({widthUnit})
              </label>
              <div className="flex gap-1.5">
                <input
                  required
                  type="number"
                  step="0.1"
                  inputMode="decimal"
                  value={widthValue}
                  onChange={(e) => setWidthValue(e.target.value)}
                  className="flex-1 min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
                />
                <select
                  value={widthUnit}
                  onChange={(e) => setWidthUnit(e.target.value as 'in' | 'cm')}
                  className="min-h-[44px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
                >
                  <option value="in">in</option>
                  <option value="cm">cm</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Roll / Bale ID
              </label>
              <input
                required
                value={rollBarcode}
                onChange={(e) => setRollBarcode(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Dye Lot / Batch No
              </label>
              <input
                required
                value={dyeLot}
                onChange={(e) => setDyeLot(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Color Name & Shade Hex
              </label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={shadeHex}
                  onChange={(e) => setShadeHex(e.target.value)}
                  className="h-[44px] w-12 rounded-lg border border-slate-300 dark:border-slate-700 p-1 cursor-pointer bg-white dark:bg-slate-950"
                />
                <input
                  required
                  value={colorName}
                  onChange={(e) => setColorName(e.target.value)}
                  className="flex-1 min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Quantity ({unit})
              </label>
              <div className="flex gap-1.5">
                <input
                  required
                  type="number"
                  step="0.1"
                  inputMode="decimal"
                  min={0.1}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="flex-1 min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
                />
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as 'meters' | 'yards' | 'kg')}
                  className="min-h-[44px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
                >
                  <option value="meters">m</option>
                  <option value="yards">yds</option>
                  <option value="kg">kg</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Rack / Bin Location
              </label>
              <input
                required
                value={rackLocation}
                onChange={(e) => setRackLocation(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>

            {canViewCost && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Cost / Selling ($/{unit})
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="number"
                    step="0.01"
                    inputMode="decimal"
                    value={costPerUnit}
                    onChange={(e) => setCostPerUnit(e.target.value)}
                    placeholder="Cost"
                    className="min-h-[44px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
                  />
                  <input
                    type="number"
                    step="0.01"
                    inputMode="decimal"
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)}
                    placeholder="Sell"
                    className="min-h-[44px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Supplier / Dye House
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

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Swatch Photo (Camera / Upload)
              </label>
              <label className="min-h-[44px] flex items-center justify-center gap-2 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold cursor-pointer">
                <Camera className="h-4 w-4 text-emerald-600" />
                <span>{imageUrl ? 'Swatch Captured' : 'Capture / Upload'}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handlePhotoUpload(f);
                  }}
                />
              </label>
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
              {submitting ? 'Saving Roll...' : 'Save Fabric Roll'}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search roll barcode, quality, color, dye lot, or rack..."
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
        <div className="flex items-center gap-1 p-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
          {['All', 'Greige', 'Dyed', 'Finished'].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                categoryFilter === cat
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Mode 1: Dye Lots / Shades Matrix */}
      {mode === 'dyelots' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {dyeLotGroups.map((grp) => {
            const fab = snapshot.fabrics.find((f) => f.id === grp.fabricId);
            const totalQty = grp.rolls.reduce((s, r) => s + r.remainingQty, 0);
            const unitLabel = grp.rolls[0]?.unit || 'meters';
            return (
              <div
                key={`${grp.dyeLot}-${grp.shadeHex}`}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="h-10 w-10 rounded-lg border border-slate-300 dark:border-slate-700 shrink-0"
                      style={{ backgroundColor: grp.shadeHex }}
                    />
                    <div className="min-w-0">
                      <div className="font-mono font-bold text-sm text-slate-900 dark:text-white truncate">
                        {grp.dyeLot}
                      </div>
                      <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
                        {grp.colorName} ({grp.shadeHex})
                      </div>
                    </div>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                    {totalQty.toFixed(1)} {unitLabel}
                  </span>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {fab?.name} · {fab?.gsm} GSM · {fab?.widthInches}&quot;
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800 pt-2">
                  {grp.rolls.map((r) => (
                    <div key={r.id} className="py-1.5 flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {r.rollBarcode} · {r.rackLocation}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono tabular-nums">
                          {r.remainingQty} {r.unit}
                        </span>
                        <StatusBadge status={r.status} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <>
          {/* Mode 2: Desktop Roll Table */}
          <div className="hidden md:block rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4 font-semibold">Roll Barcode</th>
                    <th className="py-3 px-3 font-semibold">Fabric Quality</th>
                    <th className="py-3 px-3 font-semibold">Shade & Dye Lot</th>
                    <th className="py-3 px-3 font-semibold text-right">GSM / Width</th>
                    <th className="py-3 px-3 font-semibold text-right">Remaining</th>
                    {canViewCost && (
                      <th className="py-3 px-3 font-semibold text-right">Landed Cost</th>
                    )}
                    <th className="py-3 px-3 font-semibold">Rack</th>
                    <th className="py-3 px-3 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredRolls.map((r) => {
                    const fab = snapshot.fabrics.find((f) => f.id === r.fabricId);
                    const highlighted = highlightRollId === r.id;
                    const altKg =
                      r.unit !== 'kg'
                        ? convertFabricQty(
                            r.remainingQty,
                            r.unit,
                            'kg',
                            fab?.gsm || 130,
                            fab?.widthInches || 58
                          )
                        : r.remainingQty;
                    return (
                      <tr
                        key={r.id}
                        className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                          highlighted ? 'bg-emerald-50 dark:bg-emerald-950/40' : ''
                        }`}
                      >
                        <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {r.rollBarcode}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {fab?.name}
                          </div>
                          <div className="text-slate-500 dark:text-slate-400">
                            {fab?.qualityCode} · {fab?.category}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-3.5 w-3.5 rounded-sm border border-slate-400 shrink-0"
                              style={{ backgroundColor: r.shadeHex }}
                            />
                            <span className="font-medium text-slate-900 dark:text-white">
                              {r.colorName}
                            </span>
                          </div>
                          <div className="font-mono text-slate-500 dark:text-slate-400">
                            {r.dyeLot}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-right text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {fab?.gsm} GSM · {fab?.widthInches}&quot;
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-right whitespace-nowrap">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {r.remainingQty} {r.unit}
                          </div>
                          <div className="text-slate-500">
                            {r.unit !== 'kg' ? `${altKg} kg` : ''}
                          </div>
                        </td>
                        {canViewCost && (
                          <td className="py-3 px-3 font-mono tabular-nums text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            ${(r.landedCostPerUnit || fab?.costPerUnit || 0).toFixed(2)}/{r.unit}
                          </td>
                        )}
                        <td className="py-3 px-3 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {r.rackLocation}
                        </td>
                        <td className="py-3 px-3">
                          <StatusBadge status={r.status} />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onCutOrDispatchRoll(r, 'Partial Roll Cut')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:border-amber-500 cursor-pointer"
                            >
                              <Scissors className="h-3 w-3" />
                              Cut
                            </button>
                            <button
                              type="button"
                              onClick={() => onCutOrDispatchRoll(r, 'Dispatch')}
                              className="px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:border-blue-500 cursor-pointer"
                            >
                              Dispatch
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onPrintLabel({
                                  kind: 'fabric',
                                  code: r.rollBarcode,
                                  title: fab?.name || 'Fabric Roll',
                                  subtitle: `${fab?.qualityCode || ''} · ${fab?.gsm || ''} GSM · ${fab?.widthInches || ''}"`,
                                  lotOrDyeLot: r.dyeLot,
                                  colorName: r.colorName,
                                  shadeHex: r.shadeHex,
                                  qtyText: `${r.remainingQty} ${r.unit} (${altKg} kg)`,
                                  rackLocation: r.rackLocation,
                                })
                              }
                              aria-label={`Print label for ${r.rollBarcode}`}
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

          {/* Mobile Roll Cards */}
          <div className="md:hidden space-y-3">
            {filteredRolls.map((r) => {
              const fab = snapshot.fabrics.find((f) => f.id === r.fabricId);
              return (
                <div
                  key={r.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-8 w-8 rounded-md border border-slate-300 shrink-0"
                        style={{ backgroundColor: r.shadeHex }}
                      />
                      <div className="min-w-0">
                        <div className="font-mono font-bold text-sm text-slate-900 dark:text-white">
                          {r.rollBarcode} · {r.dyeLot}
                        </div>
                        <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">
                          {fab?.name} — {r.colorName}
                        </div>
                      </div>
                    </div>
                    <StatusBadge status={r.status} />
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums border-t border-slate-100 dark:border-slate-800 pt-2">
                    <div>
                      <span className="text-[10px] text-slate-500 block">Balance</span>
                      <span className="font-semibold">
                        {r.remainingQty} {r.unit}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">Spec</span>
                      <span className="font-semibold">
                        {fab?.gsm}G / {fab?.widthInches}&quot;
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">Rack</span>
                      <span className="font-semibold">{r.rackLocation}</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => onCutOrDispatchRoll(r, 'Partial Roll Cut')}
                      className="min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      Cut
                    </button>
                    <button
                      type="button"
                      onClick={() => onCutOrDispatchRoll(r, 'Dispatch')}
                      className="min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      Dispatch
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onPrintLabel({
                          kind: 'fabric',
                          code: r.rollBarcode,
                          title: fab?.name || 'Fabric Roll',
                          subtitle: `${fab?.qualityCode || ''} · ${fab?.gsm || ''} GSM`,
                          lotOrDyeLot: r.dyeLot,
                          colorName: r.colorName,
                          shadeHex: r.shadeHex,
                          qtyText: `${r.remainingQty} ${r.unit}`,
                          rackLocation: r.rackLocation,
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
        </>
      )}
    </div>
  );
}
