const { cleanAnswers } = require('../utils/answers');

test('drops blanks, trims, and keeps the newest answer per question', () => {
  expect(cleanAnswers([
    { question: ' Visa? ', answer: 'No' }, { question: 'visa?', answer: 'Yes' },
    { question: '', answer: 'x' }, { question: 'City', answer: '' }, null,
  ])).toEqual([{ question: 'visa?', answer: 'Yes' }]);
});

test('tolerates junk input', () => {
  expect(cleanAnswers('nope')).toEqual([]);
});
