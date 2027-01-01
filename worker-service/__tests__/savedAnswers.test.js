const { matchSavedAnswers } = require('../utils/savedAnswers');

const answers = [{ question: 'Are you authorized to work in the United States?', answer: 'Yes' }];

test('matches the same question regardless of case, punctuation and required markers', () => {
  expect(matchSavedAnswers([{ label: 'are you authorized to work in the united states ✱' }], answers))
    .toEqual([{ label: 'are you authorized to work in the united states ✱', value: 'Yes' }]);
});

test('never answers a merely similar question', () => {
  expect(matchSavedAnswers([{ label: 'Are you authorized to work in Canada?' }], answers)).toEqual([]);
  expect(matchSavedAnswers([{ label: 'Are you authorized to work in the United States without sponsorship?' }], answers)).toEqual([]);
});

test('empty answers and ambiguous repeated labels are ignored', () => {
  expect(matchSavedAnswers([{ label: 'Acknowledge (2)' }], [{ question: 'Acknowledge', answer: 'true' }])).toEqual([]);
  expect(matchSavedAnswers([{ label: 'City' }], [{ question: 'City', answer: '  ' }])).toEqual([]);
});
