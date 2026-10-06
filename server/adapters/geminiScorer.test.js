const { evaluateSemanticMatch } = require('./geminiScorer');

jest.mock('./geminiAdapter');
const { ask } = require('./geminiAdapter');

describe('Gemini Scorer Adapter', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.GEMINI_API_KEY = 'test-api-key';
  });

  it('should return null if GEMINI_API_KEY is missing', async () => {
    delete process.env.GEMINI_API_KEY;
    const result = await evaluateSemanticMatch('resume text', 'job description');
    expect(result).toBeNull();
  });

  it('should call ask and return parsed score and rationale', async () => {
    ask.mockResolvedValue('{"score": 85, "rationale": "Strong match in frontend skills"}');

    const result = await evaluateSemanticMatch('my resume details', 'target job description');

    expect(ask).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      score: 85,
      rationale: 'Strong match in frontend skills'
    });
  });

  it('should return null if ask throws', async () => {
    ask.mockRejectedValue(new Error('API error'));

    const result = await evaluateSemanticMatch('resume', 'job');
    expect(result).toBeNull();
  });
});
