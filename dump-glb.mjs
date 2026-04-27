import fs from 'fs';
import { NodeIO } from '@gltf-transform/core';

async function main() {
    const res = await fetch('https://cdn.jsdelivr.net/gh/c-frame/valid-avatars-glb@c539a28/avatars/AIAN/AIAN_M_1_Casual.glb');
    const arrayBuffer = await res.arrayBuffer();

    const io = new NodeIO();
    const document = await io.readBinary(new Uint8Array(arrayBuffer));

    console.log("Meshes:");
    document.getRoot().listMeshes().forEach((mesh) => {
        console.log(" - " + mesh.getName());
    });

    console.log("Materials:");
    document.getRoot().listMaterials().forEach((mat) => {
        console.log(" - " + mat.getName());
    });
}

main().catch(console.error);
