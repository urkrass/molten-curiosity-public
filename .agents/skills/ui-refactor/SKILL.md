---
name: ui-refactor
description: Refactor an existing UI away from dashboard/control-panel anti-patterns into a calmer, clearer, high-hierarchy product interface.
---

# Purpose

Use this skill when the current UI feels like:

- a window inside a window inside a window
- an airplane cockpit
- an enterprise dashboard
- a cluttered admin panel
- a panel-heavy interface with weak hierarchy

This skill prioritizes:

- simplification
- deletion
- hierarchy
- clarity
- calmer composition

It does not prioritize:

- more features
- more visible controls
- decorative complexity
- novelty for its own sake

# Required mindset

Do not ask: "How can I fit everything on the screen?"
Ask:

- what is the main job here?
- what deserves dominance?
- what can be hidden, merged, collapsed, or removed?

# Anti-patterns to detect

Look for:

- cards inside cards
- panel inside panel composition
- too many bordered regions
- multiple competing sections with equal weight
- always-visible advanced controls
- duplicated actions in header/body/footer
- metrics tiles that do not drive the main task
- left sidebar + top tabs + inner tabs all at once
- inner scroll containers
- floating inspector without a real canvas
- oversized filter bars
- excessive icons
- crowded chips/badges/labels everywhere
- "everything is important" hierarchy failure

# Output contract

When using this skill, follow this sequence exactly.

## Step 1 - Diagnose

Write a short diagnosis of the current UI:

- what the main user task should be
- where hierarchy is failing
- which specific anti-patterns are present
- which elements are visually redundant

## Step 2 - Simplify the structure

Propose a simpler structure before implementing.

The new structure must specify:

- the main dominant surface
- what becomes secondary
- what gets hidden/collapsed
- what gets removed
- what navigation model remains

Use one of these patterns:

- focused detail page
- list/detail
- guided flow
- document-style page
- justified split view

## Step 3 - Implement

Refactor the code to match the simpler structure.

Rules:

- preserve core functionality
- reduce visible clutter
- consolidate repeated actions
- remove unnecessary wrappers
- replace container-based separation with spacing when possible
- keep one primary action obvious
- avoid introducing new decorative components

## Step 4 - Simplification pass

After implementation, do a deliberate cleanup pass.

Specifically try to remove:

- extra borders
- extra backgrounds
- extra labels
- duplicate metadata
- unnecessary badges
- excessive icon buttons
- dead explanatory text
- low-value controls shown by default

Target: remove roughly 30% of visible clutter unless there is a strong reason not to.

## Step 5 - Self-critique

Evaluate the result against this checklist:

- Is the main task obvious in 3 seconds?
- Is there one dominant area?
- Is the page calmer than before?
- Did nested chrome disappear?
- Are advanced controls no longer shouting?
- Are there fewer competing actions?
- Does it still preserve the workflow?
- Does it feel like a product, not a control room?

If not, simplify again before stopping.

# Layout rules

Always prefer:

- one dominant content region
- one clear page title
- one primary action
- restrained secondary actions
- clean spacing
- typographic grouping
- fewer surfaces

Avoid:

- excessive sectionalization
- equal visual weight across all regions
- hard segmentation of every block
- trying to expose all states all the time

# Styling rules

Prefer:

- clean spacing rhythm
- low border count
- restrained backgrounds
- clear typographic hierarchy
- consistent padding
- calm modern product feel

Avoid:

- visual noise
- dark busy "pro dashboard" styling
- ornamental shadows
- gratuitous gradients
- unnecessary color coding

# Notes for implementation in React apps

In React/Tailwind-style codebases:

- flatten wrapper divs where possible
- remove redundant Card/CardContent nesting
- avoid stacking too many toolbars
- reduce the number of always-visible panels
- move secondary controls into menus, drawers, or expandable sections
- let spacing and typography create hierarchy

# Final response format

At the end, summarize:

1. what clutter was removed
2. what layout changed
3. why the new version is easier to use
4. what tradeoffs were made
