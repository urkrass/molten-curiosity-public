import React, { useState } from 'react';

/**
 * Instructions Panel - Expandable help panel in top-right corner
 */
export default function InstructionsPanel() {
    const [isExpanded, setIsExpanded] = useState(false);

    return (
        <div className="absolute top-4 right-4 z-10 w-64">
            <div className="bg-white/95 backdrop-blur-md rounded-xl shadow-2xl overflow-hidden">
                {/* Header - Always Visible */}
                <button
                    onClick={() => setIsExpanded(!isExpanded)}
                    className="w-full px-4 py-2.5 flex items-center justify-between hover:bg-gray-50 transition-colors"
                >
                    <div className="flex items-center gap-3">
                        <span className="text-2xl">📖</span>
                        <h3 className="text-base font-bold text-gray-800">Instructions</h3>
                    </div>
                    <span className="text-gray-600 text-base transform transition-transform duration-200" style={{ transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)' }}>
                        ▼
                    </span>
                </button>

                {/* Expandable Content */}
                {isExpanded && (
                    <div className="px-4 py-3 border-t border-gray-200 space-y-3 text-xs text-gray-700">
                        <Section title="🏗️ Building Your Lab">
                            <Instruction>
                                <strong>Floor Tiles:</strong> Click "Floor Tile", then drag to select an area and release to fill it with tiles
                            </Instruction>
                            <Instruction>
                                <strong>Equipment:</strong> Click a Lab Bench or Fume Hood, then click on floor tiles to place (equipment can only be placed on tiles)
                            </Instruction>
                            <Instruction>
                                <strong>Walls:</strong> Select Wall, drag to build, hold <kbd className="px-1 py-0.5 bg-gray-200 rounded font-mono text-[10px]">X</kbd> to erase
                            </Instruction>
                        </Section>

                        <Section title="🎮 Controls">
                            <Instruction>
                                <strong>Camera Rotation:</strong> Right-click + drag
                            </Instruction>
                            <Instruction>
                                <strong>Zoom:</strong> Scroll wheel
                            </Instruction>
                            <Instruction>
                                <strong>Quick Views:</strong> Click ViewCube faces in bottom-right
                            </Instruction>
                        </Section>

                        <Section title="🧲 Equipment Movement">
                            <Instruction>
                                <strong>Select:</strong> Click equipment to select, click again to deselect
                            </Instruction>
                            <Instruction>
                                <strong>Move:</strong> Click and drag to slide along floor tiles (snaps to grid)
                            </Instruction>
                            <Instruction>
                                <strong>Map:</strong> Select a cabinet or shelf to link it to a real location
                            </Instruction>
                        </Section>

                        <Section title="🔄 Equipment Rotation">
                            <Instruction>
                                <strong>Select:</strong> Click on any equipment to select it (it will glow blue)
                            </Instruction>
                            <Instruction>
                                <strong>Rotate:</strong> Press <kbd className="px-2 py-1 bg-gray-200 rounded font-mono text-xs">R</kbd> to rotate selected equipment by 90°
                            </Instruction>
                        </Section>

                        <Section title="🗑️ Management">
                            <Instruction>
                                <strong>Clear Selection:</strong> Click "Clear Selection" to stop placing
                            </Instruction>
                            <Instruction>
                                <strong>Exit Mode:</strong> Press <kbd className="px-2 py-1 bg-gray-200 rounded font-mono text-xs">Esc</kbd> to exit placement
                            </Instruction>
                            <Instruction>
                                <strong>Reset Lab:</strong> Click "Reset Lab" to clear everything
                            </Instruction>
                        </Section>
                    </div>
                )}
            </div>
        </div>
    );
}

function Section({ title, children }) {
    return (
        <div className="space-y-2">
            <h4 className="font-semibold text-gray-900 text-xs">{title}</h4>
            <div className="space-y-1 pl-2">
                {children}
            </div>
        </div>
    );
}

function Instruction({ children }) {
    return (
        <p className="text-xs text-gray-600 leading-relaxed">
            • {children}
        </p>
    );
}
