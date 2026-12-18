import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Building2,
  ClipboardList,
  Droplets,
  Home,
  Layers,
  Menu,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  QrCode,
  RefreshCw,
  Scissors,
  Search,
  Settings,
  Sun,
  SwatchBook,
  WifiOff,
  X,
} from 'lucide-react';
import { fetchBootstrap, mutateApi, syncOfflineQueue } from './api/client';
import { DashboardView } from './components/DashboardView';
import { DyePipelineView } from './components/DyePipelineView';
import { FabricsAndRollsView } from './components/FabricsAndRollsView';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { MovementsAndDispatchView } from './components/MovementsAndDispatchView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ReportsView } from './components/ReportsView';
import { ScannerModal } from './components/ScannerModal';
import { SettingsView, type ThemePreference } from './components/SettingsView';
import { SuppliersAndPOView } from './components/SuppliersAndPOView';
import {
  ThermalLabelModal,
  type PrintableLabelData,
} from './components/ThermalLabelModal';
import { YarnInventoryView } from './components/YarnInventoryView';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { getOfflineQueue } from './offline/indexedDbCache';
import type {
  DesktopNavSection,
  FabricRoll,
  MovementType,
  OfflineQueuedAction,
  PoStatus,
  TextileDatabaseSnapshot,
  UserAccount,
  UserRole,
  YarnBatch,
} from './types/textile';

