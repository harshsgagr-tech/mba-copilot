import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_DOCUMENTS_PROMPT, canCompare, comparisonRequest, questionFor } from './compare.ts';

const SETTINGS = {
  chat_model: 'gpt-4o',
  top_k: 5,
  min_score: 0.4,
  system_prompt: 'Answer from my course documents.',
};

const source = { text: 'passage', score: 0.8, filename: 'case.pdf', document_id: 'd1' };

const CHAT = [
  { role: 'user' as const, content: 'How many wineries signed up?' },
  { role: 'assistant' as const, content: 'Forty-two.', sources: [source] },
  { role: 'user' as const, content: 'And what did an account cost?' },
  { role: 'assistant' as const, content: 'Sorry, I encountered an error. Please try again.' },
];

test('an answer is compared on the question it responded to', () => {
  assert.equal(questionFor(CHAT, 1), 'How many wineries signed up?');
  assert.equal(questionFor(CHAT, 3), 'And what did an account cost?');
});

test('a question, or a place with no message, has no question to compare on', () => {
  assert.equal(questionFor(CHAT, 0), null);
  assert.equal(questionFor(CHAT, 9), null);
});

test('an answer with no question before it cannot be compared', () => {
  const orphan = [{ role: 'assistant' as const, content: 'Hello.', sources: [source] }];
  assert.equal(questionFor(orphan, 0), null);
  assert.equal(canCompare(orphan, 0), false);
});

test('only answers that drew on passages offer the comparison', () => {
  assert.equal(canCompare(CHAT, 1), true);
  assert.equal(canCompare(CHAT, 3), false); // an error message: no passages
  assert.equal(canCompare(CHAT, 0), false); // the student's own question
});

test('the comparison request searches no documents', () => {
  // An empty list, not a missing one: the backend reads [] as "skip retrieval".
  assert.deepEqual(comparisonRequest('Q?', SETTINGS).document_ids, []);
});

test('the comparison request carries no history, so earlier answers cannot leak the documents', () => {
  assert.deepEqual(comparisonRequest('Q?', SETTINGS).history, []);
});

test('the comparison uses the same model and question, with general instructions', () => {
  const request = comparisonRequest('Q?', SETTINGS);
  assert.equal(request.message, 'Q?');
  assert.equal(request.settings.chat_model, 'gpt-4o');
  assert.equal(request.settings.system_prompt, NO_DOCUMENTS_PROMPT);
  assert.notEqual(request.settings.system_prompt, SETTINGS.system_prompt);
});

test("building the comparison request leaves the student's settings as they were", () => {
  comparisonRequest('Q?', SETTINGS);
  assert.equal(SETTINGS.system_prompt, 'Answer from my course documents.');
});
