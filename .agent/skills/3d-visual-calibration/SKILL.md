---
name: 3D Visual Calibration
description: A technique for visually calibrating the exact position, rotation, and scale of 3D meshes (like PPE or accessories) attached to a parent object or rig in React Three Fiber using Leva.
---

# 3D Visual Calibration with Leva

When attaching 3D models (like PPE, accessories, or weapons) to a character rig in React Three Fiber, determining the exact local `position`, `rotation`, and `scale` offsets programmatically is often difficult and error-prone due to inherited transformations from the parent bones.

Instead of guessing numbers blindly, use this "Visual Calibration" skill to temporarily inject a UI that allows for real-time adjustments in the browser.

## Step 1: Install and Import Leva

Ensure `leva` is installed in the project:
`npm install leva`

Import it into your 3D component file:

```javascript
import { useControls, buttonGroup } from 'leva';
```

## Step 2: Create the Calibration Controls

Create a `useControls` hook to generate sliders and fine-tuning buttons for the 6 degrees of freedom (DOF) plus scale.

**Crucial Note on Scale:** If the parent model (like a Mixamo FBX export) has an internal scale of `0.01`, you must multiply the calibration slider `min`/`max`/`step` values by 100 so they are actually visible and usable in the UI.

```javascript
const [offsets, setOffsets] = useControls('Accessory Calibration', () => ({
    x: { value: 0, min: -200, max: 200, step: 0.05 },
    y: { value: 0, min: -200, max: 200, step: 0.05 },
    z: { value: 0, min: -200, max: 200, step: 0.05 },
    'Adj X': buttonGroup({
        '-0.5': (get) => setOffsets({ x: get('Accessory Calibration.x') - 0.5 }),
        '+0.5': (get) => setOffsets({ x: get('Accessory Calibration.x') + 0.5 })
    }),
    'Adj Y': buttonGroup({
        '-0.5': (get) => setOffsets({ y: get('Accessory Calibration.y') - 0.5 }),
        '+0.5': (get) => setOffsets({ y: get('Accessory Calibration.y') + 0.5 })
    }),
    'Adj Z': buttonGroup({
        '-0.5': (get) => setOffsets({ z: get('Accessory Calibration.z') - 0.5 }),
        '+0.5': (get) => setOffsets({ z: get('Accessory Calibration.z') + 0.5 })
    }),
    rotX: { value: 0, min: -Math.PI, max: Math.PI, step: 0.01 },
    rotY: { value: 0, min: -Math.PI, max: Math.PI, step: 0.01 },
    rotZ: { value: 0, min: -Math.PI, max: Math.PI, step: 0.01 },
    'Adj rotX': buttonGroup({
        '-0.1': (get) => setOffsets({ rotX: get('Accessory Calibration.rotX') - 0.1 }),
        '+0.1': (get) => setOffsets({ rotX: get('Accessory Calibration.rotX') + 0.1 })
    }),
    'Adj rotY': buttonGroup({
        '-0.1': (get) => setOffsets({ rotY: get('Accessory Calibration.rotY') - 0.1 }),
        '+0.1': (get) => setOffsets({ rotY: get('Accessory Calibration.rotY') + 0.1 })
    }),
    'Adj rotZ': buttonGroup({
        '-0.1': (get) => setOffsets({ rotZ: get('Accessory Calibration.rotZ') - 0.1 }),
        '+0.1': (get) => setOffsets({ rotZ: get('Accessory Calibration.rotZ') + 0.1 })
    }),
    scale: { value: 100, min: 1, max: 1000, step: 1 },
}), { collapsed: false });
```

## Step 3: Apply to the Target Mesh

Bind these values to the `position`, `rotation`, and `scale` props of the `<group>` or `<mesh>` you are calibrating.

```javascript
<group 
    position={[offsets.x, offsets.y, offsets.z]}
    rotation={[offsets.rotX, offsets.rotY, offsets.rotZ]}
    scale={offsets.scale}
>
    {/* Optional: Add an axes helper to visualize the exact pivot point during calibration */}
    <axesHelper args={[20]} /> 
    <YourAccessoryModel />
</group>
```

## Step 4: Add Pivot/Origin Adjustments (Optional)

If the 3D model's internal geometry origin is poorly placed (e.g., the center of rotation is far away from the physical model), wrap the model in a *second* inner group. Apply a separate `useControls` block to this inner group to shift the mathematical origin point *before* the outer rotation is applied.

Rename the control panel string if you ever need to forcefully clear the browser's cached Leva state.

## Step 5: Hardcode Final Values

1. Open the UI in the browser and visually slide the model into the perfect position.
2. Copy the final JSON values from the Leva UI.
3. Remove the `leva` imports and `useControls` hooks from the codebase.
4. Hardcode the copied values into constant objects and pass them into the component.
