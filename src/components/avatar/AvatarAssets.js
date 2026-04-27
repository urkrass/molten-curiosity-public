export const SKIN_TONES = {
    warm: "#F5D0B5",
    warmShadow: "#E8B99B",
};

export const HAIR_COLORS = {
    brown: "#4A3B32",
    black: "#1A1A1A",
    blonde: "#F0E68C",
};

export const CLOTHING_COLORS = {
    labCoat: { base: "#FFFFFF", shadow: "#F1F5F9", stroke: "#E2E8F0" },
    scrubs: { base: "#3B82F6", shadow: "#2563EB" },
    trousers: { base: "#1E293B", shadow: "#0F172A" },
    shoes: { base: "#111827", detail: "#374151" },
    gloves: { nitrile: "#60A5FA", heat: "#F97316", latex: "#FEF3C7" },
};

export const BODY_PATHS = {
    // Legs: Integrated shape (no gaps)
    legs: {
        // Tapered trousers
        base: "M 92 230 Q 88 300 92 370 L 110 370 Q 112 300 115 230 L 125 230 Q 128 300 130 370 L 148 370 Q 152 300 148 230 Z",
        shoes: {
            left: "M 90 370 L 110 370 L 110 380 Q 110 385 105 385 L 85 385 Q 80 380 90 370 Z",
            right: "M 130 370 L 150 370 L 150 380 Q 150 385 155 385 L 135 385 Q 125 385 130 370 Z"
        }
    },
    // Torso: Rounded rectangular upper body
    torso: "M 82 85 Q 82 240 88 240 L 152 240 Q 158 240 158 85 Q 158 75 120 75 Q 82 75 82 85 Z",

    // Neck: Connects Torso and Head
    neck: "M 105 70 L 135 70 L 135 85 L 105 85 Z",

    // Head: Organic Soft Oval
    head: "M 95 35 Q 95 75 120 75 Q 145 75 145 35 Q 145 5 120 5 Q 95 5 95 35 Z",

    // Arms: Hanging naturally with slight curve
    // Left Arm
    armLeft: "M 82 88 Q 50 100 55 150 L 68 150 Q 65 105 82 88 Z",
    forearmLeft: "M 55 150 L 52 200 L 65 200 L 68 150 Z", // Straight forearm
    handLeft: "M 52 200 Q 50 220 58 220 Q 66 220 65 200 Z", // Rounded hand

    // Right Arm (Symmetric)
    armRight: "M 158 88 Q 190 100 185 150 L 172 150 Q 175 105 158 88 Z",
    forearmRight: "M 185 150 L 188 200 L 175 200 L 172 150 Z",
    handRight: "M 188 200 Q 190 220 182 220 Q 174 220 175 200 Z",
};

export const CLOTHING_PATHS = {
    labCoat: {
        // Main Body: Drapes over torso
        back: "M 78 85 L 162 85 L 160 310 Q 160 320 155 320 L 85 320 Q 80 320 80 310 L 78 85 Z",
        // Side Panels
        leftPanel: "M 82 85 L 120 240 L 95 240 L 78 320 L 82 85 Z",
        rightPanel: "M 158 85 L 120 240 L 145 240 L 162 320 L 158 85 Z",
        // Lapels
        leftLapel: "M 120 85 L 105 125 L 120 200 L 120 85 Z",
        rightLapel: "M 120 85 L 135 125 L 120 200 L 120 85 Z",
        // Collar
        collar: "M 105 80 L 85 90 L 105 100 L 120 80 L 135 100 L 155 90 L 135 80 Z"
    },
    // Modern Short Hair
    hairShort: "M 93 30 Q 93 0 120 0 Q 147 0 147 30 Q 147 45 142 40 Q 135 25 120 25 Q 105 25 98 40 Q 93 45 93 30 Z",
};

export const ACCESSORY_PATHS = {
    // Face Shield (Curved)
    faceShield: "M 90 25 Q 120 15 150 25 L 150 85 Q 120 95 90 85 Z",
    // Goggles (Rounded Rects)
    safetyGoggles: "M 95 45 Q 108 45 120 45 Q 132 45 145 45 L 142 55 Q 132 60 120 58 Q 108 60 98 55 Z",
    // Simple Mask
    mask: "M 95 55 Q 120 50 145 55 L 140 75 Q 120 85 100 75 Z",
};
