import React, { useState } from 'react';
import { Camera, Plus, Printer, X } from 'lucide-react';
import {
  DYE_STAGES,
  type DyeBatch,
  type DyeStage,
  type QcStatus,
  type TextileDatabaseSnapshot,
  type UserRole,
} from '../types/textile';
import { calculateLandedCost, calculateShrinkagePct } from '../utils/textileMath';
import { StatusBadge } from './StatusBadge';
import type { PrintableLabelData } from './ThermalLabelModal';

interface DyePipelineViewProps {
  snapshot: TextileDatabaseSnapshot;
  role: UserRole;
  highlightBatchId?: string | null;
  onCreateDyeBatch: (payload: Record<string, unknown>) => Promise<void>;
  onLogStage: (batchId: string, payload: Record<string, unknown>) => Promise<void>;
  onPrintLabel: (label: PrintableLabelData) => void;
}

export function DyePipelineView({
  snapshot,
  role,
  highlightBatchId,
  onCreateDyeBatch,
  onLogStage,
  onPrintLabel,
}: DyePipelineViewProps) {
  const [mobileStage, setMobileStage] = useState<DyeStage>('Greige');
  const [showNewBatch, setShowNewBatch] = useState(false);
  const [activeBatch, setActiveBatch] = useState<DyeBatch | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // New batch fields
  const [batchCode, setBatchCode] = useState(`DYB-${Math.floor(910 + Math.random() * 80)}`);
  const [fabricId, setFabricId] = useState(snapshot.fabrics[0]?.id || 'fab-1');
  const [dyeHouseId, setDyeHouseId] = useState(
    snapshot.suppliers.find((s) => s.type === 'Dye House')?.id || snapshot.suppliers[0]?.id || 'sup-2'
  );
  const [targetShade, setTargetShade] = useState('Royal Cobalt');
  const [shadeHex, setShadeHex] = useState('#1D4ED8');
  const [labDipRef, setLabDipRef] = useState('LD-2026-095');
  const [machineNo, setMachineNo] = useState('JET-HT-01');
  const [inputQty, setInputQty] = useState('1000');
  const [unit, setUnit] = useState<'meters' | 'kg'>('meters');

  // Stage update modal fields
  const [stageName, setStageName] = useState<DyeStage>('Dyeing');
  const [stageInputQty, setStageInputQty] = useState('1000');
  const [stageOutputQty, setStageOutputQty] = useState('965');
  const [processingCost, setProcessingCost] = useState('320');
  const [qcResult, setQcResult] = useState<QcStatus>('Pending');
  const [operatorName, setOperatorName] = useState('S. Iqbal');
  const [stageMachine, setStageMachine] = useState('JET-HT-01');
  const [notes, setNotes] = useState('');
  const [defectPhotoUrl, setDefectPhotoUrl] = useState('');

  const canEditStages = role === 'Admin' || role === 'Dye-House Supervisor';

  const openStageModal = (batch: DyeBatch) => {
    const curIdx = DYE_STAGES.indexOf(batch.currentStage);
    const suggestedNext = DYE_STAGES[Math.min(DYE_STAGES.length - 1, curIdx + 1)];
    setActiveBatch(batch);
    setStageName(suggestedNext);
    setStageInputQty(String(batch.outputQty));
    setStageOutputQty(String(Number((batch.outputQty * 0.98).toFixed(1))));
    setProcessingCost('240');
    setQcResult(suggestedNext === 'Ready for Dispatch' ? 'Pass' : 'Pending');
    setStageMachine(batch.machineNo);
    setNotes('');
    setDefectPhotoUrl('');
    setError(null);
  };

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onCreateDyeBatch({
        batchCode,
        fabricId,
        dyeHouseId,
        targetShade,
        shadeHex,
        labDipRef,
        machineNo,
        inputQty: Number(inputQty),
        unit,
      });
      setBatchCode(`DYB-${Math.floor(910 + Math.random() * 80)}`);
      setShowNewBatch(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create dye batch.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBatch) return;
    setError(null);
    setSubmitting(true);
    try {
      await onLogStage(activeBatch.id, {
        dyeBatchId: activeBatch.id,
        stageName,
        inputQty: Number(stageInputQty),
        outputQty: Number(stageOutputQty),
        processingCost: Number(processingCost),
        qcResult,
        operatorName,
        machineNo: stageMachine,
        notes,
        defectPhotoUrl,
      });
      setActiveBatch(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log stage update.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDefectPhoto = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setDefectPhotoUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const renderBatchCard = (b: DyeBatch) => {
    const fab = snapshot.fabrics.find((f) => f.id === b.fabricId);
    const dyeHouse = snapshot.suppliers.find((s) => s.id === b.dyeHouseId);
    const highlighted = highlightBatchId === b.id;

    return (
      <div
        key={b.id}
        className={`rounded-xl border bg-white dark:bg-slate-900 p-3.5 space-y-2.5 ${
          highlighted
            ? 'border-emerald-500 ring-2 ring-emerald-500/30'
            : 'border-slate-200 dark:border-slate-800'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="h-5 w-5 rounded-sm border border-slate-400 shrink-0"
              style={{ backgroundColor: b.shadeHex }}
            />
            <div className="min-w-0">
              <div className="font-mono font-bold text-xs text-slate-900 dark:text-white truncate">
                {b.batchCode}
              </div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                {b.targetShade} · {b.labDipRef}
              </div>
            </div>
          </div>
          <StatusBadge
            status={
              b.qcStatus === 'Pass'
                ? 'Passed QC'
                : b.qcStatus === 'Pending'
                ? 'In Process'
                : b.qcStatus
            }
          />
        </div>

        <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
          {fab?.name}
        </div>

        <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
          <div>
            In/Out: {b.inputQty} → {b.outputQty} {b.unit}
          </div>
          <div className="text-right">Loss: {b.shrinkagePct}%</div>
          <div className="truncate">{dyeHouse?.name.split(' ')[0]} · {b.machineNo}</div>
          {role === 'Admin' && (
            <div className="text-right font-semibold text-slate-800 dark:text-slate-200">
              ${b.landedCostPerUnit.toFixed(2)}/{b.unit}
            </div>
          )}
        </div>

        {b.defectNotes && (
          <p className="text-[11px] text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 rounded-md px-2 py-1">
            {b.defectNotes}
          </p>
        )}

        <div className="flex items-center gap-1.5 pt-1">
          {canEditStages && (
            <button
              type="button"
              onClick={() => openStageModal(b)}
              className="flex-1 min-h-[38px] md:min-h-[34px] rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-emerald-600 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Log Stage / QC
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              onPrintLabel({
                kind: 'dye_job',
                code: b.batchCode,
                title: `Dye Job: ${fab?.name || ''}`,
                subtitle: `${b.currentStage} · Machine ${b.machineNo}`,
                lotOrDyeLot: b.labDipRef,
                colorName: b.targetShade,
                shadeHex: b.shadeHex,
                qtyText: `${b.inputQty} -> ${b.outputQty} ${b.unit} (${b.shrinkagePct}% loss)`,
                rackLocation: dyeHouse?.name || 'Internal Dye House',
                extraMeta: `QC Status: ${b.qcStatus}`,
              })
            }
            aria-label={`Print job card for ${b.batchCode}`}
            className="min-h-[38px] md:min-h-[34px] min-w-[38px] flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-500 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  };

  const previewBatchFabric = activeBatch
    ? snapshot.fabrics.find((f) => f.id === activeBatch.fabricId)
    : undefined;
  const previewShrinkage = calculateShrinkagePct(
    Number(stageInputQty || 0),
    Number(stageOutputQty || 0)
  );
  const previewLandedCost =
    activeBatch && previewBatchFabric
      ? calculateLandedCost(
          previewBatchFabric.costPerUnit,
          activeBatch.inputQty,
          Number(stageOutputQty || 1),
          activeBatch.totalProcessingCost + Number(processingCost || 0)
        )
      : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Greige → Scouring → Dyeing → Washing → Stentering → QC → Dispatch
          </p>
          <h1 className="mt-1 font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
            Dyeing & Finishing Pipeline
          </h1>
        </div>

        {canEditStages && (
          <button
            type="button"
            onClick={() => setShowNewBatch((v) => !v)}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            {showNewBatch ? 'Close Form' : 'New Dye Batch'}
          </button>
        )}
      </div>

      {showNewBatch && canEditStages && (
        <form
          onSubmit={handleCreateBatch}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
            Initiate New Dyeing / Finishing Batch
          </h2>
          {error && (
            <div className="rounded-lg border border-rose-300 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/60 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Batch Code
              </label>
              <input
                required
                value={batchCode}
                onChange={(e) => setBatchCode(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Base Fabric
              </label>
              <select
                value={fabricId}
                onChange={(e) => setFabricId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {snapshot.fabrics.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.qualityCode} — {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Dye House
              </label>
              <select
                value={dyeHouseId}
                onChange={(e) => setDyeHouseId(e.target.value)}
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
                Target Shade & Swatch
              </label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={shadeHex}
                  onChange={(e) => setShadeHex(e.target.value)}
                  className="h-[44px] w-12 rounded-lg border border-slate-300 dark:border-slate-700 p-1 bg-white dark:bg-slate-950"
                />
                <input
                  required
                  value={targetShade}
                  onChange={(e) => setTargetShade(e.target.value)}
                  className="flex-1 min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Lab Dip Ref
              </label>
              <input
                required
                value={labDipRef}
                onChange={(e) => setLabDipRef(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Machine No
              </label>
              <input
                required
                value={machineNo}
                onChange={(e) => setMachineNo(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Input Quantity ({unit})
              </label>
              <div className="flex gap-1.5">
                <input
                  required
                  type="number"
                  step="0.1"
                  inputMode="decimal"
                  value={inputQty}
                  onChange={(e) => setInputQty(e.target.value)}
                  className="flex-1 min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
                />
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as 'meters' | 'kg')}
                  className="min-h-[44px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
                >
                  <option value="meters">m</option>
                  <option value="kg">kg</option>
                </select>
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewBatch(false)}
              className="min-h-[44px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
            >
              Create Batch
            </button>
          </div>
        </form>
      )}

      {/* Windows Desktop: 7-Column Horizontal Kanban Board */}
      <div className="hidden lg:grid lg:grid-cols-7 gap-3 items-start overflow-x-auto">
        {DYE_STAGES.map((stage) => {
          const cards = snapshot.dyeBatches.filter((b) => b.currentStage === stage);
          return (
            <div
              key={stage}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950/60 p-2.5 min-h-[340px]"
            >
              <div className="flex items-center justify-between gap-1 px-1 pb-2.5 border-b border-slate-200 dark:border-slate-800 mb-2.5">
                <h2 className="font-display font-bold text-xs text-slate-800 dark:text-slate-100 truncate">
                  {stage}
                </h2>
                <span className="font-mono tabular-nums text-xs font-bold text-slate-500">
                  {cards.length}
                </span>
              </div>
              <div className="space-y-2.5">
                {cards.length === 0 ? (
                  <p className="text-[11px] text-slate-400 text-center py-8">
                    No batches
                  </p>
                ) : (
                  cards.map(renderBatchCard)
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* iOS & Android / Tablet: Scrollable Stage Tabs */}
      <div className="lg:hidden space-y-4">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {DYE_STAGES.map((stage) => {
            const count = snapshot.dyeBatches.filter((b) => b.currentStage === stage).length;
            const active = mobileStage === stage;
            return (
              <button
                key={stage}
                type="button"
                onClick={() => setMobileStage(stage)}
                className={`min-h-[44px] px-3.5 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                }`}
              >
                {stage} ({count})
              </button>
            );
          })}
        </div>

        <div className="space-y-3">
          {snapshot.dyeBatches
            .filter((b) => b.currentStage === mobileStage)
            .map(renderBatchCard)}
        </div>
      </div>

      {/* Stage Update & QC Modal */}
      {activeBatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleStageSubmit}
            className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  Log Stage · {activeBatch.batchCode}
                </h3>
                <p className="text-xs text-slate-500">
                  {activeBatch.targetShade} · Currently in {activeBatch.currentStage}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveBatch(null)}
                aria-label="Close stage modal"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 max-h-[75vh] overflow-y-auto">
              {error && (
                <div className="rounded-lg border border-rose-300 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/60 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Process Stage
                  </label>
                  <select
                    value={stageName}
                    onChange={(e) => setStageName(e.target.value as DyeStage)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    {DYE_STAGES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    QC Result
                  </label>
                  <select
                    value={qcResult}
                    onChange={(e) => setQcResult(e.target.value as QcStatus)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    {['Pending', 'Pass', 'Re-dye', 'Reject'].map((q) => (
                      <option key={q} value={q}>
                        {q}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Input Qty ({activeBatch.unit})
                  </label>
                  <input
                    required
                    type="number"
                    step="0.1"
                    inputMode="decimal"
                    value={stageInputQty}
                    onChange={(e) => setStageInputQty(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Output Qty ({activeBatch.unit})
                  </label>
                  <input
                    required
                    type="number"
                    step="0.1"
                    inputMode="decimal"
                    value={stageOutputQty}
                    onChange={(e) => setStageOutputQty(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Stage Processing Fee ($)
                  </label>
                  <input
                    required
                    type="number"
                    step="1"
                    inputMode="decimal"
                    value={processingCost}
                    onChange={(e) => setProcessingCost(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Operator / Machine
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      value={operatorName}
                      onChange={(e) => setOperatorName(e.target.value)}
                      placeholder="Operator"
                      className="min-h-[44px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    />
                    <input
                      value={stageMachine}
                      onChange={(e) => setStageMachine(e.target.value)}
                      placeholder="Machine"
                      className="min-h-[44px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Auto-Calculated Shrinkage & Landed Cost Banner */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
                <div>
                  <span className="text-slate-500 block">Stage Shrinkage / Loss</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {previewShrinkage}% (Yield {(100 - previewShrinkage).toFixed(2)}%)
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-slate-500 block">True Landed Cost</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    ${previewLandedCost.toFixed(2)} / {activeBatch.unit}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Defect Notes / Lab Dip Remarks
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional D65 light-box shade notes or defect cause..."
                  className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
              </div>

              <label className="min-h-[44px] flex items-center justify-center gap-2 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold cursor-pointer">
                <Camera className="h-4 w-4 text-emerald-600" />
                <span>{defectPhotoUrl ? 'Defect / Lab Dip Photo Attached' : 'Capture Lab Dip / Defect Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleDefectPhoto(f);
                  }}
                />
              </label>
            </div>

            <div className="flex justify-end gap-2.5 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setActiveBatch(null)}
                className="min-h-[44px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] px-5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Updating...' : 'Commit Stage Update'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
