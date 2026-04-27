#!/usr/bin/env node
import { describeServer, startMcpServer } from '../_shared/mcp-stdio.mjs';
import {
  findPolicyLeaks,
  getFeatureMap,
  getRepoScripts,
  listDomainBoundaries,
  listTestCommands,
  traceWorkflow
} from '../_shared/repo-intel.mjs';

const server = {
  name: 'ambar-map-mcp',
  version: '0.1.0',
  tools: {
    get_feature_map: {
      name: 'get_feature_map',
      description: 'Read-only feature map for a named feature or domain.',
      inputSchema: {
        type: 'object',
        properties: {
          featureName: { type: 'string', description: 'Feature, workflow, domain, or term to map.' }
        },
        additionalProperties: false
      },
      handler: ({ featureName = '' }) => getFeatureMap(featureName)
    },
    trace_workflow: {
      name: 'trace_workflow',
      description: 'Trace a likely UI-to-domain-to-repository-to-database workflow from local files.',
      inputSchema: {
        type: 'object',
        properties: {
          workflowName: { type: 'string', description: 'Workflow or user action to trace.' }
        },
        additionalProperties: false
      },
      handler: ({ workflowName = '' }) => traceWorkflow(workflowName)
    },
    list_domain_boundaries: {
      name: 'list_domain_boundaries',
      description: 'List known project layers and ownership boundaries.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      handler: () => listDomainBoundaries()
    },
    find_policy_leaks: {
      name: 'find_policy_leaks',
      description: 'Find possible policy, safety, or direct database logic in UI-facing layers.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      handler: () => findPolicyLeaks()
    },
    list_test_commands: {
      name: 'list_test_commands',
      description: 'List package scripts that look like tests or verification commands.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      handler: () => listTestCommands()
    },
    list_repo_scripts: {
      name: 'list_repo_scripts',
      description: 'List package.json scripts without running them.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      handler: () => getRepoScripts()
    }
  },
  resources: {
    'ambar://domain-boundaries': {
      uri: 'ambar://domain-boundaries',
      name: 'Ambar domain boundaries',
      description: 'Read-only summary of project layers and responsibilities.',
      mimeType: 'application/json',
      read: () => listDomainBoundaries()
    },
    'ambar://test-commands': {
      uri: 'ambar://test-commands',
      name: 'Ambar test commands',
      description: 'Read-only list of known package test and verification scripts.',
      mimeType: 'application/json',
      read: () => listTestCommands()
    }
  }
};

if (process.argv.includes('--self-test')) {
  console.log(JSON.stringify(describeServer(server), null, 2));
} else {
  startMcpServer(server);
}
