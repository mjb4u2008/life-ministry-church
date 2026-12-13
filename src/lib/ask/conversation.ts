export const QUESTION_LIMIT = 1500;
export const CONTEXT_LIMIT = 5;

export interface Passage {
  text: string;
  reference: string;
}

export interface Reading {
  scripture: Passage;
  translation: string;
  story: string;
  step: string;
  exploreMore: Passage[];
  crisis: boolean;
}

export interface Turn extends Reading {
  question: string;
}

// Keep the original concern and the most recent exchanges. Never send UI
// state, a visitor's edited sharing draft, or a client-supplied message role.
export function contextFor(turns: Turn[]) {
  const context = turns.length > CONTEXT_LIMIT
    ? [turns[0], ...turns.slice(1 - CONTEXT_LIMIT)] : turns;
  return context.map(({ question, scripture, story, step, exploreMore }) =>
    ({ question, reference: scripture.reference, story, step, further: exploreMore.map(item => item.reference) }));
}
