import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import CryptoJS from 'crypto-js';

const KEY_STORAGE_KEY = 'hakuna_local_db_encryption_key';
const IV_HEX_LENGTH = 32; // 16 bytes

let cachedKeyHex: string | null = null;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function getOrCreateKey(): Promise<string> {
  if (cachedKeyHex) {
    return cachedKeyHex;
  }

  let key = await SecureStore.getItemAsync(KEY_STORAGE_KEY);
  if (!key) {
    const randomBytes = await Crypto.getRandomBytesAsync(32);
    key = bytesToHex(randomBytes);
    await SecureStore.setItemAsync(KEY_STORAGE_KEY, key);
  }

  cachedKeyHex = key;
  return key;
}

/**
 * Encrypts a field for storage in the local Hakuna SQLite database (AES-256-CBC,
 * random IV per call). Used for sensitive health/contact data that isn't queried
 * via LIKE — cpf/nome/telefone stay plaintext elsewhere since they back local
 * search and encrypting them would need a blind index (same tradeoff as the
 * backend's deferred CPF-encryption work).
 */
export async function encryptLocalField(plaintext: string | null | undefined): Promise<string | null> {
  if (plaintext === null || plaintext === undefined || plaintext === '') {
    return null;
  }

  const keyHex = await getOrCreateKey();
  const key = CryptoJS.enc.Hex.parse(keyHex);
  const ivBytes = await Crypto.getRandomBytesAsync(16);
  const ivHex = bytesToHex(ivBytes);
  const iv = CryptoJS.enc.Hex.parse(ivHex);

  const encrypted = CryptoJS.AES.encrypt(plaintext, key, {
    iv,
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7,
  });

  return `${ivHex}:${encrypted.toString()}`;
}

/**
 * Decrypts a field written by encryptLocalField(). Rows written before this
 * encryption layer existed are still plain text (no "hex-iv:ciphertext" shape)
 * — those are returned as-is so existing local data isn't lost on app update.
 */
export async function decryptLocalField(payload: string | null | undefined): Promise<string | null> {
  if (payload === null || payload === undefined || payload === '') {
    return payload ?? null;
  }

  const separatorIndex = payload.indexOf(':');
  const ivHex = separatorIndex >= 0 ? payload.slice(0, separatorIndex) : '';
  const isEncryptedShape = ivHex.length === IV_HEX_LENGTH && /^[0-9a-f]+$/i.test(ivHex);
  if (!isEncryptedShape) {
    return payload;
  }

  try {
    const keyHex = await getOrCreateKey();
    const key = CryptoJS.enc.Hex.parse(keyHex);
    const iv = CryptoJS.enc.Hex.parse(ivHex);
    const ciphertext = payload.slice(separatorIndex + 1);

    const decrypted = CryptoJS.AES.decrypt(ciphertext, key, {
      iv,
      mode: CryptoJS.mode.CBC,
      padding: CryptoJS.pad.Pkcs7,
    });

    return decrypted.toString(CryptoJS.enc.Utf8);
  } catch {
    return null;
  }
}
