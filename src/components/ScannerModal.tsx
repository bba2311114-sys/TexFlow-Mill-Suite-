import React, { useEffect, useRef, useState } from 'react';
import { Camera, QrCode, Search, X } from 'lucide-react';
import type { TextileDatabaseSnapshot } from '../types/textile';

interface ScannerModalProps {
  open: boolean;
  snapshot: TextileDatabaseSnapshot;
  onClose: () => void;
  onJumpToRecord: (kind: 'yarn' | 'fabric' | 'dye', id: string) => void;
}

export function ScannerModal({
  open,
  snapshot,
  onClose,
  onJumpToRecord,
}: ScannerModalProps) {
  const [code, setCode] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
      setCode('');
      setCameraError(null);
    }
    return () => stopCamera();
  }, [open]);

  const startCamera = async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      // Use native BarcodeDetector if available on Android Chrome / Edge
      const BD = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => { detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> } }).BarcodeDetector;
      if (BD && videoRef.current) {
        const detector = new BD({ formats: ['qr_code', 'code_128', 'ean_13'] });
        const scanTick = async () => {
          if (!streamRef.current || !videoRef.current) return;
          try {
            const found = await detector.detect(videoRef.current);
            if (found.length > 0 && found[0].rawValue) {
              try {
                const parsed = JSON.parse(found[0].rawValue);
                setCode(parsed.code || found[0].rawValue);
              } catch {
                setCode(found[0].rawValue);
              }
              stopCamera();
              return;
            }
          } catch {
            // continue scanning
          }
          if (streamRef.current) {
            requestAnimationFrame(scanTick);
          }
        };
        requestAnimationFrame(scanTick);
      }
    } catch {
      setCameraError(
        'Camera permission unavailable here — enter or scan barcode with your handheld USB/Bluetooth scanner below.'
      );
    }
  };

  if (!open) return null;

  const q = code.trim().toUpperCase();
  const matchedYarn = q
    ? snapshot.yarnBatches.find((b) => b.batchBarcode.toUpperCase() === q || b.lotNo.toUpperCase() === q)
    : undefined;
  const matchedRoll = q
    ? snapshot.fabricRolls.find((r) => r.rollBarcode.toUpperCase() === q || r.dyeLot.toUpperCase() === q)
    : undefined;
  const matchedDye = q
    ? snapshot.dyeBatches.find((d) => d.batchCode.toUpperCase() === q)
    : undefined;

  const yarnItem = matchedYarn
    ? snapshot.yarnItems.find((i) => i.id === matchedYarn.yarnItemId)
    : undefined;
  const rollFabric = matchedRoll
    ? snapshot.fabrics.find((f) => f.id === matchedRoll.fabricId)
    : undefined;
  const dyeFabric = matchedDye
    ? snapshot.fabrics.find((f) => f.id === matchedDye.fabricId)
    : undefined;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Quick Barcode & QR Lookup
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* USB / Keyboard-Wedge Input */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Scan with Handheld Wedge Scanner or Type Code
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  autoFocus
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="e.g. ROL-5002, YRN-B201, DYB-903"
                  className="w-full min-h-[44px] pl-9 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <button
                type="button"
                onClick={cameraActive ? stopCamera : startCamera}
                className="min-h-[44px] px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Camera className="h-4 w-4" />
                {cameraActive ? 'Stop' : 'Camera'}
              </button>
            </div>
          </div>

          {cameraActive && (
            <div className="relative aspect-video rounded-lg overflow-hidden bg-slate-950 border border-slate-800">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-6 border-2 border-emerald-400/80 rounded-lg" />
            </div>
          )}

          {cameraError && (
            <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 rounded-lg p-2.5">
              {cameraError}
            </p>
          )}

          {/* Quick Sample Barcodes for Floor Demo */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400">Sample scans:</span>
            {['YRN-B201', 'ROL-5002', 'ROL-5005', 'DYB-903'].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setCode(sample)}
                className="min-h-[34px] px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs text-slate-700 dark:text-slate-200 hover:border-emerald-500 cursor-pointer"
              >
                {sample}
              </button>
            ))}
          </div>

          {/* Match Result */}
          {q && (matchedYarn || matchedRoll || matchedDye) ? (
            <div className="rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 p-4 space-y-2">
              {matchedYarn && yarnItem && (
                <>
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-sm text-emerald-800 dark:text-emerald-300">
                      {matchedYarn.batchBarcode} · Yarn Batch
                    </span>
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Rack {matchedYarn.rackLocation}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {yarnItem.count} {yarnItem.yarnType} ({yarnItem.composition})
                  </div>
                  <div className="text-xs font-mono text-slate-600 dark:text-slate-300">
                    Lot {matchedYarn.lotNo} · {matchedYarn.netWeightKg} kg ({matchedYarn.remainingCones} cones)
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onJumpToRecord('yarn', matchedYarn.id);
                      onClose();
                    }}
                    className="mt-2 min-h-[44px] w-full rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Open Yarn Batch in Inventory
                  </button>
                </>
              )}

              {matchedRoll && rollFabric && (
                <>
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-sm text-emerald-800 dark:text-emerald-300">
                      {matchedRoll.rollBarcode} · Fabric Roll
                    </span>
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Rack {matchedRoll.rackLocation}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <span
                      className="h-3.5 w-3.5 rounded-sm border border-slate-500"
                      style={{ backgroundColor: matchedRoll.shadeHex }}
                    />
                    {rollFabric.name} — {matchedRoll.colorName}
                  </div>
                  <div className="text-xs font-mono text-slate-600 dark:text-slate-300">
                    Dye Lot {matchedRoll.dyeLot} · Remaining {matchedRoll.remainingQty} {matchedRoll.unit}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onJumpToRecord('fabric', matchedRoll.id);
                      onClose();
                    }}
                    className="mt-2 min-h-[44px] w-full rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Open Roll for Cutting / Dispatch
                  </button>
                </>
              )}

              {matchedDye && dyeFabric && (
                <>
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-sm text-emerald-800 dark:text-emerald-300">
                      {matchedDye.batchCode} · Dye Batch
                    </span>
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {matchedDye.currentStage}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {dyeFabric.name} · {matchedDye.targetShade}
                  </div>
                  <div className="text-xs font-mono text-slate-600 dark:text-slate-300">
                    Lab Dip {matchedDye.labDipRef} · Shrinkage {matchedDye.shrinkagePct}% · QC {matchedDye.qcStatus}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onJumpToRecord('dye', matchedDye.id);
                      onClose();
                    }}
                    className="mt-2 min-h-[44px] w-full rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Open Batch in Dyeing Pipeline
                  </button>
                </>
              )}
            </div>
          ) : q ? (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 text-xs text-slate-500 dark:text-slate-400">
              No matching Yarn Batch, Fabric Roll, or Dye Batch found for &ldquo;{code}&rdquo;.
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
