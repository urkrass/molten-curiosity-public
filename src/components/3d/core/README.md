# Local 3D Scene Framework

Use these primitives for new app-owned 3D work instead of creating raw `Canvas` scenes from scratch.

## Archetypes

- `object-stage`: one actionable object, usually data-bound and inspectable. Use `ObjectStage`, `AssetModel`, `FillVolume`, and `ObjectAnnotations`.
- `spatial-map`: several areas or stations laid out spatially. Use the same canvas defaults and keep camera/framing centralized before migrating.
- `workbench`: full interactive scene with form state or drag/edit behavior. Keep DOM controls outside the canvas and centralize camera controls.
- `simulation`: animated educational model. Prefer a static fallback and explicit reduced-motion behavior.

## Rules

- Real-world objects use validated local GLB assets from `src/components/3d/assets/registry.js`.
- Procedural geometry is acceptable for simple placeholders, abstract diagrams, and temporary previews.
- Object annotations must be local to the model or decal-like. Do not place graduation marks in world space.
- Lab vessels must use generated lab assets plus calibrated profiles. Run `npm run assets:lab3d` after changing a `LabVesselSpec`.
- Vessel specs own manufacturer dimensions, `innerProfileMm`, and `graduationsMl`; scene components ask the spec for `mL -> heightMm -> radiusMm` instead of hard-coding marks.
- Printed graduations belong to the generated asset surface. Do not recreate them as runtime free-floating lines.
- Do not add floor discs or planes under transparent vessels unless they are proven not to show through the object.
- Every interactive scene needs a text/DOM equivalent for status, compatibility, or next action.
