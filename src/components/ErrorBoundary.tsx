import { Component, ReactNode } from 'react';
import { motion } from 'framer-motion';
import { RefreshCw, AlertTriangle } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('[ErrorBoundary] Caught error:', error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', damping: 22, stiffness: 300 }}
          className="fixed inset-0 z-[9999] flex items-center justify-center p-6 bg-black/95 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', damping: 22, stiffness: 300 }}
            className="relative w-full max-w-md rounded-3xl bg-surface border border-rose-500/30 backdrop-blur-xl shadow-2xl overflow-hidden flex flex-col text-center"
          >
            <div className="px-8 py-8 text-center">
              <div className="w-16 h-16 rounded-full bg-rose-500/20 border border-rose-500/30 flex items-center justify-center mx-auto mb-6 backdrop-blur">
                <AlertTriangle className="w-8 h-8 text-rose-400" />
              </div>
              <h2 className="text-xl font-bold text-white mb-3">Something went wrong</h2>
              <p className="text-muted text-sm mb-6">
                An unexpected error occurred. Your session data is safe.
              </p>
              <div className="flex flex-col gap-3">
                <button
                  onClick={this.handleRetry}
                  className="px-6 py-3 rounded-xl bg-white text-ink-900 font-semibold text-sm uppercase tracking-wider shadow-[0_0_20px_rgba(255,255,255,0.25)] hover:shadow-[0_0_30px_rgba(255,255,255,0.4)] transition-all flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Try Again</span>
                </button>
                <button
                  onClick={this.handleReload}
                  className="px-6 py-3 rounded-xl bg-white/5 border border-white/10 text-white font-semibold text-sm uppercase tracking-wider hover:bg-white/10 hover:border-white/30 transition-all flex items-center justify-center gap-2"
                >
                  <span className="flex items-center gap-1">
                    Reload Page
                  </span>
                </button>
              </div>
              {process.env.NODE_ENV === 'development' && this.state.error && (
                <details className="mt-6 text-left">
                  <summary className="text-xs text-white/50 cursor-pointer">Error details</summary>
                  <pre className="mt-2 p-3 bg-ink-900 rounded text-[10px] text-rose-300 overflow-auto max-h-40">
                    {this.state.error.message}
                    {this.state.error.stack && '\n' + this.state.error.stack}
                  </pre>
                </details>
              )}
            </div>
          </motion.div>
        </motion.div>
      );
    }

    return this.props.children;
  }
}