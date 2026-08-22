import { Component } from "react";

export default class ErrorBoundary extends Component<
  { children: React.ReactNode; fallback?: React.ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("❌ React rendering error:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback || (
        <div className="p-8 max-w-xl mx-auto mt-10 bg-red-50 border border-red-200 rounded-2xl">
          <h2 className="text-lg font-bold text-red-800 mb-2">Something went wrong</h2>
          <pre className="text-xs text-red-700 bg-red-100 p-4 rounded-xl overflow-auto max-h-60 font-mono">
            {this.state.error?.message}
          </pre>
        </div>
      );
    }
    return this.props.children;
  }
}
