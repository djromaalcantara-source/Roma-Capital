import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let message = 'Ocorreu um erro inesperado ao processar os dados.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed?.error) {
        if (String(parsed.error).includes('Quota exceeded')) {
          message = 'Cota diária do Firestore atingida. Ela será renovada automaticamente amanhã.';
        } else if (String(parsed.error).includes('permission')) {
          message = 'Permissão recusada ao acessar os dados. Verifique seu login e tente novamente.';
        } else {
          message = String(parsed.error);
        }
      }
    } catch {
      if (error.message) message = error.message;
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error) {
    console.error('Roma Capital ErrorBoundary:', error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-dvh bg-[#08080A] text-[#F4F4F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-[#111114] border border-white/[0.08] p-6 space-y-4">
          <div className="flex items-center gap-3 text-[#F59E0B]">
            <AlertTriangle className="w-6 h-6 shrink-0" />
            <h1 className="text-lg font-display font-bold text-white">Algo interrompeu o aplicativo</h1>
          </div>
          <p className="text-sm text-zinc-400 leading-relaxed">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-[#FACC15] text-[#0A0A0C] font-semibold text-sm hover:bg-[#EAB308] transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Recarregar aplicativo
          </button>
        </div>
      </div>
    );
  }
}
