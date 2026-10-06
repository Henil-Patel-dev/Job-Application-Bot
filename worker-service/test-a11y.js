require('dotenv').config();
const path = require('path');
const { extractA11yTree } = require('./utils/ai/a11yExtractor');
const { mapFields, hashA11yTree } = require('./utils/ai/geminiMapper');

async function runTest() {
  console.log('--- Starting A11y Pipeline Test ---');
  const url = `file://${path.resolve(__dirname, 'dummy-form.html')}`;

  try {
    console.log('Extracting A11y tree from:', url);
    const a11yTree = await extractA11yTree(url);
    console.log('Extracted Tree successfully.');

    const hash = hashA11yTree(a11yTree);
    console.log('A11y Tree Hash:', hash);

    const dummyProfileSchema = {
      firstName: 'string',
      lastName: 'string',
      email: 'string',
      resumeText: 'string'
    };

    console.log('Sending to Gemini for mapping...');
    const mapping = await mapFields(a11yTree, dummyProfileSchema);
    console.log('Mapping Result:');
    console.log(JSON.stringify(mapping, null, 2));

    console.log('--- Test Complete ---');
  } catch (err) {
    console.error('Test Failed:', err);
  }
}

runTest();
