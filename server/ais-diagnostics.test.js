import test from 'node:test';
import assert from 'node:assert/strict';
import { createAisDiagnostics } from './ais-diagnostics.js';

function captureLogs() {
  const entries = [];
  const logger = Object.fromEntries(['info', 'warn', 'error'].map((level) => [
    level,
    (...args) => entries.push({ level, args }),
  ]));
  return { entries, logger };
}

test('summarizes received messages and processing outcomes, including idle intervals', () => {
  const { entries, logger } = captureLogs();
  const diagnostics = createAisDiagnostics('secret-key', logger);

  diagnostics.received({ MessageType: 'SubscriptionConfirmation' });
  diagnostics.received({ MessageType: 'PositionReport', MetaData: { ShipName: 'Private vessel' } });
  diagnostics.received({ MessageType: 'ShipStaticData' });
  diagnostics.received({ MessageType: 'Other' });
  diagnostics.invalid();
  diagnostics.result('accepted');
  diagnostics.result('outOfRange');
  diagnostics.summary(true, 1);
  diagnostics.summary(true, 1);

  const summaries = entries.filter(({ args }) => args[0] === '[ais stream summary]');
  assert.equal(summaries[0].args[1].positionReports, 1);
  assert.equal(summaries[0].args[1].staticReports, 1);
  assert.equal(summaries[0].args[1].confirmations, 1);
  assert.equal(summaries[0].args[1].otherMessages, 1);
  assert.equal(summaries[0].args[1].invalidMessages, 1);
  assert.equal(summaries[0].args[1].accepted, 1);
  assert.equal(summaries[0].args[1].outOfRange, 1);
  assert.ok(summaries[0].args[1].lastMessageAt);
  assert.equal(summaries[1].args[1].positionReports, 0);
  assert.equal(summaries[1].args[1].lastMessageAt, summaries[0].args[1].lastMessageAt);
  assert.doesNotMatch(JSON.stringify(entries), /Private vessel/);
});

test('logs provider and socket failures without exposing the API key', () => {
  const { entries, logger } = captureLogs();
  const diagnostics = createAisDiagnostics('secret-key', logger);

  diagnostics.received({ error: 'Invalid key: secret-key' });
  diagnostics.socketError(new Error('Connection failed: secret-key'));
  diagnostics.closed(1008, Buffer.from('Denied: secret-key'));
  diagnostics.summary(false, 0);

  assert.equal(entries[0].args[1], 'Invalid key: [redacted]');
  assert.equal(entries[1].args[1], 'Connection failed: [redacted]');
  assert.equal(entries[2].args[1].reason, 'Denied: [redacted]');
  assert.equal(entries[3].args[1].providerErrors, 1);
  assert.doesNotMatch(JSON.stringify(entries), /secret-key/);
});
