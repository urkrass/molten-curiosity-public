import React from 'react';
import BlazerBody from '@opeepsfun/open-peeps/build/body/standing/BlazerColorPants';
import RestingBody from '@opeepsfun/open-peeps/build/body/standing/RestingColorPants';
import BangsTwo from '@opeepsfun/open-peeps/build/head/BangsTwo';
import Calm from '@opeepsfun/open-peeps/build/face/Calm';

// --- Geometry Constants ---
// Body Canvas: 1645 x 2600 (ViewBox width 1645)
// Body Neck Point: (822, 100)
// Head Canvas: 523 x 567
// Head Neck Point (Chin): (261, 500) approx.

// Scale Calculation:
// Standard Human Head ~ 1/7 total height.
// Body Height 2600. Head should be ~370.
// Head Original Height 567.
// Target Scale = 370 / 567 = 0.65.
// Open Peeps are stylized, so let's go with 0.85 for "Cute but not Bobblehead".
const SCALE = 0.85;

// Translation Calculation:
// Target X (Body Center) = 822.
// Head Center X = 261.
// Offset X = 822 - (261 * SCALE) = 822 - 222 = 600.
// Target Y (Body Neck) = 190 (Moved down slightly to sink it).
// Head Chin Y = 500.
// Offset Y = 190 - (500 * SCALE) = 190 - 425 = -235.

const TRANSFORM = `translate(600, -235) scale(${SCALE})`;

// PPE Coordinates (for Scale 0.85 Body context)
// Hands: Y ~ 1380.
// Left Hand X: ~260. Right Hand X: ~1380.
const GLOVE_SCALE = 4.0;
const GLOVE_Y = 1320;

// Eyes:
// Head Top is at Y = -235.
// Eyes (Effigy Y=366) -> Transformed Y = 366 * 0.85 - 235 = 311 - 235 = 76.
// So Eyes are at Y = 76.
const EYE_Y = 76;
const HEAD_CENTER_X = 822;


// --- Embedded SVGs ---
const GloveSVG = ({ color, flip, x, y }) => (
    <g transform={`translate(${x}, ${y}) scale(${GLOVE_SCALE})`}>
        <g transform={flip ? 'scale(-1, 1)' : 'none'}>
            <g transform="translate(-25, 10)">
                <rect x="12" y="0" width="26" height="55" rx="13" fill={color} stroke="#000" strokeWidth="2" />
                <ellipse cx="10" cy="25" rx="7" ry="12" fill={color} stroke="#000" strokeWidth="2" transform="rotate(-25 10 25)" />
            </g>
            <rect x="-11" y="60" width="22" height="15" rx="2" fill={color} stroke="#000" strokeWidth="2" />
        </g>
    </g>
);

const GogglesSVG = ({ x, y, type }) => (
    <g transform={`translate(${x}, ${y}) scale(3.0)`}>
        <g transform="translate(-50, -20)">
            <path d="M 5 15 Q 25 10 45 15 Q 50 15 55 15 Q 75 10 95 15 L 90 30 Q 75 35 55 32 Q 50 32 45 32 Q 25 35 10 30 Z"
                fill={type === 'splash' ? "rgba(165, 243, 252, 0.9)" : "rgba(165, 243, 252, 0.6)"}
                stroke="#374151" strokeWidth="3" />
            <path d="M 0 18 L 5 15" stroke="#374151" strokeWidth="3" />
            <path d="M 100 18 L 95 15" stroke="#374151" strokeWidth="3" />
            {type === 'splash' && <path d="M 10 30 Q 50 40 90 30" fill="none" stroke="#374151" strokeWidth="2" strokeDasharray="4 2" />}
        </g>
    </g>
);

// --- The "Static" Components ---

export const AvatarCasual = () => (
    <svg viewBox="0 -300 1645 2800" className="w-full h-full">
        <g id="Body"><RestingBody skinColor="#E0A38B" topColor="#4F46E5" outlineColor="#000" /></g>
        <g id="Head" transform={TRANSFORM}>
            <BangsTwo skinColor="#E0A38B" hairColor="#1a1a1a" outlineColor="#000" />
            <g transform="translate(190, 175)"><Calm skinColor="#E0A38B" outlineColor="#000" /></g>
        </g>
    </svg>
);

export const AvatarLabCoat = () => (
    <svg viewBox="0 -300 1645 2800" className="w-full h-full">
        <g id="Body"><BlazerBody skinColor="#E0A38B" jacketColor="#FFFFFF" pantsColor="#1E293B" shoesColor="#94A3B8" outlineColor="#000" /></g>
        <g id="Head" transform={TRANSFORM}>
            <BangsTwo skinColor="#E0A38B" hairColor="#1a1a1a" outlineColor="#000" />
            <g transform="translate(190, 175)"><Calm skinColor="#E0A38B" outlineColor="#000" /></g>
        </g>
    </svg>
);

export const AvatarPPE = () => (
    <svg viewBox="0 -300 1645 2800" className="w-full h-full">
        <g id="Body"><BlazerBody skinColor="#E0A38B" jacketColor="#FFFFFF" pantsColor="#1E293B" shoesColor="#334155" outlineColor="#000" /></g>
        <g id="Head" transform={TRANSFORM}>
            <BangsTwo skinColor="#E0A38B" hairColor="#1a1a1a" outlineColor="#000" />
            <g transform="translate(190, 175)"><Calm skinColor="#E0A38B" outlineColor="#000" /></g>
        </g>
        <GloveSVG x={260} y={GLOVE_Y} color="#60A5FA" flip={true} />
        <GloveSVG x={1380} y={GLOVE_Y} color="#60A5FA" flip={false} />
    </svg>
);

export const AvatarFull = () => (
    <svg viewBox="0 -300 1645 2800" className="w-full h-full">
        <g id="Body"><BlazerBody skinColor="#E0A38B" jacketColor="#FFFFFF" pantsColor="#1E293B" shoesColor="#334155" outlineColor="#000" /></g>
        <g id="Head" transform={TRANSFORM}>
            <BangsTwo skinColor="#E0A38B" hairColor="#1a1a1a" outlineColor="#000" />
            <g transform="translate(190, 175)"><Calm skinColor="#E0A38B" outlineColor="#000" /></g>
        </g>
        <GloveSVG x={260} y={GLOVE_Y} color="#60A5FA" flip={true} />
        <GloveSVG x={1380} y={GLOVE_Y} color="#60A5FA" flip={false} />
        <GogglesSVG x={HEAD_CENTER_X} y={EYE_Y} type="safety" />
    </svg>
);
