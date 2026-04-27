import React from "react";
import { motion } from "framer-motion";

export const BackgroundBeams = () => {
    return (
        <div className="absolute inset-0 z-0 overflow-hidden bg-slate-950 flex flex-col items-center justify-center">
            <div className="absolute inset-0 bg-[linear-gradient(to_right,#4f4f4f2e_1px,transparent_1px),linear-gradient(to_bottom,#4f4f4f2e_1px,transparent_1px)] bg-[size:14px_24px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)]"></div>
            {/* Ambient glow */}
            <div className="absolute left-0 right-0 top-0 -z-10 m-auto h-[310px] w-[310px] rounded-full bg-indigo-500 opacity-20 blur-[100px]"></div>

            <div className="absolute inset-0 overflow-hidden">
                <motion.div
                    initial={{ opacity: 0.5, y: -100, x: -100 }}
                    animate={{
                        y: [0, -20, 0],
                        x: [0, 10, 0],
                        opacity: [0.3, 0.5, 0.3]
                    }}
                    transition={{
                        duration: 5,
                        repeat: Infinity,
                        repeatType: "reverse"
                    }}
                    className="absolute top-[20%] left-[20%] w-72 h-72 bg-purple-500/30 rounded-full blur-3xl"
                />
                <motion.div
                    initial={{ opacity: 0.5, y: 100, x: 100 }}
                    animate={{
                        y: [0, 30, 0],
                        x: [0, -20, 0],
                        opacity: [0.3, 0.6, 0.3]
                    }}
                    transition={{
                        duration: 7,
                        repeat: Infinity,
                        repeatType: "reverse"
                    }}
                    className="absolute bottom-[20%] right-[20%] w-96 h-96 bg-indigo-500/30 rounded-full blur-3xl"
                />
            </div>
        </div>
    );
};
