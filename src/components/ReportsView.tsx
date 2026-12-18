import { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { Download, FileSpreadsheet, Printer, Share2 } from 'lucide-react';
import type { TextileDatabaseSnapshot, UserRole } from '../types/textile';
import { kgToLbs } from '../utils/textileMath';

type ReportKey =
  | 'yarn_valuation'
  | 'dye_pipeline'
  | 'fabric_packing'
  | 'low_stock'
  | 'wastage_analysis'
  | 'audit_ledger';

interface ReportsViewProps {
  snapshot: TextileDatabaseSnapshot;
  role: UserRole;
}

const REPORT_TABS: Array<{ key: ReportKey; label: string }> = [
  { key: 'yarn_valuation', label: 'Yarn Lot Valuation' },
  { key: 'dye_pipeline', label: 'Dyeing WIP & Shrinkage' },
  { key: 'fabric_packing', label: 'Finished Fabric Packing List' },
  { key: 'low_stock', label: 'Low-Stock / Mill Reorder' },
  { key: 'wastage_analysis', label: 'Cutting, Remnant & Wastage' },
  { key: 'audit_ledger', label: 'Immutable Audit Ledger' },
];

export function ReportsView({ snapshot, role }: ReportsViewProps) {
  const [activeReport, setActiveReport] = useState<ReportKey>('yarn_valuation');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [shareNote, setShareNote] = useState<string | null>(null);

  const canSeeCost = role === 'Admin';

  const rows = useMemo((): Array<Record<string, string | number>> => {
    switch (activeReport) {
      case 'yarn_valuation':
        return snapshot.yarnBatches.map((b) => {
          const item = snapshot.yarnItems.find((i) => i.id === b.yarnItemId);
          const base: Record<string, string | number> = {
            Barcode: b.batchBarcode,
            YarnCode: item?.yarnCode || '',
            Count: item?.count || '',
            Type: item?.yarnType || '',
            Composition: item?.composition || '',
            LotNo: b.lotNo,
            Bags: b.numBags,
            Cones: b.remainingCones,
            WeightKg: b.netWeightKg,
            WeightLbs: kgToLbs(b.netWeightKg),
            Rack: b.rackLocation,
            Status: b.status,
          };
          if (canSeeCost) {
            base.CostPerKg = item?.costPerKg || 0;
            base.ValuationUSD = Number((b.netWeightKg * (item?.costPerKg || 0)).toFixed(2));
          }
          return base;
        });

      case 'dye_pipeline':
        return snapshot.dyeBatches.map((d) => {
          const fab = snapshot.fabrics.find((f) => f.id === d.fabricId);
          const dh = snapshot.suppliers.find((s) => s.id === d.dyeHouseId);
          return {
            BatchCode: d.batchCode,
            Fabric: fab?.name || '',
            DyeHouse: dh?.name || '',
            TargetShade: d.targetShade,
            LabDipRef: d.labDipRef,
            Stage: d.currentStage,
            InputQty: d.inputQty,
            OutputQty: d.outputQty,
            Unit: d.unit,
            ShrinkagePct: d.shrinkagePct,
            QCStatus: d.qcStatus,
          };
        });

      case 'fabric_packing':
        return snapshot.fabricRolls.map((r) => {
          const fab = snapshot.fabrics.find((f) => f.id === r.fabricId);
          return {
            RollBarcode: r.rollBarcode,
            QualityCode: fab?.qualityCode || '',
            FabricName: fab?.name || '',
            GSM: fab?.gsm || 0,
            WidthInches: fab?.widthInches || 0,
            Shade: r.colorName,
            ShadeHex: r.shadeHex,
            DyeLot: r.dyeLot,
            RemainingQty: r.remainingQty,
            Unit: r.unit,
            Rack: r.rackLocation,
            Status: r.status,
          };
        });

      case 'low_stock': {
        const lowYarns = snapshot.yarnBatches
          .filter((b) => {
            const item = snapshot.yarnItems.find((i) => i.id === b.yarnItemId);
            return b.status === 'Low Stock' || (item && b.netWeightKg < item.reorderLevelKg);
          })
          .map((b) => {
            const item = snapshot.yarnItems.find((i) => i.id === b.yarnItemId);
            return {
              Category: 'Yarn',
              Code: b.batchBarcode,
              Item: `${item?.count || ''} ${item?.yarnType || ''}`,
              CurrentBalance: `${b.netWeightKg} kg`,
              ReorderThreshold: `${item?.reorderLevelKg || 0} kg`,
              SuggestedOrder: `${Math.max(100, (item?.reorderLevelKg || 300) * 1.5 - b.netWeightKg).toFixed(0)} kg`,
            };
          });
        const remnants = snapshot.fabricRolls
          .filter((r) => r.status === 'Remnant' || r.status === 'Out of Stock')
          .map((r) => {
            const fab = snapshot.fabrics.find((f) => f.id === r.fabricId);
            return {
              Category: 'Fabric Roll',
              Code: r.rollBarcode,
              Item: `${fab?.name || ''} (${r.colorName})`,
              CurrentBalance: `${r.remainingQty} ${r.unit}`,
              ReorderThreshold: `${fab?.reorderLevel || 300} ${r.unit}`,
              SuggestedOrder: 'Check Quality Total',
            };
          });
        return [...lowYarns, ...remnants];
      }

      case 'wastage_analysis':
        return snapshot.stockMovements
          .filter((m) => m.type === 'Partial Roll Cut' || m.wastageQty > 0)
          .map((m) => ({
            Date: m.createdAt.slice(0, 10),
            Barcode: m.barcode,
            MovementType: m.type,
            QtyChange: `${m.qtyChange} ${m.unit}`,
            WastageLogged: `${m.wastageQty} ${m.unit}`,
            RemainingBal: `${m.newQty} ${m.unit}`,
            Reference: m.referenceNo,
            Notes: m.notes,
          }));

      case 'audit_ledger':
        return snapshot.stockMovements
          .filter((m) => {
            const d = m.createdAt.slice(0, 10);
            if (fromDate && d < fromDate) return false;
            if (toDate && d > toDate) return false;
            return true;
          })
          .map((m) => ({
            Timestamp: m.createdAt,
            ItemType: m.itemType,
            Barcode: m.barcode,
            Action: m.type,
            Delta: `${m.qtyChange} ${m.unit}`,
            Wastage: `${m.wastageQty} ${m.unit}`,
            PrevQty: m.previousQty,
            NewQty: m.newQty,
            Operator: m.userName,
            Reference: m.referenceNo,
          }));
    }
  }, [activeReport, canSeeCost, fromDate, snapshot, toDate]);

  const headers = rows.length > 0 ? Object.keys(rows[0]) : [];

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, activeReport);
    XLSX.writeFile(wb, `texflow-${activeReport}.xlsx`);
  };

  const exportCsv = () => {
    const ws = XLSX.utils.json_to_sheet(rows);
    const csv = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `texflow-${activeReport}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const shareReport = async () => {
    setShareNote(null);
    const ws = XLSX.utils.json_to_sheet(rows);
    const csv = XLSX.utils.sheet_to_csv(ws);
    if (navigator.share) {
      try {
        const file = new File([csv], `texflow-${activeReport}.csv`, { type: 'text/csv' });
        await navigator.share({
          title: `TexFlow Report: ${activeReport}`,
          text: `Exported ${rows.length} rows from TexFlow ERP`,
          files: navigator.canShare?.({ files: [file] }) ? [file] : undefined,
        });
        return;
      } catch {
        // user cancelled or unsupported file share
      }
    }
    try {
      await navigator.clipboard.writeText(csv);
      setShareNote('CSV summary copied to clipboard for WhatsApp / Email.');
    } catch {
      exportCsv();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            CSV · Excel (.xlsx) · Print / PDF · Native Share Sheet
          </p>
          <h1 className="mt-1 font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
            Operational & Financial Reports
          </h1>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold cursor-pointer"
          >
            <Download className="h-4 w-4" />
            CSV
          </button>
          <button
            type="button"
            onClick={exportExcel}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            Print / PDF
          </button>
          <button
            type="button"
            onClick={shareReport}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold cursor-pointer"
          >
            <Share2 className="h-4 w-4" />
            Share
          </button>
        </div>
      </div>

      {shareNote && (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/60 px-4 py-2 text-xs text-emerald-800 dark:text-emerald-300">
          {shareNote}
        </div>
      )}

      {/* Report Selector */}
      <div className="no-print flex items-center gap-1.5 overflow-x-auto pb-1">
        {REPORT_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveReport(tab.key)}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              activeReport === tab.key
                ? 'border-slate-900 dark:border-slate-100 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeReport === 'audit_ledger' && (
        <div className="no-print flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-2">
            <span className="text-slate-500">From:</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="min-h-[38px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
            />
          </label>
          <label className="flex items-center gap-2">
            <span className="text-slate-500">To:</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="min-h-[38px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
            />
          </label>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {rows.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            No records match this report filter.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                  {headers.map((h) => (
                    <th key={h} className="py-3 px-3.5 font-semibold whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    {headers.map((h) => (
                      <td
                        key={h}
                        className="py-2.5 px-3.5 font-mono tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap"
                      >
                        {String(row[h] ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