const NAV_ITEMS: Array<{
  id: DesktopNavSection;
  label: string;
  icon: typeof Home;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: Home },
  { id: 'yarn', label: 'Yarn Inventory', icon: Package },
  { id: 'fabrics', label: 'Greige & Finished Fabrics', icon: SwatchBook },
  { id: 'pipeline', label: 'Dyeing & Finishing Pipeline', icon: Layers },
  { id: 'dyelots', label: 'Dye Lots / Shades', icon: Droplets },
  { id: 'movements', label: 'Stock Movements', icon: Activity },
  { id: 'suppliers', label: 'Suppliers & Mills', icon: Building2 },
  { id: 'purchase-orders', label: 'Purchase Orders', icon: ClipboardList },
  { id: 'dispatch', label: 'Dispatch / Cutting', icon: Scissors },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  const isBrowserOnline = useOnlineStatus();
  const [simulateOffline, setSimulateOffline] = useState(false);
  const effectiveOffline = simulateOffline || !isBrowserOnline;

  const [snapshot, setSnapshot] = useState<TextileDatabaseSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<DesktopNavSection>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeRole, setActiveRole] = useState<UserRole>('Admin');
  const [themePref, setThemePref] = useState<ThemePreference>('system');

  const [searchOpen, setSearchOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [printableLabel, setPrintableLabel] = useState<PrintableLabelData | null>(null);
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueuedAction[]>([]);

  // Deep-link highlight & prefill state
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [preselectedRollId, setPreselectedRollId] = useState<string | null>(null);
  const [preselectedYarnId, setPreselectedYarnId] = useState<string | null>(null);
  const [preselectedMoveType, setPreselectedMoveType] = useState<MovementType | undefined>(
    undefined
  );

  // Keyboard-wedge barcode buffer
  const wedgeBufferRef = useRef<{ text: string; lastTs: number }>({
    text: '',
    lastTs: 0,
  });

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 3600);
  }, []);

  const refreshQueue = useCallback(async () => {
    const q = await getOfflineQueue();
    setOfflineQueue(q);
  }, []);

  const loadData = useCallback(async () => {
    try {
      const { snapshot: snap, fromCache } = await fetchBootstrap(simulateOffline);
      setSnapshot(snap);
      setLoadError(null);
      if (fromCache) {
        showToast('Loaded cached floor inventory from IndexedDB.');
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load inventory data.');
    } finally {
      setLoading(false);
    }
  }, [simulateOffline, showToast]);

  useEffect(() => {
    loadData();
    refreshQueue();
  }, [loadData, refreshQueue]);

  // Theme sync with Windows / OS preferences
  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const shouldDark =
        themePref === 'dark' || (themePref === 'system' && prefersDark);
      root.classList.toggle('dark', shouldDark);
    };
    apply();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [themePref]);

  // Global keyboard shortcuts (Ctrl+K search, Ctrl+N quick add) + HID barcode wedge listener
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        setSearchOpen(true);
        return;
      }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'n') {
        ev.preventDefault();
        setActiveSection((cur) =>
          cur === 'yarn' || cur === 'fabrics' || cur === 'pipeline'
            ? cur
            : 'dispatch'
        );
        showToast('Quick action view opened (Ctrl+N).');
        return;
      }
      if (ev.key === 'Escape') {
        setSearchOpen(false);
        setScannerOpen(false);
        setMobileMoreOpen(false);
      }

      // Handheld USB/Bluetooth keyboard-wedge rapid burst detection
      const target = ev.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');
      if (isInput) return;

      const now = Date.now();
      if (now - wedgeBufferRef.current.lastTs > 90) {
        wedgeBufferRef.current.text = '';
      }
      wedgeBufferRef.current.lastTs = now;

      if (ev.key === 'Enter' && wedgeBufferRef.current.text.length >= 5) {
        setScannerOpen(true);
        wedgeBufferRef.current.text = '';
      } else if (ev.key.length === 1) {
        wedgeBufferRef.current.text += ev.key;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showToast]);

  const activeUser: UserAccount =
    snapshot?.users.find((u) => u.role === activeRole) ||
    snapshot?.users[0] || {
      id: 'usr-admin',
      name: 'Tariq Mahmood',
      email: 'tariq.admin@texflowmill.com',
      role: activeRole,
      biometricEnrolled: true,
      createdAt: '',
    };

  // Auto-sync offline queue when connectivity is restored
  const handleSyncQueue = useCallback(async () => {
    if (effectiveOffline) return;
    try {
      const res = await syncOfflineQueue(activeUser);
      await refreshQueue();
      if (res.snapshot) setSnapshot(res.snapshot);
      if (res.syncedCount > 0 || res.conflicts.length > 0) {
        showToast(
          `Synced ${res.syncedCount} offline transaction(s)${
            res.conflicts.length ? ` · ${res.conflicts.length} conflict(s)` : ''
          }.`
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sync failed.');
    }
  }, [activeUser, effectiveOffline, refreshQueue, showToast]);

  useEffect(() => {
    if (!effectiveOffline && offlineQueue.length > 0) {
      handleSyncQueue();
    }
  }, [effectiveOffline, offlineQueue.length, handleSyncQueue]);

  const runMutation = async (
    endpoint: string,
    method: 'POST' | 'PATCH',
    payload: Record<string, unknown>,
    offlineLabel?: string,
    allowOfflineQueue = false
  ) => {
    const res = await mutateApi(
      endpoint,
      method,
      payload,
      activeUser,
      simulateOffline,
      offlineLabel,
      allowOfflineQueue
    );
    if (res.queuedOffline) {
      await refreshQueue();
      showToast(res.message || 'Queued offline for auto-sync.');
      return;
    }
    if (res.snapshot) {
      setSnapshot(res.snapshot);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
        <div className="w-full max-w-md space-y-3">
          <div className="h-6 w-48 rounded-md bg-slate-200 dark:bg-slate-800 animate-pulse" />
          <div className="h-28 w-full rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        </div>
      </div>
    );
  }

  if (loadError || !snapshot) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
        <div className="max-w-md rounded-xl border border-rose-300 bg-white dark:bg-slate-900 p-6 text-center space-y-3">
          <h1 className="font-display font-bold text-lg text-slate-900 dark:text-white">
            Unable to Connect to TexFlow Server
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">{loadError}</p>
          <button
            type="button"
            onClick={loadData}
            className="min-h-[44px] px-5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  const currentNavMeta = NAV_ITEMS.find((n) => n.id === activeSection);

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Windows Desktop Collapsible Left Sidebar */}
      <aside
        className={`no-print hidden md:flex flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0 transition-all duration-150 ${
          sidebarCollapsed ? 'w-[68px]' : 'w-[248px]'
        }`}
      >
        <div className="h-14 flex items-center justify-between px-3.5 border-b border-slate-200 dark:border-slate-800">
          {!sidebarCollapsed && (
            <span className="font-display font-extrabold text-base tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              TexFlow ERP
            </span>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav aria-label="Desktop Navigation" className="flex-1 p-2 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                onClick={() => {
                  setActiveSection(item.id);
                  setHighlightId(null);
                }}
                className={`w-full min-h-[40px] flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {!sidebarCollapsed && (
          <div className="p-3 border-t border-slate-200 dark:border-slate-800 text-xs">
            <div className="font-semibold text-slate-900 dark:text-white truncate">
              {activeUser.name}
            </div>
            <div className="text-slate-500 dark:text-slate-400 truncate">
              {activeUser.role}
            </div>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar (Desktop & Mobile) */}
        <header className="no-print sticky top-0 z-30 h-14 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="md:hidden font-display font-extrabold text-base text-slate-900 dark:text-white whitespace-nowrap">
              TexFlow ERP
            </span>
            <span className="hidden md:inline text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
              TexFlow Mill Suite / <strong className="text-slate-900 dark:text-white">{currentNavMeta?.label}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {effectiveOffline && (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/60 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300 whitespace-nowrap">
                <WifiOff className="h-3.5 w-3.5" />
                Offline ({offlineQueue.length})
              </span>
            )}

            {!effectiveOffline && offlineQueue.length > 0 && (
              <button
                type="button"
                onClick={handleSyncQueue}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Sync ({offlineQueue.length})
              </button>
            )}

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-500 dark:text-slate-400 hover:border-slate-400 cursor-pointer whitespace-nowrap min-h-[36px]"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Search</span>
              <kbd className="font-mono text-[10px] text-slate-400">Ctrl+K</kbd>
            </button>

            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              aria-label="Scan barcode or QR"
              className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-emerald-500 cursor-pointer whitespace-nowrap min-h-[36px]"
            >
              <QrCode className="h-3.5 w-3.5 text-emerald-600" />
              Scan
            </button>

            <button
              type="button"
              onClick={() =>
                setThemePref((cur) =>
                  cur === 'dark' ? 'light' : 'dark'
                )
              }
              aria-label="Toggle Light/Dark theme"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {themePref === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <PWAInstallButton />

            <button
              type="button"
              onClick={() => setActiveSection('dispatch')}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer whitespace-nowrap min-h-[36px]"
            >
              <Plus className="h-3.5 w-3.5" />
              Cut / Dispatch
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 pb-24 md:pb-8 max-w-[1440px] w-full mx-auto">
          {toastMsg && (
            <div className="no-print mb-4 rounded-lg border border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/60 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              {toastMsg}
            </div>
          )}

          {activeSection === 'dashboard' && (
            <DashboardView
              snapshot={snapshot}
              role={activeRole}
              onAckAlert={(id) =>
                runMutation(`/api/alerts/${id}/read`, 'POST', {})
              }
              onNavigate={(sec) => setActiveSection(sec)}
            />
          )}

          {activeSection === 'yarn' && (
            <YarnInventoryView
              snapshot={snapshot}
              role={activeRole}
              highlightBatchId={highlightId}
              onCreateYarnBatch={(payload) =>
                runMutation(
                  '/api/yarn-batches',
                  'POST',
                  payload,
                  `Yarn batch ${payload.batchBarcode}`,
                  true
                )
              }
              onBulkImport={(rows) =>
                runMutation('/api/bulk-import', 'POST', { rows })
              }
              onIssueOrReturn={(batch: YarnBatch, mode) => {
                setPreselectedYarnId(batch.id);
                setPreselectedRollId(null);
                setPreselectedMoveType(mode);
                setActiveSection('movements');
              }}
              onPrintLabel={(lbl) => setPrintableLabel(lbl)}
            />
          )}

          {(activeSection === 'fabrics' || activeSection === 'dyelots') && (
            <FabricsAndRollsView
              snapshot={snapshot}
              role={activeRole}
              mode={activeSection === 'dyelots' ? 'dyelots' : 'fabrics'}
              highlightRollId={highlightId}
              onCreateRoll={(payload) =>
                runMutation(
                  '/api/fabric-rolls',
                  'POST',
                  payload,
                  `Fabric roll ${payload.rollBarcode}`,
                  true
                )
              }
              onCutOrDispatchRoll={(roll: FabricRoll, action) => {
                setPreselectedRollId(roll.id);
                setPreselectedYarnId(null);
                setPreselectedMoveType(action);
                setActiveSection('dispatch');
              }}
              onPrintLabel={(lbl) => setPrintableLabel(lbl)}
            />
          )}

          {activeSection === 'pipeline' && (
            <DyePipelineView
              snapshot={snapshot}
              role={activeRole}
              highlightBatchId={highlightId}
              onCreateDyeBatch={(payload) =>
                runMutation('/api/dye-batches', 'POST', payload)
              }
              onLogStage={(batchId, payload) =>
                runMutation(
                  `/api/dye-batches/${batchId}/stage`,
                  'POST',
                  payload,
                  `Dye stage ${payload.stageName}`,
                  true
                )
              }
              onPrintLabel={(lbl) => setPrintableLabel(lbl)}
            />
          )}

          {(activeSection === 'movements' || activeSection === 'dispatch') && (
            <MovementsAndDispatchView
              snapshot={snapshot}
              mode={activeSection === 'dispatch' ? 'dispatch' : 'movements'}
              preselectedRollId={preselectedRollId}
              preselectedYarnBatchId={preselectedYarnId}
              preselectedType={preselectedMoveType}
              onExecuteMovement={(payload) =>
                runMutation(
                  '/api/stock-movements',
                  'POST',
                  payload,
                  `${payload.type} (${payload.qty} ${payload.unit})`,
                  true
                )
              }
            />
          )}

          {(activeSection === 'suppliers' || activeSection === 'purchase-orders') && (
            <SuppliersAndPOView
              snapshot={snapshot}
              role={activeRole}
              mode={activeSection === 'suppliers' ? 'suppliers' : 'purchase-orders'}
              onCreateSupplier={(payload) =>
                runMutation('/api/suppliers', 'POST', payload)
              }
              onCreatePO={(payload) =>
                runMutation('/api/purchase-orders', 'POST', payload)
              }
              onUpdatePOStatus={(poId, status: PoStatus) =>
                runMutation(`/api/purchase-orders/${poId}/status`, 'PATCH', { status })
              }
            />
          )}

          {activeSection === 'reports' && (
            <ReportsView snapshot={snapshot} role={activeRole} />
          )}

          {activeSection === 'settings' && (
            <SettingsView
              snapshot={snapshot}
              activeUser={activeUser}
              themePref={themePref}
              simulateOffline={simulateOffline}
              offlineQueue={offlineQueue}
              onSwitchUserRole={(r) => {
                setActiveRole(r);
                showToast(`Switched active profile to ${r}.`);
              }}
              onChangeTheme={(pref) => setThemePref(pref)}
              onToggleSimulateOffline={() => setSimulateOffline((v) => !v)}
              onSyncNow={handleSyncQueue}
              onToggleBiometric={(enabled) =>
                runMutation('/api/users/biometric', 'POST', { enabled })
              }
              onRegisterPush={(platform) =>
                runMutation('/api/device-tokens', 'POST', {
                  platform,
                  token: `${platform}-${activeUser.id}-${Date.now()}`,
                })
              }
              onResetDemo={() => runMutation('/api/reset-demo', 'POST', {})}
            />
          )}
        </main>
      </div>

      {/* Floating Quick Scan Button (iOS & Android Mobile) */}
      <button
        type="button"
        onClick={() => setScannerOpen(true)}
        aria-label="Quick Barcode Scan"
        className="no-print md:hidden fixed right-4 bottom-20 z-40 h-13 w-13 rounded-2xl bg-emerald-600 text-white shadow-lg flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
      >
        <QrCode className="h-6 w-6" />
      </button>

      {/* iOS & Android Mobile Bottom Tab Navigation (5 Tabs, >=44px touch targets) */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md grid grid-cols-5 items-center"
      >
        <button
          type="button"
          onClick={() => setActiveSection('dashboard')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            activeSection === 'dashboard'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Home className="h-5 w-5" />
          <span className="text-[10px] font-semibold">Home</span>
        </button>

        <button
          type="button"
          onClick={() => setScannerOpen(true)}
          className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-slate-500 dark:text-slate-400 cursor-pointer"
        >
          <QrCode className="h-5 w-5" />
          <span className="text-[10px] font-semibold">Scan</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('pipeline')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            activeSection === 'pipeline'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Layers className="h-5 w-5" />
          <span className="text-[10px] font-semibold">Pipeline</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('yarn')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            activeSection === 'yarn' || activeSection === 'fabrics'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Package className="h-5 w-5" />
          <span className="text-[10px] font-semibold">Inventory</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileMoreOpen(true)}
          className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-slate-500 dark:text-slate-400 cursor-pointer"
        >
          <Menu className="h-5 w-5" />
          <span className="text-[10px] font-semibold">More</span>
        </button>
      </nav>

      {/* Mobile "More" Bottom Sheet */}
      {mobileMoreOpen && (
        <div className="no-print md:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end">
          <div className="w-full rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 p-5 space-y-3 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
                All Modules ({activeUser.role})
              </h2>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                aria-label="Close modules drawer"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.id);
                      setMobileMoreOpen(false);
                    }}
                    className="min-h-[48px] flex items-center gap-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-left text-slate-800 dark:text-slate-200"
                  >
                    <Icon className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Global Modals */}
      <GlobalSearchModal
        open={searchOpen}
        snapshot={snapshot}
        onClose={() => setSearchOpen(false)}
        onSelectResult={(section, targetId) => {
          setActiveSection(section);
          setHighlightId(targetId || null);
        }}
      />

      <ScannerModal
        open={scannerOpen}
        snapshot={snapshot}
        onClose={() => setScannerOpen(false)}
        onJumpToRecord={(kind, id) => {
          setHighlightId(id);
          if (kind === 'yarn') setActiveSection('yarn');
          else if (kind === 'fabric') {
            setPreselectedRollId(id);
            setActiveSection('dispatch');
          } else {
            setActiveSection('pipeline');
          }
        }}
      />

      <ThermalLabelModal
        label={printableLabel}
        onClose={() => setPrintableLabel(null)}
      />
    </div>
  );
}
