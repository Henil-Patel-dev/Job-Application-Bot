const { computeMatchScore, computeFinalScore } = require('./score');

describe('Score Utilities', () => {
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

  describe('computeFinalScore', () => {
    it('returns keyword score directly if >= 60', async () => {
      const resume = { skills: ['React', 'Node', 'Mongo'] };
      const job = { skills: ['React', 'Node', 'Mongo'] }; // keyword score 100
      
      const mockScorer = jest.fn();
      
      const result = await computeFinalScore(resume, job, mockScorer);
      
      expect(result).toEqual({ score: 100, rationale: null });
      expect(mockScorer).not.toHaveBeenCalled();
    });

    it('calls semanticScorer if keyword score < 60 and returns the higher score', async () => {
      const resume = { skills: ['React'], extractedText: 'I know React' };
      const job = { skills: ['React', 'Node', 'Mongo'], description: 'Need full stack' }; // keyword score 33
      
      const mockScorer = jest.fn().mockResolvedValue({ score: 80, rationale: 'Semantic match' });
      
      const result = await computeFinalScore(resume, job, mockScorer);
      
      expect(mockScorer).toHaveBeenCalledWith('I know React', 'Need full stack');
      expect(result).toEqual({ score: 80, rationale: 'Semantic match' });
    });

    it('returns keyword score if semanticScorer fails or returns null', async () => {
      const resume = { skills: ['React'], extractedText: 'I know React' };
      const job = { skills: ['React', 'Node', 'Mongo'], description: 'Need full stack' }; // keyword score 33
      
      const mockScorer = jest.fn().mockResolvedValue(null);
      
      const result = await computeFinalScore(resume, job, mockScorer);
      
      expect(result).toEqual({ score: 33, rationale: null });
    });
  });
});
