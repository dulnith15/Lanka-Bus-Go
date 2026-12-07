import React, { useState } from 'react';
import { X, Copy, Check, QrCode, ExternalLink, Smartphone } from 'lucide-react';

interface ShareModalProps {
  language: 'si' | 'en';
  onClose: () => void;
}

export function ShareModal({ language, onClose }: ShareModalProps) {
  const [copiedShare, setCopiedShare] = useState(false);
  const [copiedDev, setCopiedDev] = useState(false);

  const sharedUrl = 'https://ais-pre-y7ydgwkkmtgdp4ypnh5vxb-14104353656.asia-northeast1.run.app';
  const devUrl = 'https://ais-dev-y7ydgwkkmtgdp4ypnh5vxb-14104353656.asia-northeast1.run.app';

  // QR code image URL for scanning
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(sharedUrl)}`;
  const devQrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(devUrl)}`;

  const [activeUrlType, setActiveUrlType] = useState<'shared' | 'dev'>('shared');

  const currentUrl = activeUrlType === 'shared' ? sharedUrl : devUrl;
  const currentQr = activeUrlType === 'shared' ? qrCodeUrl : devQrCodeUrl;

  const handleCopy = (url: string, isShare: boolean) => {
    navigator.clipboard.writeText(url);
    if (isShare) {
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    } else {
      setCopiedDev(true);
      setTimeout(() => setCopiedDev(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#050806]/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-white dark:bg-[#0B110E] rounded-2xl shadow-2xl border border-slate-200 dark:border-[#1B2B21] p-6 flex flex-col items-center text-center">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-lg bg-slate-100 dark:bg-[#111A15] text-slate-500 dark:text-[#8FA899] hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Icon & Title */}
        <div className="w-12 h-12 rounded-2xl bg-emerald-600/10 dark:bg-[#00E676]/15 text-emerald-600 dark:text-[#00E676] flex items-center justify-center mb-3">
          <QrCode className="w-6 h-6" />
        </div>

        <h3 className="text-lg font-extrabold text-slate-900 dark:text-[#F2F7F4]">
          {language === 'si' ? 'යෙදුම විවෘත කිරීම සහ QR කේතය' : 'App Access & QR Code'}
        </h3>
        <p className="text-xs text-slate-500 dark:text-[#8FA899] mt-1 max-w-xs">
          {language === 'si'
            ? 'ඔබගේ ජංගම දුරකථනයෙන් මෙම QR කේතය ස්කෑන් කර යෙදුමට පිවිසෙන්න.'
            : 'Scan with your smartphone camera to open the application instantly.'}
        </p>

        {/* URL Type Switcher */}
        <div className="mt-4 flex p-1 bg-slate-100 dark:bg-[#111A15] border border-transparent dark:border-[#1B2B21] rounded-xl text-xs font-semibold w-full">
          <button
            type="button"
            onClick={() => setActiveUrlType('shared')}
            className={`flex-1 py-1.5 rounded-lg transition-colors ${
              activeUrlType === 'shared'
                ? 'bg-white dark:bg-[#00E676] text-emerald-700 dark:text-[#04140A] font-bold shadow-xs'
                : 'text-slate-500 dark:text-[#8FA899]'
            }`}
          >
            Public Share App
          </button>
          <button
            type="button"
            onClick={() => setActiveUrlType('dev')}
            className={`flex-1 py-1.5 rounded-lg transition-colors ${
              activeUrlType === 'dev'
                ? 'bg-white dark:bg-[#00E676] text-emerald-700 dark:text-[#04140A] font-bold shadow-xs'
                : 'text-slate-500 dark:text-[#8FA899]'
            }`}
          >
            Direct Dev App
          </button>
        </div>

        {/* QR Code Container */}
        <div className="mt-4 p-4 bg-white rounded-2xl border-2 border-slate-200 dark:border-[#00E676]/40 shadow-md flex flex-col items-center">
          <img
            src={currentQr}
            alt="App QR Code"
            className="w-48 h-48 rounded-lg"
          />
          <div className="mt-2 flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
            <Smartphone className="w-3.5 h-3.5 text-emerald-600" />
            <span>Scan with Camera / Google Lens</span>
          </div>
        </div>

        {/* URL Box & Copy */}
        <div className="mt-4 w-full">
          <div className="flex items-center gap-2 p-2 bg-slate-50 dark:bg-[#111A15] rounded-xl border border-slate-200 dark:border-[#1E3126]">
            <span className="text-[11px] font-mono text-slate-700 dark:text-[#C5D8CD] truncate flex-1 text-left px-1">
              {currentUrl}
            </span>
            <button
              type="button"
              onClick={() => handleCopy(currentUrl, activeUrlType === 'shared')}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 dark:bg-[#00E676] hover:bg-emerald-700 dark:hover:bg-[#33EB91] text-white dark:text-[#04140A] text-xs font-extrabold flex items-center gap-1 shrink-0 transition-colors"
            >
              {(activeUrlType === 'shared' ? copiedShare : copiedDev) ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Direct Link button */}
        <a
          href={currentUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 w-full py-2.5 rounded-xl bg-emerald-600 dark:bg-[#00E676] hover:bg-emerald-700 dark:hover:bg-[#33EB91] text-white dark:text-[#04140A] text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors shadow-xs"
        >
          <span>{language === 'si' ? 'නව ටැබ් එකකින් විවෘත කරන්න' : 'Open in New Browser Tab'}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>

        {/* Helpful Account Note */}
        <div className="mt-3 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-800 dark:text-[#8FA899] text-left leading-relaxed">
          <strong className="text-emerald-700 dark:text-[#00E676]">{language === 'si' ? 'සැලකිය යුතුයි:' : 'Access Note:'}</strong>{' '}
          {language === 'si'
            ? 'මෙම Cloud Run සබැඳිය විවෘත කිරීමට ඔබ අදාළ Google ගිණුමෙන් පිවිසිය යුතුය.'
            : 'Opening the hosted preview link requires signing in with the authorized Google account.'}
        </div>
      </div>
    </div>
  );
}
