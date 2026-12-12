import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorText: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorText: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorText: error?.message || 'حدث خطأ غير متوقع في التطبيق.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'حدث خطأ أثناء المزامنة مع السحابة. يمكنك إعادة المحاولة.';
      try {
        const parsed = JSON.parse(this.state.errorText) as { error?: string };
        if (parsed?.error?.includes('Quota exceeded')) {
          friendly = 'تم الوصول للحد اليومي المجاني لقاعدة البيانات السحابية. ستتجدد الحصة غداً.';
        } else if (parsed?.error) {
          friendly = `تعذرت العملية السحابية: ${parsed.error}`;
        }
      } catch {
        // non-JSON error message
      }
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060a12] p-6 text-center text-white">
          <div className="max-w-md rounded-2xl border border-rose-400/35 bg-[#0d1526] p-6 space-y-4">
            <h2 className="text-lg font-black text-rose-300">تنبيه المزامنة السحابية</h2>
            <p className="text-xs leading-relaxed text-slate-300">{friendly}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorText: '' })}
              className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-black cursor-pointer"
            >
              متابعة اللعب
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
