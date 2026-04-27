import React from 'react';
import * as Sentry from '@sentry/react';

export class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null, errorInfo: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }

    componentDidCatch(error, errorInfo) {
        console.error("ErrorBoundary caught an error:", error, errorInfo);
        Sentry.captureException(error, { extra: errorInfo });
        this.setState({ errorInfo });
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="flex flex-col items-center justify-center h-full p-8 bg-red-50 border border-red-200 rounded-xl text-red-900 overflow-auto">
                    <h2 className="text-xl font-bold mb-2">3D View Error</h2>
                    <p className="text-sm mb-4 text-center">
                        Graphics context was lost or a crash occurred.
                    </p>
                    <button
                        onClick={() => window.location.reload()}
                        className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm font-medium transition-colors"
                    >
                        Reload Page
                    </button>
                    <pre className="text-xs mt-4 bg-white p-2 rounded border border-red-100 w-full overflow-hidden text-ellipsis">
                        {this.state.error && this.state.error.message}
                    </pre>
                </div>
            );
        }

        return this.props.children;
    }
}
