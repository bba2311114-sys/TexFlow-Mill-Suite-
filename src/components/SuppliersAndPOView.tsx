import React, { useState } from 'react';
import { Check, Plus, Printer } from 'lucide-react';
import type {
  PoStatus,
  SupplierType,
  TextileDatabaseSnapshot,
  UserRole,
} from '../types/textile';
import { StatusBadge } from './StatusBadge';

interface SuppliersAndPOViewProps {
  snapshot: TextileDatabaseSnapshot;
  role: UserRole;
  mode: 'suppliers' | 'purchase-orders';
  onCreateSupplier: (payload: Record<string, unknown>) => Promise<void>;
  onCreatePO: (payload: Record<string, unknown>) => Promise<void>;
  onUpdatePOStatus: (poId: string, status: PoStatus) => Promise<void>;
}

export function SuppliersAndPOView({
  snapshot,
  role,
  mode,
  onCreateSupplier,
  onCreatePO,
  onUpdatePOStatus,
}: SuppliersAndPOViewProps) {
  const [showAddSupplier, setShowAddSupplier] = useState(false);
  const [showAddPO, setShowAddPO] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Supplier state
  const [supName, setSupName] = useState('');
  const [supType, setSupType] = useState<SupplierType>('Spinning Mill');
  const [contactPerson, setContactPerson] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [leadTimeDays, setLeadTimeDays] = useState('7');

  // PO state
  const [poSupplierId, setPoSupplierId] = useState(snapshot.suppliers[0]?.id || 'sup-1');
  const [poYarnItemId, setPoYarnItemId] = useState(snapshot.yarnItems[0]?.id || 'yi-1');
  const [poQty, setPoQty] = useState('500');
  const [poExpectedDate, setPoExpectedDate] = useState(
    new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10)
  );
  const [poNotes, setPoNotes] = useState('');

  const isAdmin = role === 'Admin';

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await onCreateSupplier({
        name: supName,
        type: supType,
        contactPerson,
        email,
        phone,
        address,
        leadTimeDays: Number(leadTimeDays),
      });
      setSupName('');
      setContactPerson('');
      setShowAddSupplier(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create supplier.');
    }
  };

  const handleCreatePO = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const yarnItem = snapshot.yarnItems.find((y) => y.id === poYarnItemId);
    try {
      await onCreatePO({
        supplierId: poSupplierId,
        expectedDate: poExpectedDate,
        notes: poNotes,
        status: 'Ordered',
        items: [
          {
            itemType: 'yarn',
            itemId: poYarnItemId,
            itemName: yarnItem
              ? `${yarnItem.count} ${yarnItem.yarnType} (${yarnItem.composition})`
              : 'Yarn Order',
            orderedQty: Number(poQty),
            unit: 'kg',
            unitPrice: yarnItem?.costPerKg || 3.5,
          },
        ],
      });
      setPoNotes('');
      setShowAddPO(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create Purchase Order.');
    }
  };

  if (mode === 'suppliers') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Spinning Mills · Dye Houses · Air-Jet Weavers · Merchants
            </p>
            <h1 className="mt-1 font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
              Suppliers & Mills Directory
            </h1>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowAddSupplier((v) => !v)}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add Supplier / Mill
            </button>
          )}
        </div>

        {showAddSupplier && isAdmin && (
          <form
            onSubmit={handleAddSupplier}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
          >
            {error && (
              <div className="text-xs text-rose-600">{error}</div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <input
                required
                value={supName}
                onChange={(e) => setSupName(e.target.value)}
                placeholder="Mill / Supplier Name"
                className="min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <select
                value={supType}
                onChange={(e) => setSupType(e.target.value as SupplierType)}
                className="min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {['Spinning Mill', 'Dye House', 'Weaver', 'Merchant'].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <input
                required
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                placeholder="Contact Person"
                className="min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                type="email"
                className="min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone"
                className="min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <input
                value={leadTimeDays}
                onChange={(e) => setLeadTimeDays(e.target.value)}
                placeholder="Lead Time (days)"
                type="number"
                className="min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Facility Address"
                className="sm:col-span-2 lg:col-span-3 min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
              >
                Save Supplier
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {snapshot.suppliers.map((s) => (
            <div
              key={s.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    {s.type} · {s.leadTimeDays} days lead time
                  </div>
                  <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                    {s.name}
                  </h2>
                </div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Contact: <strong>{s.contactPerson}</strong> · {s.phone} · {s.email}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{s.address}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Draft → Ordered → Partially Received → Received (Auto-Stock In)
          </p>
          <h1 className="mt-1 font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
            Purchase Orders
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="no-print min-h-[44px] inline-flex items-center gap-2 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            Print PO List
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowAddPO((v) => !v)}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              New Purchase Order
            </button>
          )}
        </div>
      </div>

      {showAddPO && isAdmin && (
        <form
          onSubmit={handleCreatePO}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Mill / Supplier
              </label>
              <select
                value={poSupplierId}
                onChange={(e) => setPoSupplierId(e.target.value)}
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
                Yarn Item
              </label>
              <select
                value={poYarnItemId}
                onChange={(e) => setPoYarnItemId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {snapshot.yarnItems.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.count} {y.yarnType} ({y.composition})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Order Qty (kg)
              </label>
              <input
                required
                type="number"
                inputMode="numeric"
                min={1}
                value={poQty}
                onChange={(e) => setPoQty(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Expected Delivery
              </label>
              <input
                type="date"
                value={poExpectedDate}
                onChange={(e) => setPoExpectedDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>
          </div>
          <input
            value={poNotes}
            onChange={(e) => setPoNotes(e.target.value)}
            placeholder="Delivery terms or mill cone spec notes..."
            className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
            >
              Issue Purchase Order
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {snapshot.purchaseOrders.map((po) => {
          const sup = snapshot.suppliers.find((s) => s.id === po.supplierId);
          return (
            <div
              key={po.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono font-bold text-base text-slate-900 dark:text-white">
                      {po.poNumber}
                    </span>
                    <StatusBadge status={po.status} />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {sup?.name} · Expected {po.expectedDate} · {po.notes}
                  </p>
                </div>

                {po.status !== 'Received' && (isAdmin || role === 'Warehouse Staff') && (
                  <button
                    type="button"
                    onClick={() => onUpdatePOStatus(po.id, 'Received')}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Receive Full Stock
                  </button>
                )}
              </div>

              <div className="overflow-x-auto border-t border-slate-100 dark:border-slate-800 pt-2">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-slate-500">
                      <th className="py-1.5 font-semibold">Line Item</th>
                      <th className="py-1.5 text-right font-semibold">Ordered</th>
                      <th className="py-1.5 text-right font-semibold">Received</th>
                      {isAdmin && <th className="py-1.5 text-right font-semibold">Unit Price</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {po.items.map((it) => (
                      <tr key={it.id}>
                        <td className="py-2 font-medium text-slate-800 dark:text-slate-200">
                          {it.itemName}
                        </td>
                        <td className="py-2 text-right font-mono tabular-nums">
                          {it.orderedQty} {it.unit}
                        </td>
                        <td className="py-2 text-right font-mono tabular-nums">
                          {it.receivedQty} {it.unit}
                        </td>
                        {isAdmin && (
                          <td className="py-2 text-right font-mono tabular-nums">
                            ${it.unitPrice.toFixed(2)}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
