#!/usr/bin/env node
import { describeServer, startMcpServer } from '../_shared/mcp-stdio.mjs';
import { getAvailableWorkflowCommands, runPackageScript } from '../_shared/repo-intel.mjs';

const server = {
  name: 'workflow-test-mcp',
  version: '0.1.0',
  tools: {
    list_available_test_commands: {
      name: 'list_available_test_commands',
      description: 'List controlled local test commands this server can run.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      handler: () => getAvailableWorkflowCommands()
    },
    run_smoke_tests: {
      name: 'run_smoke_tests',
      description: 'Run the existing npm smoke test script if present. Does not accept arbitrary commands.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      handler: () => runPackageScript('test:smoke', [], 120_000)
    },
    run_ui_tests_if_available: {
      name: 'run_ui_tests_if_available',
      description: 'Run the existing npm Playwright UI test script if present. Does not accept arbitrary commands.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      handler: () => runPackageScript('test:e2e', [], 180_000)
    },
    run_domain_tests_if_available: {
      name: 'run_domain_tests_if_available',
      description: 'Run domain-focused Vitest using the existing npm test script and fixed tests/domain target.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      handler: () => runPackageScript('test', ['tests/domain'], 120_000)
    }
  },
  resources: {
    'workflow://available-test-commands': {
      uri: 'workflow://available-test-commands',
      name: 'Available test commands',
      description: 'Controlled test commands exposed by workflow-test-mcp.',
      mimeType: 'application/json',
      read: () => getAvailableWorkflowCommands()
    }
  }
};

if (process.argv.includes('--self-test')) {
  console.log(JSON.stringify(describeServer(server), null, 2));
} else {
  startMcpServer(server);
}
