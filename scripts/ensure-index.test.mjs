import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ensureIndexForBuild } from './ensure-index.mjs';

const ready = { ok: true, host: 'mba-copilot-abc.svc.pinecone.io', listed: true };

test('does nothing outside a Vercel build, or without a Pinecone key', async () => {
  let called = false;
  const ensure = async () => {
    called = true;
    return { ...ready, created: true };
  };
  // CI and local builds set placeholder or real keys but are not Vercel builds.
  assert.equal(await ensureIndexForBuild({ PINECONE_API_KEY: 'ci-placeholder' }, { ensure }), null);
  assert.equal(await ensureIndexForBuild({ VERCEL: '1' }, { ensure }), null);
  assert.equal(await ensureIndexForBuild({ VERCEL: '1', PINECONE_API_KEY: '' }, { ensure }), null);
  assert.equal(called, false);
});

test('creates the index named in PINECONE_INDEX, or the default name', async () => {
  const seen = [];
  const ensure = async (key, name) => {
    seen.push([key, name]);
    return { ...ready, created: true };
  };
  assert.equal(
    await ensureIndexForBuild({ VERCEL: '1', PINECONE_API_KEY: 'pc-key' }, { ensure }),
    'Created the Pinecone index "mba-copilot".',
  );
  assert.equal(
    await ensureIndexForBuild({ VERCEL: '1', PINECONE_API_KEY: 'pc-key', PINECONE_INDEX: 'notes' }, { ensure }),
    'Created the Pinecone index "notes".',
  );
  assert.deepEqual(seen, [
    ['pc-key', 'mba-copilot'],
    ['pc-key', 'notes'],
  ]);
});

test('says so when the index is already there', async () => {
  const ensure = async () => ({ ...ready, created: false });
  assert.equal(
    await ensureIndexForBuild({ VERCEL: '1', PINECONE_API_KEY: 'pc-key' }, { ensure }),
    'The Pinecone index "mba-copilot" is ready.',
  );
});

test('reports a problem instead of failing the build, and never prints the key', async () => {
  const refused = await ensureIndexForBuild(
    { VERCEL: '1', PINECONE_API_KEY: 'pc-secret' },
    { ensure: async () => ({ ok: false, keyRefused: true, problem: 'Pinecone refused the key.' }) },
  );
  assert.equal(refused, 'Pinecone index not ready: Pinecone refused the key.');

  const down = await ensureIndexForBuild(
    { VERCEL: '1', PINECONE_API_KEY: 'pc-secret' },
    {
      ensure: async () => {
        throw new TypeError('fetch failed with Api-Key pc-secret');
      },
    },
  );
  assert.equal(down, 'Pinecone index check skipped: TypeError');
  assert.ok(!down.includes('pc-secret'));
});
