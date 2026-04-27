import React from 'react';
import { Canvas } from '@react-three/fiber';

export const DebugScene = () => {
    return (
        <div style={{ width: '100%', height: '500px', background: '#ccc', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
            <Canvas>
                <ambientLight />
                <mesh>
                    <boxGeometry />
                    <meshBasicMaterial color="blue" />
                </mesh>
            </Canvas>
            <h2 className="text-xl font-bold">3D Canvas Active (Blue Box)</h2>
            <p>If you see a blue box, R3F is working.</p>
        </div>
    );
};
