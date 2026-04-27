import React from 'react';
import { motion } from 'framer-motion';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs) {
    return twMerge(clsx(inputs));
}

const BASE_TRANSITION = {
    repeat: Infinity,
    ease: 'linear',
};

const BASE_ITEM_VARIANTS = {
    hidden: {
        opacity: 1,
    },
    visible: {
        opacity: 1,
    },
};

export function SpinningText({
    children,
    duration = 10,
    style,
    className,
    reverse = false,
    fontSize = 1,
    radius = 5,
    transition,
    variants,
}) {
    const letters = children.split('');
    const totalLetters = letters.length;

    const finalTransition = {
        ...BASE_TRANSITION,
        ...transition,
        duration: transition?.duration || duration,
    };

    const containerVariants = {
        visible: { rotate: reverse ? -360 : 360 },
    };

    return (
        <motion.div
            className={cn('relative', className)}
            style={{
                ...style,
                width: `${radius * 2}rem`,
                height: `${radius * 2}rem`,
                fontSize: `${fontSize}rem`,
            }}
            initial={{ rotate: 0 }}
            animate="visible"
            variants={{
                visible: {
                    rotate: reverse ? -360 : 360,
                    transition: finalTransition,
                },
            }}
        >
            {letters.map((letter, i) => (
                <motion.span
                    aria-hidden="true"
                    key={`${i}-${letter}`}
                    variants={variants?.item || BASE_ITEM_VARIANTS}
                    className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center font-bold"
                    style={{
                        transform: `rotate(${(i / totalLetters) * 360}deg) translateY(-${radius}rem)`,
                    }}
                >
                    {letter}
                </motion.span>
            ))}
            <span className="sr-only">{children}</span>
        </motion.div>
    );
}
