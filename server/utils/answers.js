const MAX_ANSWERS = 200;

/** Cleans a list of {question, answer}; later entries replace earlier ones for the same question. */
function cleanAnswers(list) {
  const byQuestion = new Map();
  for (const item of Array.isArray(list) ? list : []) {
    const question = String(item?.question || '').trim().slice(0, 500);
    const answer = String(item?.answer ?? '').trim().slice(0, 2000);
    if (question && answer) byQuestion.set(question.toLowerCase(), { question, answer });
  }
  return [...byQuestion.values()].slice(-MAX_ANSWERS);
}

module.exports = { cleanAnswers };
