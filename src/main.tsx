import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { UserAuthProvider } from './contexts/UserAuthContext';
import 'leaflet/dist/leaflet.css';
import './index.css';

// Tier 1 Google Maps Platform Demo Key Quota & Auth Failure Listeners
if (typeof window !== 'undefined') {
  (window as any).gm_authFailure = () => {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  };
  const origConsoleError = console.error;
  console.error = (...args: unknown[]) => {
    origConsoleError.apply(console, args);
    const msg = args.map((a) => String(a)).join(' ');
    if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  };
}


interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error.'
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('LankaBus Go UI Error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] bg-[#042422] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl bg-[#063A35] border border-white/20 p-6 text-center space-y-4 shadow-2xl">
            <h1 className="text-xl font-extrabold text-[#2EE59D]">LankaBus Go</h1>
            <p className="text-sm text-teal-100/90">
              Something went wrong while displaying this screen.
            </p>
            <p className="text-xs font-mono text-rose-300 bg-black/25 p-3 rounded-xl break-words">
              {this.state.errorMessage}
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2EE59D] text-[#042422] font-extrabold text-xs"
              >
                Reload App
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.removeItem('lankabus_pdf_only_db_v2');
                  } catch {
                    // ignore
                  }
                  window.location.reload();
                }}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white font-bold text-xs"
              >
                Reset Local Cache
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

(window as any).__lankabusMounted = true;

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <UserAuthProvider>
      <App />
    </UserAuthProvider>
  </AppErrorBoundary>
);
