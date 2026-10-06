const { executeAutoApply } = require('./autoApplyService');
const User = require('../models/User');
const Job = require('../models/Job');
const Application = require('../models/Application');
const Resume = require('../models/Resume');
const { computeFinalScore } = require('../utils/score');

jest.mock('../models/User');
jest.mock('../models/Job');
jest.mock('../models/Application');
jest.mock('../models/Resume');
jest.mock('../utils/score');
jest.mock('../adapters/geminiScorer');

describe('autoApplyService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('throws an error if auto apply is not active', async () => {
    User.findById.mockResolvedValue({ autoApply: { active: false } });

    await expect(executeAutoApply('user123')).rejects.toThrow('Auto apply is not active.');
  });

  it('stops applying when maxPerDay is reached', async () => {
    User.findById.mockResolvedValue({
      _id: 'user123',
      autoApply: { active: true, minMatchScore: 80, maxPerDay: 1 }
    });
    Application.find.mockReturnValue({
      select: jest.fn().mockResolvedValue([])
    });
    Job.find.mockResolvedValue([{ _id: 'job1' }, { _id: 'job2' }]);
    Resume.findOne.mockResolvedValue({ skills: ['React'] });
    
    // Both jobs will score 90 (above minMatchScore)
    computeFinalScore.mockResolvedValue({ score: 90, rationale: 'Good match' });
    Application.create.mockResolvedValue({});

    const result = await executeAutoApply('user123');

    expect(result.appliedCount).toBe(1);
    expect(Application.create).toHaveBeenCalledTimes(1);
    expect(Application.create).toHaveBeenCalledWith(expect.objectContaining({ job: 'job1' }));
  });

  it('only applies to jobs that meet the minMatchScore', async () => {
    User.findById.mockResolvedValue({
      _id: 'user123',
      autoApply: { active: true, minMatchScore: 80, maxPerDay: 5 }
    });
    Application.find.mockReturnValue({
      select: jest.fn().mockResolvedValue([])
    });
    Job.find.mockResolvedValue([{ _id: 'job1' }, { _id: 'job2' }]);
    Resume.findOne.mockResolvedValue({ skills: ['React'] });
    
    // First job fails, second job passes
    computeFinalScore
      .mockResolvedValueOnce({ score: 70, rationale: null })
      .mockResolvedValueOnce({ score: 85, rationale: 'Good match' });
      
    Application.create.mockResolvedValue({});

    const result = await executeAutoApply('user123');

    expect(result.appliedCount).toBe(1);
    expect(Application.create).toHaveBeenCalledTimes(1);
    expect(Application.create).toHaveBeenCalledWith(expect.objectContaining({ job: 'job2' }));
  });
});
