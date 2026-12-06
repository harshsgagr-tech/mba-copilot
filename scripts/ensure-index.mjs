#!/usr/bin/env node
// Create the app's Pinecone index while Vercel builds the site, when it is missing.
//
// `npm run keys` creates the index on a student's computer. A project whose keys were
// typed into the Vercel dashboard never runs that page, and Pinecone's console only makes
// document indexes, which this app can't write to. So `npm run build` runs this first, and
// on Vercel it uses the Pinecone key Vercel already holds. Anywhere else (your computer,
// CI) it does nothing, so a build there still never calls Pinecone.
//
// It never fails the build: a refused key or a wrong index is printed in the build log,
// and the app's setup banner reports it too. Nothing here prints a key.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_INDEX, ensureIndex } from './setup-lib.mjs';

/**
 * Make sure the index exists, and say what happened in one line.
 * Returns null, without calling Pinecone, outside a Vercel build or without a Pinecone key.
 *
 * @param {Record<string, string | undefined>} env
 * @param {{ ensure?: typeof ensureIndex }} [options]
 * @returns {Promise<string | null>}
 */
export async function ensureIndexForBuild(env, options = {}) {
  const apiKey = env.PINECONE_API_KEY;
  if (!env.VERCEL || !apiKey) return null;
  const name = env.PINECONE_INDEX || DEFAULT_INDEX;
  const ensure = options.ensure ?? ensureIndex;
  try {
    const result = await ensure(apiKey, name);
    if (!result.ok) return `Pinecone index not ready: ${result.problem}`;
    return result.created ? `Created the Pinecone index "${name}".` : `The Pinecone index "${name}" is ready.`;
  } catch (error) {
    // The error's name only: a message could quote the request.
    return `Pinecone index check skipped: ${error?.name ?? 'network error'}`;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const line = await ensureIndexForBuild(process.env);
  if (line) console.log(line);
}
