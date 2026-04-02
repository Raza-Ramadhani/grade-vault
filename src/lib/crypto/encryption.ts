import sodium from "libsodium-wrappers-sumo";

/**
 * Initialize sodium library (call once on app start)
 */
export const initializeSodium = async () => {
  await sodium.ready;
};

/**
 * Key Derivation: Password → Master Key (using Argon2)
 * Returns: masterKey (32 bytes) and salt (16 bytes)
 */
export const deriveKeyFromPassword = (password: string): {
  masterKey: Uint8Array;
  salt: Uint8Array;
} => {
  // Generate a random salt if not provided
  const salt = sodium.randombytes_buf(16); // 16 bytes = 128 bits

  // Derive master key using Argon2id
  // Parameters: password, salt, opslimit, memlimit, algorithm
  const masterKey = sodium.crypto_pwhash(
    32, // Key length (256 bits)
    password,
    salt,
    sodium.crypto_pwhash_OPSLIMIT_SENSITIVE, // High security for password
    sodium.crypto_pwhash_MEMLIMIT_SENSITIVE,
    sodium.crypto_pwhash_ALG_DEFAULT // Argon2id
  );

  return { masterKey, salt };
};

/**
 * Key Derivation with existing salt (for login)
 */
export const deriveKeyFromPasswordWithSalt = (
  password: string,
  salt: Uint8Array
): Uint8Array => {
  return sodium.crypto_pwhash(
    32,
    password,
    salt,
    sodium.crypto_pwhash_OPSLIMIT_SENSITIVE,
    sodium.crypto_pwhash_MEMLIMIT_SENSITIVE,
    sodium.crypto_pwhash_ALG_DEFAULT
  );
};

/**
 * Generate random Data Encryption Key (DEK)
 */
export const generateDataEncryptionKey = (): Uint8Array => {
  return sodium.randombytes_buf(32); // 256 bits
};

/**
 * Encrypt DEK using Master Key
 * Returns: { encryptedDEK, nonce }
 */
export const encryptDEK = (
  dek: Uint8Array,
  masterKey: Uint8Array
): { encryptedDEK: Uint8Array; nonce: Uint8Array } => {
  const nonce = sodium.randombytes_buf(24); // 24 bytes for XChaCha20-Poly1305

  const encryptedDEK = sodium.crypto_aead_xchacha20poly1305_ietf_encrypt(
    dek,
    null, // Additional data (optional)
    null, // Secret key (we use masterKey)
    nonce,
    masterKey
  );

  return { encryptedDEK, nonce };
};

/**
 * Decrypt DEK using Master Key
 */
export const decryptDEK = (
  encryptedDEK: Uint8Array,
  nonce: Uint8Array,
  masterKey: Uint8Array
): Uint8Array => {
  try {
    const dek = sodium.crypto_aead_xchacha20poly1305_ietf_decrypt(
      null, // Additional data
      encryptedDEK,
      null,
      nonce,
      masterKey
    );
    return dek;
  } catch (error) {
    throw new Error("Failed to decrypt DEK: Invalid master key or corrupted data");
  }
};

/**
 * Encrypt user data using DEK
 * Returns: { ciphertext, nonce }
 */
export const encryptData = (
  data: unknown,
  dek: Uint8Array
): { ciphertext: Uint8Array; nonce: Uint8Array } => {
  const jsonString = JSON.stringify(data);
  const nonce = sodium.randombytes_buf(24);

  const ciphertext = sodium.crypto_aead_xchacha20poly1305_ietf_encrypt(
    jsonString,
    null,
    null,
    nonce,
    dek
  );

  return { ciphertext, nonce };
};

/**
 * Decrypt user data using DEK
 */
export const decryptData = <T = any>(
  ciphertext: Uint8Array,
  nonce: Uint8Array,
  dek: Uint8Array
): T => {
  try {
    const decrypted = sodium.crypto_aead_xchacha20poly1305_ietf_decrypt(
      null,
      ciphertext,
      null,
      nonce,
      dek
    );

    const jsonString = sodium.to_string(decrypted);
    return JSON.parse(jsonString) as T;
  } catch (error) {
    throw new Error("Failed to decrypt data: Invalid DEK or corrupted data");
  }
};

/**
 * Convert Uint8Array to Base64 (for storage)
 */
export const uint8ArrayToBase64 = (data: Uint8Array): string => {
  return sodium.to_base64(data);
};

/**
 * Convert Base64 to Uint8Array (for retrieval)
 */
export const base64ToUint8Array = (base64: string): Uint8Array => {
  return sodium.from_base64(base64);
};

/**
 * One-shot encryption (password-based, for simple cases)
 * Combines key derivation + DEK generation + encryption
 */
export const encryptWithPassword = (
  data: unknown,
  password: string
): {
  salt: string;
  encryptedDEK: string;
  dekNonce: string;
  ciphertext: string;
  dataNonce: string;
} => {
  // Step 1: Derive master key from password
  const { masterKey, salt } = deriveKeyFromPassword(password);

  // Step 2: Generate and encrypt DEK
  const dek = generateDataEncryptionKey();
  const { encryptedDEK, nonce: dekNonce } = encryptDEK(dek, masterKey);

  // Step 3: Encrypt user data
  const { ciphertext, nonce: dataNonce } = encryptData(data, dek);

  // Return as Base64 for storage
  return {
    salt: uint8ArrayToBase64(salt),
    encryptedDEK: uint8ArrayToBase64(encryptedDEK),
    dekNonce: uint8ArrayToBase64(dekNonce),
    ciphertext: uint8ArrayToBase64(ciphertext),
    dataNonce: uint8ArrayToBase64(dataNonce),
  };
};

/**
 * One-shot decryption
 */
export const decryptWithPassword = <T = any>(
  encrypted: {
    salt: string;
    encryptedDEK: string;
    dekNonce: string;
    ciphertext: string;
    dataNonce: string;
  },
  password: string
): T => {
  // Step 1: Derive master key from password using stored salt
  const salt = base64ToUint8Array(encrypted.salt);
  const masterKey = deriveKeyFromPasswordWithSalt(password, salt);

  // Step 2: Decrypt DEK
  const encryptedDEK = base64ToUint8Array(encrypted.encryptedDEK);
  const dekNonce = base64ToUint8Array(encrypted.dekNonce);
  const dek = decryptDEK(encryptedDEK, dekNonce, masterKey);

  // Step 3: Decrypt user data
  const ciphertext = base64ToUint8Array(encrypted.ciphertext);
  const dataNonce = base64ToUint8Array(encrypted.dataNonce);
  const data = decryptData<T>(ciphertext, dataNonce, dek);

  return data;
};