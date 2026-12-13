/**
 * cookieCrypto.js
 *
 * AES-256-GCM authenticated encryption/decryption for session cookies.
 */

const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;

function getKey() {
  const secret = process.env.AES_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('AES_SECRET env var must be at least 32 characters.');
  }
  return crypto.createHash('sha256').update(secret).digest();
}

function encryptCookies(cookies) {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(cookies), 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('base64')}`;
}

function decryptCookies(encryptedStr) {
  const parts = String(encryptedStr || '').split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted cookie format.');
  }
  const [ivHex, authTagHex, encryptedB64] = parts;
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const encryptedBuf = Buffer.from(encryptedB64, 'base64');
  const decipher = crypto.createDecipheriv(ALGORITHM, getKey(), iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(encryptedBuf), decipher.final()]);
  return JSON.parse(decrypted.toString('utf8'));
}

module.exports = { encryptCookies, decryptCookies };
