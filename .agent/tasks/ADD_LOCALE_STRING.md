---
description: Add a new translatable string to the locale file
---
# Task: Add Locale String

**Objective**: Add a text string to `en.js` (and others if properly localized) for internationalization.

## Context

- `src/locales/en.js`
- `src/hooks/useTranslation.js`

## Procedure

1. **Add Key**:
    - Open `src/locales/en.js`.
    - Add key-value pair under appropriate section (e.g., `auth`, `inventory`).
    - Key format: `camelCase` or `snake_case` (follow existing pattern).
2. **Usage**:
    - In component: `const { t } = useTranslation();`
    - Use `t('keyName')`.
3. **Verify**:
    - Check UI to ensure text renders.
    - Ensure no fallback error (e.g. key name showing instead of text).

## Constraints

- Do NOT hardcode text in JSX.
- Group related keys together.
