
import React from 'react';
import { motion } from 'framer-motion';
import { DottedSurface } from './DottedSurface';

export const SplashScreen = () => {
    return (
        <DottedSurface className="fixed inset-0 z-[9999] h-screen w-screen text-slate-900">
            <div className="absolute inset-0 flex items-center justify-center">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-10 left-1/2 size-full -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.1),transparent_50%)] blur-[30px]"
                />

                <motion.div
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.2, duration: 0.5 }}
                    className="text-center"
                >
                    <h1 className="font-mono text-4xl font-semibold tracking-wide text-black">Ambar</h1>
                    <p className="mt-2 text-xs font-medium tracking-[0.24em] uppercase text-black/70">Laboratory OS</p>
                </motion.div>
            </div>
        </DottedSurface>
    );
};
