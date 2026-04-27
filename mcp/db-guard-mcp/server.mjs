#!/usr/bin/env node
import { describeServer, startMcpServer } from '../_shared/mcp-stdio.mjs';
import {
  findRepositoryDbCalls,
  findRlsPolicies,
  findRpcUsage,
  inspectMigrationFiles,
  listMigrations
} from '../_shared/repo-intel.mjs';

const server = {
  name: 'db-guard-mcp',
  version: '0.1.0',
  tools: {
    list_migrations: {
      name: 'list_migrations',
      description: 'List local Supabase migration files. No database connection is opened.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      handler: () => listMigrations()
    },
    inspect_migration_files: {
      name: 'inspect_migration_files',
      description: 'Summarize local migration files for RLS, policies, functions, grants, and security definer usage.',
      inputSchema: {
        type: 'object',
        properties: {
          pattern: { type: 'string', description: 'Optional filename/search token filter.' },
          limit: { type: 'number', description: 'Maximum migration files to summarize.' }
        },
        additionalProperties: false
      },
      handler: ({ pattern = '', limit = 25 }) => inspectMigrationFiles({ pattern, limit })
    },
    find_rls_policies: {
      name: 'find_rls_policies',
      description: 'Find local RLS, policy, grant, and revoke statements in migrations.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      handler: () => findRlsPolicies()
    },
    find_rpc_usage: {
      name: 'find_rpc_usage',
      description: 'Find local SQL function definitions and Supabase RPC calls.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      handler: () => findRpcUsage()
    },
    find_repository_db_calls: {
      name: 'find_repository_db_calls',
      description: 'Find Supabase calls in repository and non-repository source files.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      handler: () => findRepositoryDbCalls()
    }
  },
  resources: {
    'dbguard://migrations': {
      uri: 'dbguard://migrations',
      name: 'Local Supabase migrations',
      description: 'Read-only list of local migration files.',
      mimeType: 'application/json',
      read: () => listMigrations()
    },
    'dbguard://rls-policies': {
      uri: 'dbguard://rls-policies',
      name: 'Local RLS policy findings',
      description: 'Read-only scan of local RLS and policy statements.',
      mimeType: 'application/json',
      read: () => findRlsPolicies()
    }
  }
};

if (process.argv.includes('--self-test')) {
  console.log(JSON.stringify(describeServer(server), null, 2));
} else {
  startMcpServer(server);
}
