const { evaluateSemanticMatch } = require('./geminiScorer');
const { GoogleGenAI } = require('@google/genai');

jest.mock('@google/genai');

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

  it('should call GenAI and return score and rationale when successful', async () => {
    const mockGenerateContent = jest.fn().mockResolvedValue({
      text: '```json\n{"score": 85, "rationale": "Strong match in frontend skills"}\n```'
    });
    
    // Mock the GoogleGenAI instance methods
    GoogleGenAI.mockImplementation(() => {
      return {
        models: {
          generateContent: mockGenerateContent
        }
      };
    });

    const result = await evaluateSemanticMatch('my resume details', 'target job description');
    
    expect(GoogleGenAI).toHaveBeenCalledWith({ apiKey: 'test-api-key' });
    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
    
    // Check that it returned the parsed JSON
    expect(result).toEqual({
      score: 85,
      rationale: "Strong match in frontend skills"
    });
  });
});
