# Agent Prompt Pack

This file contains optimized prompts for common maintenance tasks. Copy-paste these to an agent to get consistent, high-quality results with minimal token usage.

## 1. Add New Report
>
> "I need to add a new report called '{ReportName}' that visualizes '{Description}'. Please execute the procedure defined in `.agent/tasks/ADD_REPORT.md`."

## 2. Add Workflow Step
>
> "I need to add a step to the synthetic check workflow that '{StepDescription}'. Please follow `.agent/tasks/ADD_WORKFLOW_STEP.md` to implement it in both the local script and the Edge Function."

## 3. Update Hazard Rule
>
> "We need to update our safety rules. {ChemicalA} and {ChemicalB} should be marked as {Compatible/Incompatible} because '{Reason}'. Please execute `.agent/tasks/UPDATE_HAZARD_RULES.md`."

## 4. Add Locale String
>
> "Add a new localized string for '{KeyName}' with the text '{EnglishText}'. Follow `.agent/tasks/ADD_LOCALE_STRING.md`."

## 5. Add Admin Metric
>
> "I want to see '{MetricName}' in the Admin Console. It should calculate '{CalculationLogic}'. Please implement this using `.agent/tasks/ADD_ADMIN_METRIC.md`."

## 6. Generic "Fix It"
>
> "I'm seeing an error in '{FileOrFeature}'. Please analyze the context, create a reproduction test case if possible, and fix it. Ensure you verify the fix with `npm run verify`."
