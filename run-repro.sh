#!/usr/bin/env bash

set -e

echo "=== Bun TestReporter Bug Reproduction ==="
echo ""
echo "Bun version:"
bun --version
echo ""

# Clean up any existing inspector processes
pkill -f "bun test --inspect" || true
sleep 1

echo "Starting bun test with inspector on port 9229..."
echo ""

# Create temp files for output
TEST_OUTPUT=$(mktemp)
trap "rm -f $TEST_OUTPUT" EXIT

# Start bun test in background, capturing stderr for WebSocket URL
bun test --inspect=9229 example.test.ts 2>&1 | tee "$TEST_OUTPUT" &
TEST_PID=$!

# Wait for inspector to be ready
echo "Waiting for inspector to start..."
for i in {1..10}; do
  if grep -q "ws://localhost:9229" "$TEST_OUTPUT" 2>/dev/null; then
    WS_URL=$(grep -o "ws://localhost:9229/[a-z0-9]*" "$TEST_OUTPUT" | head -1)
    echo "Found inspector URL: $WS_URL"
    break
  fi
  sleep 0.5
done

if [ -z "$WS_URL" ]; then
  echo "ERROR: Could not find WebSocket URL in inspector output"
  cat "$TEST_OUTPUT"
  exit 1
fi

echo ""
echo "Inspector ready, connecting client to $WS_URL..."
echo ""

# Run the inspector client with the full URL
bun run inspector-client.ts "$WS_URL"

# Clean up
echo ""
echo "Cleaning up test process..."
kill $TEST_PID 2>/dev/null || true
wait $TEST_PID 2>/dev/null || true

echo ""
echo "=== Full Test Output ==="
cat "$TEST_OUTPUT"
