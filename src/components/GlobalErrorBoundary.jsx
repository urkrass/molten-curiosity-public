import React from 'react';
import * as Sentry from '@sentry/react';

export class GlobalErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }

    componentDidCatch(error, errorInfo) {
        console.error("GlobalErrorBoundary caught an error:", error, errorInfo);
        Sentry.captureException(error, { extra: errorInfo });
        // Force a WebGL context loss recovery if possible/needed, or just log it.
        if (error && error.message && error.message.includes('Context Lost')) {
            console.warn("Attempting to handle WebGL Context Loss via hard reload suggestion.");
        }
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50 text-center p-4">
                    <div className="bg-white p-8 rounded-xl shadow-lg border border-gray-200 max-w-md w-full">
                        <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
                            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><line x1="12" x2="12" y1="8" y2="12" /><line x1="12" x2="12.01" y1="16" y2="16" /></svg>
                        </div>
                        <h1 className="text-2xl font-bold text-gray-900 mb-2">Something went wrong</h1>
                        <p className="text-gray-600 mb-6">
                            The application encountered a critical error. This is likely due to a graphics issue.
                            Please try refreshing the page.
                        </p>
                        <p className="text-xs text-red-500 bg-red-50 p-2 rounded mb-6 font-mono overflow-auto max-h-32 text-left">
                            {this.state.error && this.state.error.toString()}
                        </p>
                        <button
                            onClick={() => window.location.reload()}
                            className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg transition-colors"
                        >
                            Refresh Page
                        </button>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}
