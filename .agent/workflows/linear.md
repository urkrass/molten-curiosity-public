---
description: How to interact with the Linear project management API
---

# Linear API Workflow

Linear is connected via its GraphQL API at `https://api.linear.app/graphql`.

## Authentication

The API key is stored in `.agent/mcp.json` under `mcpServers.linear.env.LINEAR_API_KEY`.

// turbo-all

## Quick Reference

- **Team ID**: `6749c098-f339-4991-9f96-c42c687e6c1c` (Marsel)
- **API Endpoint**: `https://api.linear.app/graphql`

### Workflow State IDs

| State       | ID                                     | Type      |
|-------------|----------------------------------------|-----------|
| Backlog     | `331ac0e9-46cb-406b-872f-d3d97d1b0422` | backlog   |
| Todo        | `70a748aa-a9ea-4430-b8b4-a65f23c2d7dd` | unstarted |
| In Progress | `8df67a5a-debd-4ed5-b045-0090eb6102da` | started   |
| In Review   | `6e52a2c5-1232-4447-aa4f-0b7fae521011` | started   |
| Done        | `7f28c8af-c8dc-493d-a7f8-1c5639b31030` | completed |
| Canceled    | `5f1c3a4d-5eec-459f-b337-b13f0ac131dd` | canceled  |
| Duplicate   | `475c6c5c-8cc4-45d9-937b-8e45ccb5922b` | canceled  |

### Project IDs

| Project  | ID                                     | State   |
|----------|----------------------------------------|---------|
| Ambar    | `fcf1b546-adfd-4727-a71f-3344d6d75bdd` | backlog |
| RTSClaw  | `ee5dd033-d4ad-46ba-82c8-9200f34a4fc7` | started |

## Common Operations

### 1. List Issues

```powershell
$headers = @{ "Authorization" = "<API_KEY>"; "Content-Type" = "application/json" }
$body = '{"query": "{ issues(first: 50, orderBy: updatedAt) { nodes { id identifier title state { name } priority priorityLabel project { name } assignee { name } } } }"}'
$response = Invoke-RestMethod -Uri "https://api.linear.app/graphql" -Method POST -Headers $headers -Body $body
$response | ConvertTo-Json -Depth 10
```

### 2. Create an Issue

```powershell
$headers = @{ "Authorization" = "<API_KEY>"; "Content-Type" = "application/json" }
$body = '{"query": "mutation { issueCreate(input: { title: \"Issue Title\", description: \"Description here\", teamId: \"6749c098-f339-4991-9f96-c42c687e6c1c\", stateId: \"70a748aa-a9ea-4430-b8b4-a65f23c2d7dd\", projectId: \"<PROJECT_ID>\" }) { success issue { id identifier title url } } }"}'
$response = Invoke-RestMethod -Uri "https://api.linear.app/graphql" -Method POST -Headers $headers -Body $body
$response | ConvertTo-Json -Depth 10
```

### 3. Update Issue State

```powershell
$headers = @{ "Authorization" = "<API_KEY>"; "Content-Type" = "application/json" }
$body = '{"query": "mutation { issueUpdate(id: \"<ISSUE_ID>\", input: { stateId: \"<STATE_ID>\" }) { success issue { id identifier title state { name } } } }"}'
$response = Invoke-RestMethod -Uri "https://api.linear.app/graphql" -Method POST -Headers $headers -Body $body
$response | ConvertTo-Json -Depth 10
```

### 4. Create a Project

```powershell
$headers = @{ "Authorization" = "<API_KEY>"; "Content-Type" = "application/json" }
$body = '{"query": "mutation { projectCreate(input: { name: \"Project Name\", teamIds: [\"6749c098-f339-4991-9f96-c42c687e6c1c\"] }) { success project { id name url } } }"}'
$response = Invoke-RestMethod -Uri "https://api.linear.app/graphql" -Method POST -Headers $headers -Body $body
$response | ConvertTo-Json -Depth 10
```

### 5. Add a Comment to an Issue

```powershell
$headers = @{ "Authorization" = "<API_KEY>"; "Content-Type" = "application/json" }
$body = '{"query": "mutation { commentCreate(input: { issueId: \"<ISSUE_ID>\", body: \"Comment text here\" }) { success comment { id body } } }"}'
$response = Invoke-RestMethod -Uri "https://api.linear.app/graphql" -Method POST -Headers $headers -Body $body
$response | ConvertTo-Json -Depth 10
```

## Notes

- Always read the API key from `.agent/mcp.json` rather than hardcoding it.
- The Linear GraphQL API docs are at https://studio.apollographql.com/public/Linear-API/variant/current/home
- Priority values: 0 = No priority, 1 = Urgent, 2 = High, 3 = Medium, 4 = Low
