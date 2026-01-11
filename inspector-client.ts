import WebSocket from 'ws';

interface InspectorMessage {
  id?: number;
  method?: string;
  params?: unknown;
  result?: unknown;
  error?: unknown;
}

let messageId = 1;
const pendingRequests = new Map<number, string>();

function log(message: string) {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${message}`);
}

function sendCommand(ws: WebSocket, method: string, params?: unknown): number {
  const id = messageId++;
  const message = { id, method, params };
  ws.send(JSON.stringify(message));
  pendingRequests.set(id, method);
  log(`>>> SENT: ${method} (id: ${id})`);
  return id;
}

function handleMessage(data: WebSocket.Data) {
  const message = JSON.parse(data.toString()) as InspectorMessage;

  if (message.id !== undefined) {
    // Response to our command
    const method = pendingRequests.get(message.id);
    pendingRequests.delete(message.id);

    if (message.error) {
      log(`<<< ERROR RESPONSE (id: ${message.id}): ${method}`);
      log(`    Error: ${JSON.stringify(message.error)}`);
    } else {
      log(`<<< SUCCESS RESPONSE (id: ${message.id}): ${method}`);
      if (message.result && Object.keys(message.result).length > 0) {
        log(`    Result: ${JSON.stringify(message.result)}`);
      }
    }
  } else if (message.method) {
    // Event from inspector
    log(`<<< EVENT: ${message.method}`);
    if (message.params) {
      log(`    Params: ${JSON.stringify(message.params, null, 2)}`);
    }

    // Highlight TestReporter events specifically
    if (message.method.startsWith('TestReporter.')) {
      log(`    ⚠️  TestReporter event received! (This is what we're looking for)`);
    }
  } else {
    log(`<<< UNKNOWN MESSAGE: ${JSON.stringify(message)}`);
  }
}

async function connectAndInspect(wsUrl: string = 'ws://127.0.0.1:9229') {
  // If the argument doesn't start with ws://, treat it as just a port
  const url = wsUrl.startsWith('ws://') ? wsUrl : `ws://127.0.0.1:${wsUrl}`;
  log(`Connecting to Bun inspector at ${url}`);

  const ws = new WebSocket(url);

  return new Promise<void>((resolve, reject) => {
    ws.on('open', () => {
      log('Connected to Bun inspector');

      // Enable domains in sequence
      log('');
      log('=== Enabling Inspector Domains ===');
      sendCommand(ws, 'Runtime.enable');
      sendCommand(ws, 'Debugger.enable');
      sendCommand(ws, 'TestReporter.enable');

      log('');
      log('=== All domains enabled, waiting for events ===');
      log('Expected: TestReporter.found, TestReporter.start, TestReporter.end events');
      log('Actual: (watching for any TestReporter.* events below)');
      log('');

      // Keep connection open to receive events
      setTimeout(() => {
        log('');
        log('=== 10 seconds elapsed ===');
        log('If no TestReporter.* events appeared above, this demonstrates the bug.');
        log('The TestReporter.enable command succeeded, but no events were fired.');
        ws.close();
        resolve();
      }, 10000);
    });

    ws.on('message', handleMessage);

    ws.on('error', (error: Error) => {
      log(`WebSocket error: ${error.message}`);
      reject(error);
    });

    ws.on('close', () => {
      log('WebSocket connection closed');
    });
  });
}

// Main execution
const wsUrl = process.argv[2] || 'ws://127.0.0.1:9229';
log('');
log('=== Bun TestReporter Bug Reproduction ===');
log('This client will connect to Bun\'s inspector and enable TestReporter domain.');
log('According to Bun docs, TestReporter.found/start/end events should fire.');
log('');

connectAndInspect(wsUrl)
  .then(() => {
    log('');
    log('=== Reproduction Complete ===');
    process.exit(0);
  })
  .catch((error) => {
    log(`Fatal error: ${error.message}`);
    process.exit(1);
  });
