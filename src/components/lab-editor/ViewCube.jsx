import * as THREE from 'three';

// Simple ViewCube - Static display, no camera sync
export function ViewCubeScene() {
    return (
        <group>
            <ambientLight intensity={1} />
            <directionalLight position={[5, 5, 5]} intensity={0.6} />

            <mesh>
                <boxGeometry args={[2, 2, 2]} />
                <meshStandardMaterial color="#e5e7eb" transparent opacity={0.1} />
            </mesh>

            <lineSegments>
                <edgesGeometry attach="geometry" args={[new THREE.BoxGeometry(2, 2, 2)]} />
                <lineBasicMaterial color="#374151" linewidth={2} />
            </lineSegments>

            {/* Front Face - Blue */}
            <mesh position={[0, 0, 1.01]}>
                <planeGeometry args={[1.8, 1.8]} />
                <meshStandardMaterial color="#3b82f6" />
            </mesh>

            {/* Back Face - Dark Blue */}
            <mesh position={[0, 0, -1.01]} rotation={[0, Math.PI, 0]}>
                <planeGeometry args={[1.8, 1.8]} />
                <meshStandardMaterial color="#1e40af" />
            </mesh>

            {/* Top Face - Green */}
            <mesh position={[0, 1.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[1.8, 1.8]} />
                <meshStandardMaterial color="#22c55e" />
            </mesh>

            {/* Bottom Face - Dark Green */}
            <mesh position={[0, -1.01, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <planeGeometry args={[1.8, 1.8]} />
                <meshStandardMaterial color="#15803d" />
            </mesh>

            {/* Right Face - Red */}
            <mesh position={[1.01, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
                <planeGeometry args={[1.8, 1.8]} />
                <meshStandardMaterial color="#ef4444" />
            </mesh>

            {/* Left Face - Dark Red */}
            <mesh position={[-1.01, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
                <planeGeometry args={[1.8, 1.8]} />
                <meshStandardMaterial color="#b91c1c" />
            </mesh>
        </group>
    );
}
