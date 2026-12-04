import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'Ocorreu um erro inesperado.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Erro capturado pelo ErrorBoundary:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.href = '/';
  };

  public render() {
    if (this.state.hasError) {
      let friendly = 'Não foi possível concluir esta operação no momento.';
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.error) {
          friendly = parsed.error.includes('permissions')
            ? 'Permissão insuficiente para acessar ou modificar este recurso.'
            : parsed.error;
        }
      } catch {
        friendly = this.state.errorMessage || friendly;
      }

      return (
        <div className="min-h-screen bg-[#F7F9F8] flex items-center justify-center px-4">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 text-center shadow-sm">
            <div className="w-12 h-12 rounded-xl bg-orange-50 text-[#EA580C] flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-lg font-bold text-[#111C18] mb-2">
              Algo interrompeu o carregamento
            </h1>
            <p className="text-sm text-slate-600 mb-6">{friendly}</p>
            <button
              onClick={this.handleReset}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A3D2E] text-white text-sm font-semibold hover:bg-[#06281E] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Voltar para o início
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
