import React, { useState } from 'react';
import { Download, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'settings';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'settings' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (!isInstallable && !isIOS && variant === 'sidebar') {
    return null;
  }

  return (
    <>
      {isInstallable ? (
        <button
          type="button"
          onClick={() => void install()}
          className={
            variant === 'sidebar'
              ? 'w-full min-h-[42px] flex items-center justify-center gap-2 rounded-xl border border-[#FACC15]/30 bg-[#FACC15]/10 px-3 py-2 text-xs font-semibold text-[#FACC15] hover:bg-[#FACC15]/20 transition-colors whitespace-nowrap shrink-0'
              : 'min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-[#FACC15] text-[#0A0A0C] px-4 py-2.5 text-sm font-semibold hover:bg-[#EAB308] transition-colors whitespace-nowrap shrink-0'
          }
        >
          <Download className="w-4 h-4 shrink-0" />
          Instalar aplicativo
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'sidebar'
              ? 'w-full min-h-[42px] flex items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.03] px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.07] transition-colors whitespace-nowrap shrink-0'
              : 'min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-[#FACC15]/35 bg-[#FACC15]/10 text-[#FACC15] px-4 py-2.5 text-sm font-semibold hover:bg-[#FACC15]/20 transition-colors whitespace-nowrap shrink-0'
          }
        >
          <Download className="w-4 h-4 shrink-0" />
          Instalar no iPhone
        </button>
      )}

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-[#111114] border border-white/[0.1] p-6 pb-safe space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-display font-bold text-white">Instalar no iPhone</h3>
                <p className="text-xs text-zinc-400 mt-1">
                  Use o Safari para adicionar o Roma Capital à tela inicial.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Fechar"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.06]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm text-zinc-200">
              <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.04]">
                <Share className="w-5 h-5 text-[#FACC15] shrink-0" />
                <span>
                  1. Toque no botão <strong className="text-white">Compartilhar</strong> na barra do Safari.
                </span>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.04]">
                <PlusSquare className="w-5 h-5 text-[#FACC15] shrink-0" />
                <span>
                  2. Role para baixo e toque em <strong className="text-white">Adicionar à Tela de Início</strong>.
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#FACC15] text-[#0A0A0C] text-sm font-semibold hover:bg-[#EAB308] transition-colors"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
};
