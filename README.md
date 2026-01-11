# Bun TestReporter Bug Reproduction

This is a minimal reproduction case demonstrating that the `TestReporter` domain in Bun's inspector protocol does not fire events as documented.

## The Bug

According to [Bun's documentation](https://bun.sh/docs/test/writing#testrunner), the TestReporter domain should emit the following events:

- `TestReporter.found` - When tests are discovered
- `TestReporter.start` - When a test starts running
- `TestReporter.end` - When a test completes

However, when enabling the `TestReporter` domain via the inspector protocol:

1. The `TestReporter.enable` command **succeeds** (returns success response)
2. **No events are ever fired** (`TestReporter.found`, `TestReporter.start`, `TestReporter.end`)

This was also noted in [PR #15194](https://github.com/oven-sh/bun/pull/15194) which added TestReporter documentation but may not have fully implemented the event emission.

## Expected Behavior

When connecting to Bun's inspector and enabling the TestReporter domain:

```typescript
// Send these commands
{ id: 1, method: "Runtime.enable" }
{ id: 2, method: "Debugger.enable" }
{ id: 3, method: "TestReporter.enable" }

// Should receive these events (in addition to success responses)
{ method: "TestReporter.found", params: { ... } }
{ method: "TestReporter.start", params: { ... } }
{ method: "TestReporter.end", params: { ... } }
```

## Actual Behavior

```typescript
// Send commands (same as above)
{ id: 1, method: "Runtime.enable" }
{ id: 2, method: "Debugger.enable" }
{ id: 3, method: "TestReporter.enable" }

// Receive success responses
{ id: 1, result: {} }  // Runtime.enable succeeded
{ id: 2, result: {} }  // Debugger.enable succeeded
{ id: 3, result: {} }  // TestReporter.enable succeeded

// But NO TestReporter events are ever fired
// (only Runtime/Debugger events like executionContextCreated)
```

## Reproduction Steps

1. Install dependencies:
   ```bash
   bun install
   ```

2. Run the reproduction script:
   ```bash
   chmod +x run-repro.sh
   ./run-repro.sh
   ```

3. Observe the output:
   - The inspector client connects successfully
   - `TestReporter.enable` returns a success response
   - Tests run to completion
   - **No `TestReporter.*` events appear in the output**

## Files

- **package.json** - Minimal dependencies (`ws` for WebSocket client)
- **example.test.ts** - Simple test suite with a 1s delay to allow inspector connection
- **inspector-client.ts** - WebSocket client that:
  - Connects to Bun's inspector on port 9229
  - Enables Runtime, Debugger, and TestReporter domains
  - Logs ALL incoming messages with timestamps
  - Explicitly highlights any TestReporter events (which never arrive)
  - Waits 10 seconds to observe events
- **run-repro.sh** - Shell script to run the full reproduction
- **README.md** - This file

## Expected Output

The inspector client should log messages like:

```
<<< EVENT: TestReporter.found
    Params: { ... }
    ⚠️  TestReporter event received! (This is what we're looking for)

<<< EVENT: TestReporter.start
    Params: { ... }
    ⚠️  TestReporter event received! (This is what we're looking for)

<<< EVENT: TestReporter.end
    Params: { ... }
    ⚠️  TestReporter event received! (This is what we're looking for)
```

## Actual Output

No TestReporter events appear. Only responses to enable commands and other domain events (Runtime, Debugger).

Example from running the reproduction:

```
[2026-01-11T20:59:04.816Z] >>> SENT: Runtime.enable (id: 1)
[2026-01-11T20:59:04.816Z] >>> SENT: Debugger.enable (id: 2)
[2026-01-11T20:59:04.816Z] >>> SENT: TestReporter.enable (id: 3)
[2026-01-11T20:59:04.816Z]
[2026-01-11T20:59:04.816Z] === All domains enabled, waiting for events ===
[2026-01-11T20:59:04.816Z] Expected: TestReporter.found, TestReporter.start, TestReporter.end events
[2026-01-11T20:59:04.816Z] Actual: (watching for any TestReporter.* events below)
[2026-01-11T20:59:04.816Z]
[2026-01-11T20:59:04.817Z] <<< SUCCESS RESPONSE (id: 1): Runtime.enable
[2026-01-11T20:59:04.817Z] <<< EVENT: Debugger.scriptParsed
[2026-01-11T20:59:04.817Z] <<< SUCCESS RESPONSE (id: 2): Debugger.enable
[2026-01-11T20:59:04.817Z] <<< SUCCESS RESPONSE (id: 3): TestReporter.enable   ← SUCCESS but...
[TEST] Delay complete, running tests
 3 pass
 0 fail
Ran 3 tests across 1 file. [5.01s]
[2026-01-11T20:59:14.818Z] === 10 seconds elapsed ===
[2026-01-11T20:59:14.818Z] If no TestReporter.* events appeared above, this demonstrates the bug.
[2026-01-11T20:59:14.818Z] The TestReporter.enable command succeeded, but no events were fired.
```

Notice: `TestReporter.enable` returned success, but **zero TestReporter events** were fired during test execution.

## Environment

- Bun version: (shown in reproduction output)
- OS: macOS/Linux
- Node.js: Not applicable (using Bun)

## Related

- [Bun Test Runner Documentation](https://bun.sh/docs/test/writing#testrunner)
- [PR #15194 - Add TestRunner inspector domain](https://github.com/oven-sh/bun/pull/15194)
- [Chrome DevTools Protocol - TestReporter](https://chromedevtools.github.io/devtools-protocol/)
