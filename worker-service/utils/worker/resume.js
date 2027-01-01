/** Gets the user's resume onto local disk for upload. */
const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const { API_BASE, WORKER_SECRET } = require('./notify');

/** @returns {{localPath: string|null, tempPath: string|null}} tempPath must be deleted by the caller. */
async function fetchResume(resume, userId, taskId) {
  const none = { localPath: null, tempPath: null };
  if (!resume?.fileUrl) return none;
  if (!/^https?:\/\//i.test(resume.fileUrl)) {
    return { localPath: path.join(__dirname, '../../../server', resume.fileUrl.replace(/^\//, '')), tempPath: null };
  }
  try {
    const resp = resume.fileUrl.includes('res.cloudinary.com')
      ? await fetch(`${API_BASE()}/resume/internal/${userId}/file`, { headers: { 'x-worker-secret': WORKER_SECRET() } })
      : await fetch(resume.fileUrl);
    if (!resp.ok) {
      console.warn(`[Worker] Resume download returned ${resp.status}`);
      return none;
    }
    const tempPath = path.join(os.tmpdir(), `resume_${taskId}.pdf`);
    await fs.writeFile(tempPath, Buffer.from(await resp.arrayBuffer()));
    return { localPath: tempPath, tempPath };
  } catch (err) {
    console.warn('[Worker] Failed to download remote resume:', err.message);
    return none;
  }
}

module.exports = { fetchResume };
