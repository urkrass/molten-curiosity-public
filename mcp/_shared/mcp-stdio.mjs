function toJsonText(value) {
  return typeof value === 'string' ? value : JSON.stringify(value, null, 2);
}

function toolResult(value) {
  return {
    content: [
      {
        type: 'text',
        text: toJsonText(value)
      }
    ]
  };
}

function send(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

function sendResult(id, result) {
  send({ jsonrpc: '2.0', id, result });
}

function sendError(id, code, message, data) {
  send({
    jsonrpc: '2.0',
    id,
    error: data === undefined ? { code, message } : { code, message, data }
  });
}

function normalizeError(error) {
  if (error instanceof Error) {
    return {
      message: error.message,
      stack: process.env.MCP_DEBUG === '1' ? error.stack : undefined
    };
  }

  return { message: String(error) };
}

export function startMcpServer({ name, version = '0.1.0', tools = {}, resources = {} }) {
  const toolDefinitions = Object.values(tools).map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema || { type: 'object', properties: {}, additionalProperties: false }
  }));

  const resourceDefinitions = Object.values(resources).map((resource) => ({
    uri: resource.uri,
    name: resource.name,
    description: resource.description,
    mimeType: resource.mimeType || 'text/plain'
  }));

  async function handleRequest(request) {
    const { id, method, params = {} } = request;

    if (id === undefined || id === null) {
      return;
    }

    try {
      if (method === 'initialize') {
        sendResult(id, {
          protocolVersion: params.protocolVersion || '2024-11-05',
          capabilities: {
            tools: {},
            resources: {}
          },
          serverInfo: {
            name,
            version
          }
        });
        return;
      }

      if (method === 'ping') {
        sendResult(id, {});
        return;
      }

      if (method === 'tools/list') {
        sendResult(id, { tools: toolDefinitions });
        return;
      }

      if (method === 'tools/call') {
        const tool = tools[params.name];
        if (!tool) {
          sendError(id, -32602, `Unknown tool: ${params.name}`);
          return;
        }

        const result = await tool.handler(params.arguments || {});
        sendResult(id, toolResult(result));
        return;
      }

      if (method === 'resources/list') {
        sendResult(id, { resources: resourceDefinitions });
        return;
      }

      if (method === 'resources/read') {
        const resource = resources[params.uri];
        if (!resource) {
          sendError(id, -32602, `Unknown resource: ${params.uri}`);
          return;
        }

        const text = await resource.read();
        sendResult(id, {
          contents: [
            {
              uri: resource.uri,
              mimeType: resource.mimeType || 'text/plain',
              text: toJsonText(text)
            }
          ]
        });
        return;
      }

      sendError(id, -32601, `Method not found: ${method}`);
    } catch (error) {
      const normalized = normalizeError(error);
      sendError(id, -32000, normalized.message, normalized);
    }
  }

  let buffer = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (!line.trim()) {
        continue;
      }

      let request;
      try {
        request = JSON.parse(line);
      } catch (error) {
        sendError(null, -32700, 'Parse error', normalizeError(error));
        continue;
      }

      void handleRequest(request);
    }
  });
}

export function describeServer({ name, version = '0.1.0', tools = {}, resources = {} }) {
  return {
    name,
    version,
    transport: 'stdio',
    tools: Object.keys(tools),
    resources: Object.keys(resources)
  };
}
