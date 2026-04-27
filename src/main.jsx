import React from 'react'
import ReactDOM from 'react-dom/client'
import { NextUIProvider } from "@nextui-org/react";
import * as Sentry from '@sentry/react';
import App from './App.jsx'
import './index.css'
import './i18n';

import { QueryClient, QueryClientProvider, QueryCache, MutationCache } from '@tanstack/react-query';

import { GlobalErrorBoundary } from './components/GlobalErrorBoundary';

import { ToastProvider } from './context/ToastContext';

const sentryDsn = import.meta.env.VITE_SENTRY_DSN;

if (sentryDsn) {
    Sentry.init({
        dsn: sentryDsn,
        tracesSampleRate: 0.2
    });
}

const queryClient = new QueryClient({
    queryCache: new QueryCache({
        onError: (error, query) => {
            if (sentryDsn) {
                Sentry.captureException(error, {
                    tags: { source: 'react-query' },
                    extra: { queryKey: query.queryKey }
                });
            }
        }
    }),
    mutationCache: new MutationCache({
        onError: (error, _variables, _context, mutation) => {
            if (sentryDsn) {
                Sentry.captureException(error, {
                    tags: { source: 'react-query' },
                    extra: { mutationKey: mutation?.options?.mutationKey }
                });
            }
        }
    })
});

ReactDOM.createRoot(document.getElementById('root')).render(
    <GlobalErrorBoundary>
        <QueryClientProvider client={queryClient}>
            <NextUIProvider>
                <ToastProvider>
                    <App />
                </ToastProvider>
            </NextUIProvider>
        </QueryClientProvider>
    </GlobalErrorBoundary>
)
