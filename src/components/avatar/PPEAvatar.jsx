import React from 'react';
import {
    AvatarCasual,
    AvatarLabCoat,
    AvatarPPE,
    AvatarFull
} from './StaticAvatar';

export const PPEAvatar = ({ equipment = [], onChange }) => {
    // Helper to check if an item is equipped
    const hasItem = (regex) => equipment.some(e => e.match(regex));

    // Toggle logic remains same
    const toggleItem = (category, options) => {
        const currentItem = equipment.find(e => options.includes(e));
        let newEquipment = currentItem
            ? equipment.filter(e => e !== currentItem)
            : [...equipment];

        if (!currentItem) {
            newEquipment.push(options[0]);
        } else {
            const currentIndex = options.indexOf(currentItem);
            if (currentIndex < options.length - 1) {
                newEquipment.push(options[currentIndex + 1]);
            }
        }
        onChange(newEquipment);
    };

    const hasCoat = hasItem(/Lab Coat/i);
    const hasGoggles = hasItem(/Safety Goggles/i) || hasItem(/Splash Goggles/i) || hasItem(/Face Shield/i);
    const hasGloves = hasItem(/Gloves/i);
    const hasShoes = hasItem(/Closed-toe Shoes/i);

    // Determine which Static Asset to render
    // Logic:
    // 1. Full Protection (Coat + Gloves + Shoes + Eyes) -> AvatarFull
    // 2. Partial PPE (Coat + Gloves/Shoes) -> AvatarPPE
    // 3. Just Coat -> AvatarLabCoat
    // 4. No Coat -> AvatarCasual

    // Note: This matches the 4 discrete "States" user requested.
    // If user has Goggles but NO Coat? Standard lab rules usu req Coat first.
    // We will fallback: Goggles only -> Casual? Or should we overlay?
    // "Option B" implies discrete static images.
    // Let's create a best-fit map.

    let CurrentAvatar = AvatarCasual;
    if (hasCoat) {
        if (hasGoggles && hasGloves && hasShoes) {
            CurrentAvatar = AvatarFull;
        } else if (hasGloves || hasShoes) {
            // Intermediate state - let's show PPE version (Gloves visible)
            // Even if only Shoes, we show standard PPE look?
            // Or we just show Lab Coat if only Shoes?
            // Let's stick to strict:
            // If Goggles are missing, but Gloves present -> AvatarPPE
            CurrentAvatar = AvatarPPE;
        } else {
            CurrentAvatar = AvatarLabCoat;
        }
    } else {
        // No Coat -> Casual
        CurrentAvatar = AvatarCasual;
    }

    return (
        <div className="flex flex-col items-center select-none font-sans h-full">
            <div className="relative w-64 h-[440px] group">
                {/* Clickable Zones for Interaction */}
                <div className="absolute inset-0 z-10 flex flex-col">
                    <div
                        className="h-[20%] w-full cursor-pointer hover:bg-indigo-50/20 rounded-t-xl"
                        onClick={() => toggleItem('eyes', ['Wear Safety Goggles'])}
                        title="Toggle Eye Protection"
                    />
                    <div
                        className="h-[45%] w-full cursor-pointer hover:bg-slate-50/20"
                        onClick={() => toggleItem('body', ['Wear Lab Coat'])}
                        title="Toggle Lab Coat"
                    />
                    <div
                        className="h-[20%] w-full cursor-pointer hover:bg-slate-50/20"
                        onClick={() => toggleItem('hands', ['Wear Nitrile Gloves'])}
                        title="Toggle Gloves"
                    />
                    <div
                        className="h-[15%] w-full cursor-pointer hover:bg-slate-50/20 rounded-b-xl"
                        onClick={() => toggleItem('feet', ['Wear Closed-toe Shoes'])}
                        title="Toggle Shoes"
                    />
                </div>

                {/* Render Selected Static Avatar */}
                <div className="w-full h-full p-2">
                    <CurrentAvatar />
                </div>
            </div>

            {/* Status Tags */}
            <div className="mt-2 flex flex-wrap gap-2 justify-center max-w-[260px] min-h-[40px]">
                {equipment.filter(e => e.startsWith('Wear')).map((e) => (
                    <span key={e} className="text-[10px] font-bold px-2 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                        {e.replace('Wear ', '')}
                    </span>
                ))}
            </div>
        </div>
    );
};
