const { GoogleGenAI } = require('@google/genai');

jest.mock('@google/genai');

// require after mock is in place
const { ask } = require('./geminiAdapter');

const ORIG_KEY = process.env.GEMINI_API_KEY;

describe('geminiAdapter.ask', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.GEMINI_API_KEY = 'test-key';
  });

  afterEach(() => {
    if (ORIG_KEY === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = ORIG_KEY;
  });

  it('throws when GEMINI_API_KEY is missing', async () => {
    delete process.env.GEMINI_API_KEY;
    await expect(ask('hello')).rejects.toThrow('GEMINI_API_KEY is not set.');
  });

  it('returns stripped text for a plain response', async () => {
    GoogleGenAI.mockImplementation(() => ({
      models: { generateContent: jest.fn().mockResolvedValue({ text: 'hello world' }) },
    }));
    const result = await ask('some prompt');
    expect(result).toBe('hello world');
  });

  it('strips markdown json fences', async () => {
    GoogleGenAI.mockImplementation(() => ({
      models: {
        generateContent: jest.fn().mockResolvedValue({
          text: '```json\n{"score":90}\n```',
        }),
      },
    }));
    const result = await ask('rate this');
    expect(result).toBe('{"score":90}');
  });

  it('strips plain code fences', async () => {
    GoogleGenAI.mockImplementation(() => ({
      models: {
        generateContent: jest.fn().mockResolvedValue({ text: '```\nsome output\n```' }),
      },
    }));
    const result = await ask('prompt');
    expect(result).toBe('some output');
  });
});
