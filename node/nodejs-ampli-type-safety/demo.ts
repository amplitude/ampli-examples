import { strict as assert } from "node:assert";
import { createServer } from "node:http";
import { once } from "node:events";
import { ampli } from "./src/ampli";

function recordScore(score: unknown) {
  if (typeof score !== "number" || !Number.isInteger(score) || score > 10) {
    throw new RangeError("Expected an integer at most 10");
  }
  return ampli.eventMaxIntForTest("demo-user", { intMax10: score });
}

async function main() {
  const events: unknown[] = [];
  const server = createServer(async (request, response) => {
    let body = "";
    for await (const chunk of request) body += chunk;
    const batch = JSON.parse(body).events;
    events.push(...batch);
    response.end(JSON.stringify({ code: 200, events_ingested: batch.length }));
  });
  server.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    const address = server.address();
    assert(address && typeof address !== "string");
    await ampli.load({
      client: {
        apiKey: "local-only",
        configuration: {
          serverUrl: "http://127.0.0.1:" + address.port + "/2/httpapi",
          flushIntervalMillis: 100,
          flushMaxRetries: 0
        }
      }
    }).promise;

    for (const bad of ["7", 7.5, 11]) {
      assert.throws(() => recordScore(bad), RangeError);
    }
    const result = await recordScore(7).promise;
    await ampli.flush().promise;
    assert.equal(result?.code, 200);
    assert.equal(events.length, 1);
    assert.partialDeepStrictEqual(events[0], {
      user_id: "demo-user",
      event_type: "EventMaxIntForTest",
      event_properties: { intMax10: 7 }
    });
    console.log("Rejected 3 inputs. Captured 1 local event for demo-user with intMax10 = 7.");
  } finally {
    server.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
