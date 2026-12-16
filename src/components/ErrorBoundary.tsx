import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Ocorreu um erro inesperado na aplicação.',
    };
  }

  override componentDidCatch(error: Error) {
    console.error('MARÉA ErrorBoundary:', error);
    const msg = error?.message || '';
    const isChunkError =
      msg.includes('Failed to fetch dynamically imported module') ||
      msg.includes('Loading chunk') ||
      msg.includes('Importing a module script failed');
    if (isChunkError && typeof window !== 'undefined') {
      const guardKey = 'soul_marea_chunk_reload_once';
      if (!sessionStorage.getItem(guardKey)) {
        sessionStorage.setItem(guardKey, '1');
        window.location.reload();
      }
    }
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8F5] text-[#1F2328] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-3xl border border-black/10 p-8 text-center">
            <p className="text-xs tracking-[0.25em] uppercase text-[#009BA8] mb-3">
              MARÉA
            </p>
            <h1 className="font-display text-3xl mb-3">Algo precisa de atenção</h1>
            <p className="text-sm text-[#5C6168] mb-6 leading-relaxed">
              Não foi possível carregar esta visualização. Tente recarregar a página ou retornar à loja.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  window.location.reload();
                }}
                className="btn-luxury px-5 py-3 border border-[#1F2328] text-[#1F2328] text-xs tracking-[0.2em] uppercase hover:bg-[#EFE6DD] transition-colors"
              >
                Recarregar Página
              </button>
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  window.location.href = '/';
                }}
                className="btn-luxury px-6 py-3 bg-[#1F2328] text-white text-xs tracking-[0.2em] uppercase hover:bg-[#009BA8] transition-colors"
              >
                Voltar à Loja
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
