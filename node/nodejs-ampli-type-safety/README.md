# Test a generated Ampli event in Node.js

This example simulates a score submission. A real Node.js SDK sends a single event to a loopback HTTP receiver. Its reply is simulated. Keep the dummy key and local URL. You don't need credentials or access to the sample plan.

Use Node.js 24.14.0, pnpm 10.33.2, curl, shasum and a POSIX shell. Run these commands in this directory. They fetch the [generated TypeScript wrapper](https://github.com/amplitude/ampli-examples/blob/27f9fca824cef7a65a4f34b87cb99878f5275c8f/node/typescript/v2/AmpliApp/src/ampli/index.ts) for [this source](https://github.com/amplitude/ampli-examples/blob/27f9fca824cef7a65a4f34b87cb99878f5275c8f/node/typescript/v2/AmpliApp/ampli.json) from an immutable commit and verify it before installation.

```sh
mkdir -p src/ampli &&
curl -fsS https://raw.githubusercontent.com/amplitude/ampli-examples/27f9fca824cef7a65a4f34b87cb99878f5275c8f/node/typescript/v2/AmpliApp/src/ampli/index.ts -o src/ampli/index.ts &&
echo "0583020baeb520f053dc73370b4c0c2c8dd8122d13027c66dc0bc896fcc1865f  src/ampli/index.ts" | shasum -a 256 -c - &&
pnpm install --frozen-lockfile
pnpm check && pnpm demo
```

Expect a zero exit status and this message.

```text
Rejected 3 inputs. Captured 1 local event for demo-user with intMax10 = 7.
```

To see the compiler error, change `intMax10: score` in demo.ts to `intMax10: "7"` and run `pnpm check`. Expect TS2322. Changing the literal to `11` passes type checking even though the sample plan caps this integer at 10. Restore `intMax10: score` before running the demo. The guard rejects a string, a fraction and an out-of-range integer before tracking.

The receiver binds to 127.0.0.1 on an ephemeral port. It checks the event name, user and value locally. A simulated 200 response cannot establish live ingestion or processing.
