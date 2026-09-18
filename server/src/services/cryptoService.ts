import crypto from 'crypto';
import { env } from '../config/env';

const ALGORITHM = 'aes-256-gcm';

function getEncryptionKeyBuffer(): Buffer {
  let hexKey = env.ENCRYPTION_KEY;
  if (hexKey.length < 64) {
    hexKey = crypto.createHash('sha256').update(hexKey).digest('hex');
  }
  return Buffer.from(hexKey.slice(0, 64), 'hex');
}

export interface EncryptedData {
  encryptedKey: string;
  iv: string;
  authTag: string;
}

export function encryptApiKey(text: string): EncryptedData {
  const iv = crypto.randomBytes(12);
  const key = getEncryptionKeyBuffer();
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');

  return {
    encryptedKey: encrypted,
    iv: iv.toString('hex'),
    authTag
  };
}

export function decryptApiKey(encryptedKey: string, ivHex: string, authTagHex: string): string {
  const key = getEncryptionKeyBuffer();
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(encryptedKey, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}

export function maskApiKey(key: string): string {
  if (!key || key.length < 8) return '****';
  return `${key.slice(0, 4)}...${key.slice(-4)}`;
}
