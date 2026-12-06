/**
 * "Compare without my documents": the same question, sent to the same model with retrieval
 * off, so a student can see what their documents add to an answer.
 * Free of React and Next.js imports so `node --test` runs it directly.
 */

/** The parts of a chat message this module reads. */
interface Turn {
  role: 'user' | 'assistant';
  content: string;
  sources?: readonly unknown[];
}

/** One question's settings (the same shape as ChatSettings in app/types.ts). */
interface Settings {
  chat_model: string;
  top_k: number;
  min_score: number;
  system_prompt: string;
}

/**
 * Instructions for the comparison answer: a general assistant that has never seen the
 * student's documents. It replaces the study-assistant instructions, which tell the model
 * to answer from the documents and so don't fit an answer that has none.
 */
export const NO_DOCUMENTS_PROMPT =
  "You are a general-purpose AI assistant. You have no access to the user's documents or " +
  'course materials. Answer the question from your own knowledge, in a short paragraph. ' +
  "Don't mention documents, uploads or a sidebar.";

/**
 * The question an answer responded to: the nearest user message before it.
 * `null` when the message at `index` isn't an answer, or no question comes before it.
 */
export function questionFor(messages: readonly Turn[], index: number): string | null {
  if (messages[index]?.role !== 'assistant') return null;
  for (let i = index - 1; i >= 0; i--) {
    if (messages[i].role === 'user') return messages[i].content;
  }
  return null;
}

/** An answer can be compared when it drew on passages and a question comes before it. */
export function canCompare(messages: readonly Turn[], index: number): boolean {
  return (messages[index]?.sources?.length ?? 0) > 0 && questionFor(messages, index) !== null;
}

/**
 * The chat request for the comparison answer. `document_ids: []` is what makes the backend
 * skip retrieval (see the /chat route). No history goes with it: earlier answers quote the
 * documents, and would leak them into an answer that is meant to do without.
 */
export function comparisonRequest(question: string, settings: Settings) {
  return {
    message: question,
    history: [] as { role: string; content: string }[],
    settings: { ...settings, system_prompt: NO_DOCUMENTS_PROMPT },
    document_ids: [] as string[],
  };
}
