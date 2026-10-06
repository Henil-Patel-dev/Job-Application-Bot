const { hashA11yTree } = require('../utils/ai/geminiMapper');

describe('geminiMapper', () => {
  it('should generate consistent md5 hashes for identical a11y trees', () => {
    const tree1 = {
      role: 'WebArea',
      name: 'Dummy Job Form',
      children: [
        { role: 'textbox', name: 'First Name' }
      ]
    };
    
    const tree2 = {
      role: 'WebArea',
      name: 'Dummy Job Form',
      children: [
        { role: 'textbox', name: 'First Name' }
      ]
    };

    const hash1 = hashA11yTree(tree1);
    const hash2 = hashA11yTree(tree2);

    expect(hash1).toBe(hash2);
    expect(typeof hash1).toBe('string');
    expect(hash1.length).toBe(32); // MD5 hex string length
  });

  it('should generate different hashes for different a11y trees', () => {
    const tree1 = { role: 'textbox', name: 'First Name' };
    const tree2 = { role: 'textbox', name: 'Last Name' };

    const hash1 = hashA11yTree(tree1);
    const hash2 = hashA11yTree(tree2);

    expect(hash1).not.toBe(hash2);
  });
});
