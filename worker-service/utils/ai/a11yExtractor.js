const { chromium } = require('playwright');

/**
 * Extracts the Accessibility (A11y) tree from a given URL or page.
 * @param {string} url - The URL to visit (optional if passing an existing page).
 * @returns {Promise<Object>} The A11y tree snapshot.
 */
async function extractA11yTree(url) {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  try {
    await page.goto(url, { waitUntil: 'networkidle' });

    // Snapshot the entire accessibility tree (ARIA snapshot YAML string)
    const snapshot = await page.locator('body').ariaSnapshot();
    return snapshot;
  } finally {
    await browser.close();
  }
}

module.exports = {
  extractA11yTree
};
