const cloudinary = require('cloudinary').v2;

function extractRawPublicId(fileUrl) {
  if (!fileUrl || typeof fileUrl !== 'string') return null;
  const match = fileUrl.match(/\/raw\/upload\/(?:v\d+\/)?(.+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

async function fetchPdfBuffer(fileUrl) {
  const publicId = extractRawPublicId(fileUrl);
  const targetUrl =
    publicId && fileUrl.includes('res.cloudinary.com')
      ? cloudinary.utils.private_download_url(publicId, '', {
          resource_type: 'raw',
          type: 'upload',
          expires_at: Math.floor(Date.now() / 1000) + 120,
        })
      : fileUrl;

  const resp = await fetch(targetUrl, { signal: AbortSignal.timeout(15000) });
  if (!resp.ok) {
    return { ok: false, status: resp.status };
  }
  const buffer = Buffer.from(await resp.arrayBuffer());
  return { ok: true, status: 200, buffer };
}

async function streamPdfResponse(res, fileUrl, rawName = 'document.pdf') {
  const safeName = String(rawName || 'document').replace(/[^a-zA-Z0-9._-]/g, '_');
  const filename = safeName.toLowerCase().endsWith('.pdf') ? safeName : `${safeName}.pdf`;
  const result = await fetchPdfBuffer(fileUrl);
  if (!result.ok) {
    return res.status(result.status === 404 ? 404 : 502).json({ message: 'Failed to retrieve PDF from storage' });
  }
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.send(result.buffer);
}

module.exports = { extractRawPublicId, fetchPdfBuffer, streamPdfResponse };
