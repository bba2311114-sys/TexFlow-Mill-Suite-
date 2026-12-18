import {
  AlertTriangle,
  BellRing,
  Check,
  Layers,
  Package,
  Scissors,
  TrendingDown,
} from 'lucide-react';
import {
  DYE_STAGES,
  type DesktopNavSection,
  type TextileDatabaseSnapshot,
  type UserRole,
} from '../types/textile';
import { convertFabricQty, kgToLbs } from '../utils/textileMath';
import { StatusBadge } from './StatusBadge';

interface DashboardViewProps {
  snapshot: TextileDatabaseSnapshot;
  role: UserRole;
  onAckAlert: (alertId: string) => void;
  onNavigate: (section: DesktopNavSection) => void;
}

export function DashboardView({
  snapshot,
  role,
  onAckAlert,
  onNavigate,
}: DashboardViewProps) {
  const canViewCosting = role === 'Admin';

  const totalYarnKg = snapshot.yarnBatches.reduce((sum, b) => sum + b.netWeightKg, 0);
  const activeDyeBatches = snapshot.dyeBatches.filter(
    (b) => b.currentStage !== 'Ready for Dispatch' && b.qcStatus !== 'Reject'
  );

  const totalFinishedMeters = snapshot.fabricRolls.reduce((sum, r) => {
    if (r.status === 'Rejected' || r.status === 'Out of Stock') return sum;
    const fab = snapshot.fabrics.find((f) => f.id === r.fabricId);
    return (
      sum +
      convertFabricQty(
        r.remainingQty,
        r.unit,
        'meters',
        fab?.gsm || 140,
        fab?.widthInches || 58
      )
    );
  }, 0);

  const avgShrinkage =
    snapshot.dyeBatches.length > 0
      ? snapshot.dyeBatches.reduce((s, b) => s + b.shrinkagePct, 0) /
        snapshot.dyeBatches.length
      : 0;

  const yarnValue = snapshot.yarnBatches.reduce((s, b) => {
    const item = snapshot.yarnItems.find((i) => i.id === b.yarnItemId);
    return s + b.netWeightKg * (item?.costPerKg || 0);
  }, 0);

  const fabricValue = snapshot.fabricRolls.reduce((s, r) => {
    if (r.status === 'Rejected') return s;
    const fab = snapshot.fabrics.find((f) => f.id === r.fabricId);
    return s + r.remainingQty * (r.landedCostPerUnit || fab?.costPerUnit || 0);
  }, 0);

  const unreadAlerts = snapshot.alerts.filter((a) => !a.read);
  const lowStockCount =
    snapshot.yarnBatches.filter((b) => b.status === 'Low Stock').length +
    snapshot.fabricRolls.filter((r) => r.status === 'Remnant').length;

  // Chart 1: Yarn stock by count
  const yarnByCountMap = new Map<string, number>();
  for (const b of snapshot.yarnBatches) {
    const item = snapshot.yarnItems.find((i) => i.id === b.yarnItemId);
    const label = item ? `${item.count}` : 'Other';
    yarnByCountMap.set(label, (yarnByCountMap.get(label) || 0) + b.netWeightKg);
  }
  const yarnChartData = Array.from(yarnByCountMap.entries()).map(([count, kg]) => ({
    count,
    kg: Number(kg.toFixed(1)),
  }));
  const maxYarnKg = Math.max(100, ...yarnChartData.map((d) => d.kg));

  // Chart 2: Batch status funnel across 7 stages
  const stageCounts = DYE_STAGES.map((stage) => ({
    stage,
    count: snapshot.dyeBatches.filter((b) => b.currentStage === stage).length,
  }));
  const maxStageCount = Math.max(1, ...stageCounts.map((s) => s.count));

  // Chart 3: Shrinkage % across batches
  const shrinkagePoints = snapshot.dyeBatches.slice(0, 7).reverse();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Operations Overview · Real-Time Mill & Dye-House Telemetry
          </p>
          <h1 className="mt-1 font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
            Production & Inventory Dashboard
          </h1>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Active Role:</span>
          <span className="font-semibold text-slate-900 dark:text-white">{role}</span>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('yarn')}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-emerald-500 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total Yarn Weight</span>
            <Package className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 font-mono tabular-nums font-bold text-xl text-slate-900 dark:text-white">
            {totalYarnKg.toLocaleString(undefined, { maximumFractionDigits: 1 })} kg
          </div>
          <div className="mt-1 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
            {kgToLbs(totalYarnKg).toLocaleString()} lbs · {snapshot.yarnBatches.length} lots
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('pipeline')}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-amber-500 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Active Dye Batches</span>
            <Layers className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2 font-mono tabular-nums font-bold text-xl text-slate-900 dark:text-white">
            {activeDyeBatches.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Across 7 process stages
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('fabrics')}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-blue-500 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Finished Fabric</span>
            <Scissors className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="mt-2 font-mono tabular-nums font-bold text-xl text-slate-900 dark:text-white">
            {totalFinishedMeters.toLocaleString(undefined, { maximumFractionDigits: 1 })} m
          </div>
          <div className="mt-1 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
            {snapshot.fabricRolls.length} active rolls
          </div>
        </button>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Avg Process Loss</span>
            <TrendingDown className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2 font-mono tabular-nums font-bold text-xl text-slate-900 dark:text-white">
            {avgShrinkage.toFixed(2)}%
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Yield {(100 - avgShrinkage).toFixed(2)}%
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Inventory Valuation</span>
          </div>
          <div className="mt-2 font-mono tabular-nums font-bold text-xl text-slate-900 dark:text-white">
            {canViewCosting
              ? `$${(yarnValue + fabricValue).toLocaleString(undefined, {
                  maximumFractionDigits: 0,
                })}`
              : 'Restricted'}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {canViewCosting ? 'Landed yarn + fabric' : 'Admin access only'}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('reports')}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-rose-500 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Alerts & Low Stock</span>
            <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
          </div>
          <div className="mt-2 font-mono tabular-nums font-bold text-xl text-rose-600 dark:text-rose-400">
            {unreadAlerts.length + lowStockCount}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {unreadAlerts.length} unread · {lowStockCount} low/remnant
          </div>
        </button>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Yarn Stock by Count */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
            Yarn Stock by Count (kg)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Live warehouse balance grouped by yarn count
          </p>
          <div className="mt-4 space-y-3">
            {yarnChartData.map((row) => (
              <div key={row.count}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    {row.count}
                  </span>
                  <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    {row.kg.toLocaleString()} kg
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-sm bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 dark:bg-emerald-500"
                    style={{ width: `${Math.min(100, (row.kg / maxYarnKg) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Batch Status Funnel */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
            Dyeing & Finishing Pipeline Funnel
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Batch distribution across all 7 floor stages
          </p>
          <div className="mt-4 space-y-2.5">
            {stageCounts.map((s) => (
              <div key={s.stage} className="grid grid-cols-[135px_1fr_28px] items-center gap-2 text-xs">
                <span className="truncate text-slate-600 dark:text-slate-300 font-medium">
                  {s.stage}
                </span>
                <div className="h-2.5 rounded-sm bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-blue-600 dark:bg-blue-500"
                    style={{ width: `${(s.count / maxStageCount) * 100}%` }}
                  />
                </div>
                <span className="font-mono tabular-nums text-right font-semibold text-slate-900 dark:text-white">
                  {s.count}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Shrinkage Trend */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between">
          <div>
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Process Shrinkage % by Batch
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Target tolerance ≤ 5.0% across dye houses
            </p>
          </div>
          <div className="mt-4">
            <svg viewBox="0 0 320 130" className="w-full h-36 overflow-visible">
              {/* 5% threshold line */}
              <line
                x1="0"
                y1="45"
                x2="320"
                y2="45"
                stroke="#D97706"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <text x="4" y="40" fill="#D97706" fontSize="9" fontFamily="monospace">
                5.0% Max Target
              </text>
              {shrinkagePoints.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#16A34A"
                  strokeWidth="2.5"
                  points={shrinkagePoints
                    .map((b, i) => {
                      const x = 20 + (i * 280) / Math.max(1, shrinkagePoints.length - 1);
                      const y = 110 - Math.min(90, (b.shrinkagePct / 8) * 90);
                      return `${x},${y}`;
                    })
                    .join(' ')}
                />
              )}
              {shrinkagePoints.map((b, i) => {
                const x = 20 + (i * 280) / Math.max(1, shrinkagePoints.length - 1);
                const y = 110 - Math.min(90, (b.shrinkagePct / 8) * 90);
                return (
                  <g key={b.id}>
                    <circle
                      cx={x}
                      cy={y}
                      r="4.5"
                      fill={b.shrinkagePct > 5 ? '#DC2626' : '#16A34A'}
                    />
                    <text
                      x={x}
                      y="126"
                      textAnchor="middle"
                      fontSize="9"
                      fill="currentColor"
                      className="text-slate-500 dark:text-slate-400"
                    >
                      {b.batchCode.replace('DYB-', '')}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </div>

      {/* Bottom Split: Push Alerts & Recent Floor Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
              <BellRing className="h-4 w-4 text-amber-500" />
              Operational Alerts
            </h2>
            <span className="font-mono tabular-nums text-xs text-slate-500">
              {unreadAlerts.length} active
            </span>
          </div>
          {snapshot.alerts.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              All thresholds nominal. No operational alerts.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {snapshot.alerts.slice(0, 5).map((al) => (
                <div key={al.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        status={al.severity === 'critical' ? 'Rejected' : 'Low Stock'}
                      />
                      <span
                        className={`text-xs font-semibold truncate ${
                          al.read
                            ? 'text-slate-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {al.title}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      {al.message}
                    </p>
                  </div>
                  {!al.read && (
                    <button
                      type="button"
                      onClick={() => onAckAlert(al.id)}
                      aria-label="Acknowledge alert"
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-emerald-600 cursor-pointer shrink-0"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Recent Floor Activity Ledger
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('movements')}
              className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              View All Movements
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-semibold">Barcode</th>
                  <th className="py-2 pr-3 font-semibold">Movement</th>
                  <th className="py-2 pr-3 font-semibold text-right">Delta</th>
                  <th className="py-2 pr-3 font-semibold text-right">New Bal</th>
                  <th className="py-2 font-semibold">Operator</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {snapshot.stockMovements.slice(0, 6).map((m) => (
                  <tr key={m.id} className="h-10">
                    <td className="py-2 pr-3 font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {m.barcode}
                    </td>
                    <td className="py-2 pr-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {m.type}
                    </td>
                    <td
                      className={`py-2 pr-3 font-mono tabular-nums text-right font-semibold whitespace-nowrap ${
                        m.qtyChange < 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {m.qtyChange > 0 ? `+${m.qtyChange}` : m.qtyChange} {m.unit}
                    </td>
                    <td className="py-2 pr-3 font-mono tabular-nums text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {m.newQty} {m.unit}
                    </td>
                    <td className="py-2 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {m.userName}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
