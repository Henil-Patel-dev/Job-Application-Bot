/**
 * cookieCrypto.js
 *
 * AES-256-CBC encryption/decryption for session cookies.
 * Key is derived from the AES_SECRET env var (must be 32 chars / 256-bit).
 */

const crypto = require('crypto');

const ALGORITHM = 'aes-256-cbc';
const IV_LENGTH = 16;

function getKey() {
  const secret = process.env.AES_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('AES_SECRET env var must be at least 32 characters.');
  }
  return Buffer.from(secret.slice(0, 32), 'utf8');
}

/**
 * Encrypts a cookie array to a base64 string.
 * @param {Object[]} cookies - Playwright cookie objects
 * @returns {string} encrypted base64 string
 */
function encryptCookies(cookies) {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);
  const json = JSON.stringify(cookies);
  const encrypted = Buffer.concat([cipher.update(json, 'utf8'), cipher.final()]);
  return iv.toString('hex') + ':' + encrypted.toString('base64');
}

/**
 * Decrypts an encrypted cookie string back to a cookie array.
 * @param {string} encryptedStr
 * @returns {Object[]} cookies
 */
function decryptCookies(encryptedStr) {
  const [ivHex, encryptedB64] = encryptedStr.split(':');
  const iv = Buffer.from(ivHex, 'hex');
  const encryptedBuf = Buffer.from(encryptedB64, 'base64');
  const decipher = crypto.createDecipheriv(ALGORITHM, getKey(), iv);
  const decrypted = Buffer.concat([decipher.update(encryptedBuf), decipher.final()]);
  return JSON.parse(decrypted.toString('utf8'));
}

module.exports = { encryptCookies, decryptCookies };
