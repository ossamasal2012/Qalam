/**
 * Client-side AES-256-GCM + PBKDF2-SHA-256 backup encryption using the standard Web Crypto API.
 * Uses a fresh random 16-byte salt and 12-byte IV per export with zero hardcoded secrets.
 */

export interface EncryptedBackupEnvelope {
  format: 'qalam-encrypted-backup';
  version: 1;
  alg: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA-256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
}

const DEFAULT_ITERATIONS = 250_000;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(password: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return globalThis.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    {name: 'AES-GCM', length: 256},
    false,
    ['encrypt', 'decrypt']
  );
}

export function isEncryptedBackupEnvelope(obj: unknown): obj is EncryptedBackupEnvelope {
  if (!obj || typeof obj !== 'object') return false;
  const o = obj as Record<string, unknown>;
  return (
    o.format === 'qalam-encrypted-backup' &&
    o.version === 1 &&
    o.alg === 'AES-256-GCM' &&
    typeof o.salt === 'string' &&
    typeof o.iv === 'string' &&
    typeof o.ciphertext === 'string' &&
    typeof o.iterations === 'number'
  );
}

export async function encryptBackupPayload(
  plaintextJson: string,
  password: string,
  iterations = DEFAULT_ITERATIONS
): Promise<EncryptedBackupEnvelope> {
  if (!password || password.length < 4) {
    throw new Error('Password must be at least 4 characters.');
  }
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(password, salt, iterations);
  const enc = new TextEncoder();
  const cipherBuf = await globalThis.crypto.subtle.encrypt(
    {name: 'AES-GCM', iv: iv as unknown as BufferSource},
    key,
    enc.encode(plaintextJson)
  );
  return {
    format: 'qalam-encrypted-backup',
    version: 1,
    alg: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA-256',
    iterations,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuf)),
  };
}

export async function decryptBackupPayload(
  envelope: EncryptedBackupEnvelope,
  password: string
): Promise<string> {
  if (!isEncryptedBackupEnvelope(envelope)) {
    throw new Error('Invalid encrypted backup envelope.');
  }
  const salt = base64ToBytes(envelope.salt);
  const iv = base64ToBytes(envelope.iv);
  const ciphertext = base64ToBytes(envelope.ciphertext);
  const key = await deriveAesKey(password, salt, envelope.iterations);
  const plainBuf = await globalThis.crypto.subtle.decrypt(
    {name: 'AES-GCM', iv: iv as unknown as BufferSource},
    key,
    ciphertext as unknown as BufferSource
  );
  return new TextDecoder().decode(plainBuf);
}
