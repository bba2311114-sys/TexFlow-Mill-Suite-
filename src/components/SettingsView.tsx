import { useState } from 'react';
import {
  Bell,
  Fingerprint,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import type {
  OfflineQueuedAction,
  TextileDatabaseSnapshot,
  UserAccount,
  UserRole,
} from '../types/textile';

export type ThemePreference = 'system' | 'light' | 'dark';

interface SettingsViewProps {
  snapshot: TextileDatabaseSnapshot;
  activeUser: UserAccount;
  themePref: ThemePreference;
  simulateOffline: boolean;
  offlineQueue: OfflineQueuedAction[];
  onSwitchUserRole: (role: UserRole) => void;
  onChangeTheme: (pref: ThemePreference) => void;
  onToggleSimulateOffline: () => void;
  onSyncNow: () => Promise<void>;
  onToggleBiometric: (enabled: boolean) => Promise<void>;
  onRegisterPush: (platform: 'windows' | 'ios' | 'android') => Promise<void>;
  onResetDemo: () => Promise<void>;
}

export function SettingsView({
  snapshot,
  activeUser,
  themePref,
  simulateOffline,
  offlineQueue,
  onSwitchUserRole,
  onChangeTheme,
  onToggleSimulateOffline,
  onSyncNow,
  onToggleBiometric,
  onRegisterPush,
  onResetDemo,
}: SettingsViewProps) {
  const [notice, setNotice] = useState<string | null>(null);
  const webAuthnSupported =
    typeof window !== 'undefined' && typeof window.PublicKeyCredential !== 'undefined';

  const handleEnablePush = async (platform: 'windows' | 'ios' | 'android') => {
    setNotice(null);
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // ignore
      }
    }
    await onRegisterPush(platform);
    setNotice(
      `Registered ${platform.toUpperCase()} push channel for low-stock, delayed dye batches, and QC rejections.`
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Role-Based Views · Biometric / Windows Hello · Offline Sync Queue · Push Alerts
        </p>
        <h1 className="mt-1 font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
          System Settings & Cross-Platform Controls
        </h1>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/60 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-300">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Role-Based Access Switcher */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Role-Based Access View
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Switch between operational profiles to verify UI permissions and server-side route enforcement.
          </p>
          <div className="space-y-2.5">
            {snapshot.users.map((u) => {
              const active = u.id === activeUser.id;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onSwitchUserRole(u.role)}
                  className={`w-full min-h-[54px] flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-400'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-sm text-slate-900 dark:text-white">
                      {u.role} — {u.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {u.role === 'Admin'
                        ? 'Full costing, suppliers, POs, reports & system settings'
                        : u.role === 'Dye-House Supervisor'
                        ? 'Dye pipeline stage updates, shade approval & wastage logs'
                        : 'Floor barcode scanning, yarn issue, roll cutting & dispatch'}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      active ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    {active ? 'Active' : 'Switch'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Theme & Biometrics */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div>
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Appearance (Synced with Windows / OS Theme)
            </h2>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {(['system', 'light', 'dark'] as ThemePreference[]).map((pref) => (
                <button
                  key={pref}
                  type="button"
                  onClick={() => onChangeTheme(pref)}
                  className={`min-h-[44px] rounded-lg border text-xs font-semibold capitalize cursor-pointer ${
                    themePref === pref
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {pref}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Fingerprint className="h-5 w-5 text-blue-600" />
                <div>
                  <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                    Biometric / Windows Hello Quick-Unlock
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {webAuthnSupported
                      ? 'Platform WebAuthn authenticator available for Face ID, Touch ID & Windows Hello.'
                      : 'Biometric profile preference stored for compatible devices.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onToggleBiometric(!activeUser.biometricEnrolled)}
                className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  activeUser.biometricEnrolled
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {activeUser.biometricEnrolled ? 'Enabled' : 'Enable'}
              </button>
            </div>
          </div>
        </div>

        {/* Offline-First Sync Queue */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <WifiOff className="h-5 w-5 text-amber-500" />
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
                Offline-First Cache & Sync Queue
              </h2>
            </div>
            <span className="font-mono text-xs font-bold text-slate-600 dark:text-slate-300">
              {offlineQueue.length} queued
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Active yarn & fabric balances are cached in IndexedDB for weak Wi-Fi dye-house zones. Toggle Offline Mode below to test queuing floor transactions and syncing back.
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleSimulateOffline}
              className={`min-h-[44px] px-4 rounded-lg border text-xs font-semibold cursor-pointer ${
                simulateOffline
                  ? 'border-amber-500 bg-amber-500 text-slate-950'
                  : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              {simulateOffline ? 'Offline Test Mode: ON' : 'Simulate Weak Wi-Fi / Offline'}
            </button>

            <button
              type="button"
              onClick={onSyncNow}
              disabled={offlineQueue.length === 0 || simulateOffline}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              Sync Queued Now ({offlineQueue.length})
            </button>
          </div>

          {offlineQueue.length > 0 && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
              {offlineQueue.map((q) => (
                <div key={q.clientTxId} className="px-3 py-2 text-xs flex justify-between gap-2">
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                    {q.label}
                  </span>
                  <span className="font-mono text-amber-600 shrink-0">Pending Sync</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Push Notifications & Reset */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-emerald-600" />
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Native Push Alerts (APNs / FCM / Windows Toast)
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Register this workstation or mobile device for automated low-stock, delayed dye batch, and QC rejection alerts.
          </p>

          <div className="flex flex-wrap gap-2">
            {(['windows', 'ios', 'android'] as const).map((plat) => (
              <button
                key={plat}
                type="button"
                onClick={() => handleEnablePush(plat)}
                className="min-h-[42px] px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold capitalize hover:border-emerald-500 cursor-pointer"
              >
                Register {plat} Push
              </button>
            ))}
          </div>

          {activeUser.role === 'Admin' && (
            <div className="border-t border-slate-100 dark:border-slate-800 pt-4 flex items-center justify-between gap-3">
              <div className="text-xs text-slate-500">
                Restore initial seeded mill yarn, dye batches, and rolls.
              </div>
              <button
                type="button"
                onClick={onResetDemo}
                className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Seed Data
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
