// Offline wiring test. Only the Omega runtime is live, both providers are scripted.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { runAgent } from '@future-agi/omega-core';
import { scriptedModel } from '@future-agi/omega-core/testing';

async function role(name, input, answer) {
  const model = scriptedModel({ id: name, turns: [answer] });
  const result = await runAgent(
    { name, instructions: 'Process the event fixture.', model: model.id },
    input, { providers: [model] }
  );
  return result.content;
}

test('offline Omega handoff preserves event identity and detects duplicates', async () => {
  const id = randomUUID();
  const evidence = await role('investigator', 'send evidence', {
    content: JSON.stringify({ id, effects: 2 })
  });
  async function verify(input) {
    return role('verifier', input, request => {
      const message = request.messages.findLast(m => m.role === 'user');
      const event = JSON.parse(message.content);
      if (event.id !== id) return { content: 'unrelated' };
      if (event.effects === 0) return { content: 'missing' };
      if (event.effects === 1) return { content: 'once' };
      return { content: 'duplicate' };
    });
  }
  assert.equal(await verify(evidence), 'duplicate');
  assert.equal(await verify(JSON.stringify({ id, effects: 0 })), 'missing');
  assert.equal(await verify(JSON.stringify({ id, effects: 1 })), 'once');
  assert.equal(await verify(JSON.stringify({ id: randomUUID(), effects: 2 })), 'unrelated');
});
