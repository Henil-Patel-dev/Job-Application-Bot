// One-shot idempotent seed: imports Surat IT companies JSON into MongoDB Company collection.
// Usage: node server/scripts/seedSuratCompanies.js [path/to/surat_companies.json]
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Company = require('../models/Company');

function parseStack(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map(String).filter(Boolean);
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
  } catch {}
  return String(raw).split(',').map((s) => s.trim()).filter(Boolean);
}

async function run() {
  const inputPath = process.argv[2] || path.join(__dirname, '../data/surat_companies.json');
  if (!fs.existsSync(inputPath)) {
    throw new Error(`Missing seed JSON: ${inputPath}`);
  }
  const rows = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 8000 });

  let upserted = 0;
  for (const r of rows) {
    const dom = String(r.root_domain || '').replace(/^https?:\/\//i, '').replace(/\/+$/, '').trim().toLowerCase();
    if (!dom) continue;
    const rawUrl = String(r.website_url || '').trim();
    const websiteUrl = (!rawUrl || /google\.com\/(goto|url)/i.test(rawUrl)) ? `https://${dom}` : rawUrl;
    const hiringActive = ['1', 'true', 'yes'].includes(String(r.hiring_active || '').toLowerCase());
    const mxValid = ['1', 'true', 'yes'].includes(String(r.mx_valid || '').toLowerCase());

    await Company.updateOne(
      { rootDomain: dom },
      {
        $set: {
          name: String(r.company_name || dom).trim().slice(0, 200),
          source: 'surat_it_db',
          companyType: String(r.company_type || ''),
          locality: String(r.locality || ''),
          websiteUrl,
          linkedinUrl: String(r.linkedin_url || ''),
          genericEmail: String(r.generic_email || ''),
          techStack: parseStack(r.tech_stack),
          hiringActive,
          mxValid,
          confidenceTier: String(r.confidence_tier || ''),
          status: String(r.status || 'ACTIVE'),
        },
      },
      { upsert: true }
    );
    upserted += 1;
  }

  const total = await Company.countDocuments({});
  const hiring = await Company.countDocuments({ hiringActive: true });
  console.log(`[seed] Processed ${upserted} rows → MongoDB companies: ${total} total, ${hiring} hiringActive.`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('[seed] Failed:', err.message);
  process.exit(1);
});
