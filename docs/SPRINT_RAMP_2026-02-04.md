# Sprint Notes - RAMP Guided Checklist (2026-02-04)

## Goal
- Make the RAMP Framework tab lighter and more user-friendly.
- Replace passive checklist with guided, structured inputs that populate the assessment.
- Keep the assessment generator as a review/export layer instead of the primary workflow.

## What changed
- RAMP layout shifted to a 2-pane structure: left step rail, right active step panel.
- Removed the redundant "Show/Hide details" toggle; step description is always visible.
- Checklist items now expand into guided inputs:
  - Observation / Hazard
  - Risk notes
  - Controls / Mitigations
- Checklist completion is inferred by content entered (no manual checkboxes).
- Generator now shows auto-filled content from checklist inputs plus "Additional notes" per step.
- PDF export uses guided notes + additional notes per step.

## Files touched
- src/components/LearningCentre.jsx
  - Added guided checklist state and content synthesis.
  - Generator now displays auto-filled text and extra notes.
  - PDF builder now uses synthesized guided content.
- src/locales/en/translation.json
  - Added labels/placeholders for guided checklist inputs and generator messaging.

## Known follow-ups
- Add translations for new strings in:
  - src/locales/ru/translation.json
  - src/locales/uz/translation.json
- Review PDF output formatting for readability (line wrapping for bullet segments).
- Consider UX refinements:
  - Auto-open first checklist item to prompt input.
  - Add "Ready to export" badge when each step has at least one guided entry.
  - Make the left step rail sticky on tall screens.

## Notes for next session
- The guided checklist now drives the RAMP generator. Manual notes are optional.
- The checklist item summary is assembled as:
  "Item title: Observation ... | Risk notes ... | Controls ..."
- To adjust wording, update:
  - learning_centre.ramp.checklist.*
  - learning_centre.ramp.generator.*
  in src/locales/en/translation.json

## Tests
- Not run in this sprint.
