jest.mock('../adapters/geminiScorer');
const { evaluateSemanticMatch } = require('../adapters/geminiScorer');
const { computeMatchScore, scoreApplication } = require('./score');

describe('computeMatchScore', () => {
  it('returns 0 if job has no skills', () => {
    expect(computeMatchScore(['React'], [])).toBe(0);
  });

  it('calculates percentage of job skills present in resume', () => {
    expect(computeMatchScore(['React', 'Node'], ['React', 'Node', 'Mongo'])).toBe(67);
  });

  it('is case insensitive', () => {
    expect(computeMatchScore(['react'], ['React'])).toBe(100);
  });
});

describe('scoreApplication', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns keyword score directly if >= 60', async () => {
    const resume = { skills: ['React', 'Node', 'Mongo'] };
    const job = { skills: ['React', 'Node', 'Mongo'] }; // keyword score 100

    const result = await scoreApplication(resume, job);

    expect(result).toEqual({ score: 100, rationale: null });
    expect(evaluateSemanticMatch).not.toHaveBeenCalled();
  });

  it('calls evaluateSemanticMatch if keyword score < 60 and returns the higher score', async () => {
    const resume = { skills: ['React'], extractedText: 'I know React' };
    const job = { skills: ['React', 'Node', 'Mongo'], description: 'Need full stack' }; // keyword score 33

    evaluateSemanticMatch.mockResolvedValue({ score: 80, rationale: 'Semantic match' });

    const result = await scoreApplication(resume, job);

    expect(evaluateSemanticMatch).toHaveBeenCalledWith('I know React', 'Need full stack');
    expect(result).toEqual({ score: 80, rationale: 'Semantic match' });
  });

  it('returns keyword score if evaluateSemanticMatch returns null', async () => {
    const resume = { skills: ['React'], extractedText: 'I know React' };
    const job = { skills: ['React', 'Node', 'Mongo'], description: 'Need full stack' }; // keyword score 33

    evaluateSemanticMatch.mockResolvedValue(null);

    const result = await scoreApplication(resume, job);

    expect(result).toEqual({ score: 33, rationale: null });
  });

  it('returns keyword score when extractedText is absent (no semantic attempt)', async () => {
    const resume = { skills: ['React'] }; // no extractedText
    const job = { skills: ['React', 'Node', 'Mongo'], description: 'Need full stack' };

    const result = await scoreApplication(resume, job);

    expect(evaluateSemanticMatch).not.toHaveBeenCalled();
    expect(result).toEqual({ score: 33, rationale: null });
  });
});
