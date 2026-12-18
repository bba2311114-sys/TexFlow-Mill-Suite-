import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Printer, X } from 'lucide-react';

export interface PrintableLabelData {
  kind: 'yarn' | 'fabric' | 'dye_job';
  code: string;
  title: string;
  subtitle: string;
  lotOrDyeLot: string;
  colorName?: string;
  shadeHex?: string;
  qtyText: string;
  rackLocation: string;
  extraMeta?: string;
}

interface ThermalLabelModalProps {
  label: PrintableLabelData | null;
  onClose: () => void;
}

export function ThermalLabelModal({ label, onClose }: ThermalLabelModalProps) {
  const [qrUrl, setQrUrl] = useState<string>('');

  useEffect(() => {
    if (!label) return;
    let active = true;
    QRCode.toDataURL(
      JSON.stringify({
        code: label.code,
        lot: label.lotOrDyeLot,
        rack: label.rackLocation,
      }),
      { width: 160, margin: 1 }
    )
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [label]);

  if (!label) return null;

  // Deterministic pseudo-barcode bars from code string
  const bars = label.code.split('').flatMap((ch, idx) => {
    const n = ch.charCodeAt(0);
    return [
      { w: (n % 3) + 1, dark: true, key: `${idx}-a` },
      { w: ((n >> 2) % 2) + 1, dark: false, key: `${idx}-b` },
      { w: ((n >> 4) % 3) + 1, dark: true, key: `${idx}-c` },
      { w: 1, dark: false, key: `${idx}-d` },
    ];
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="no-print flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
            {label.kind === 'dye_job'
              ? 'Printable Dyeing Job Card'
              : 'Thermal QR / Barcode Label (4" × 2")'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close label preview"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Printable Label Surface */}
        <div className="p-5 bg-slate-100 dark:bg-slate-950 flex justify-center">
          <div className="w-full max-w-[420px] rounded-lg border-2 border-slate-900 bg-white text-slate-950 p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3 border-b-2 border-slate-900 pb-2.5">
              <div className="min-w-0">
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  TexFlow Mill & Dye-House
                </div>
                <div className="font-display font-extrabold text-lg leading-tight truncate">
                  {label.title}
                </div>
                <div className="text-xs font-medium text-slate-700 truncate">
                  {label.subtitle}
                </div>
              </div>
              {qrUrl && (
                <img
                  src={qrUrl}
                  alt={`QR code for ${label.code}`}
                  className="h-20 w-20 shrink-0 border border-slate-300"
                />
              )}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              <div>
                <span className="text-slate-500 block text-[10px] uppercase font-bold">
                  Barcode / ID
                </span>
                <span className="font-mono font-bold text-sm">{label.code}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] uppercase font-bold">
                  Lot / Dye Lot
                </span>
                <span className="font-mono font-bold text-sm">{label.lotOrDyeLot}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] uppercase font-bold">
                  Net Qty / Weight
                </span>
                <span className="font-mono font-bold text-sm">{label.qtyText}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] uppercase font-bold">
                  Rack / Bin
                </span>
                <span className="font-mono font-bold text-sm">{label.rackLocation}</span>
              </div>
            </div>

            {label.colorName && (
              <div className="mt-2.5 flex items-center gap-2 border-t border-slate-200 pt-2 text-xs">
                {label.shadeHex && (
                  <span
                    className="h-4 w-4 rounded-sm border border-slate-800 shrink-0"
                    style={{ backgroundColor: label.shadeHex }}
                  />
                )}
                <span className="font-semibold">Shade: {label.colorName}</span>
                {label.shadeHex && (
                  <span className="font-mono text-slate-500">{label.shadeHex}</span>
                )}
              </div>
            )}

            {label.extraMeta && (
              <div className="mt-1.5 text-[11px] text-slate-600">{label.extraMeta}</div>
            )}

            {/* Linear Barcode Strip */}
            <div className="mt-3 pt-2 border-t border-slate-300 flex flex-col items-center">
              <div className="flex items-stretch h-9 w-full justify-center overflow-hidden">
                {bars.map((b) => (
                  <span
                    key={b.key}
                    style={{ width: `${b.w * 2}px` }}
                    className={b.dark ? 'bg-slate-950' : 'bg-white'}
                  />
                ))}
              </div>
              <span className="mt-1 font-mono text-[11px] tracking-[0.2em] font-bold">
                {label.code}
              </span>
            </div>
          </div>
        </div>

        <div className="no-print flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            Print Label / Job Card
          </button>
        </div>
      </div>
    </div>
  );
}
