/**
 * Encrypted blob structure stored on server
 */
export interface EncryptedDataBlob {
  id: string; // Database ID
  userId: string; // User ID
  salt: string; // Base64: derivation salt
  encryptedDEK: string; // Base64: encrypted data encryption key
  dekNonce: string; // Base64: nonce for DEK encryption
  ciphertext: string; // Base64: encrypted user data
  dataNonce: string; // Base64: nonce for data encryption
  createdAt: string; // ISO timestamp
  updatedAt: string; // ISO timestamp
}

/**
 * User grade data structure
 */
export interface GradeEntry {
  id: string;
  subject: string;
  grade: number;
  schoolYear: string;
  timestamp: number;
}

export interface UserGradeData {
  grades: GradeEntry[];
  schoolYear: string;
  lastUpdated: number;
}

/**
 * Client-side encrypted data (in memory during session)
 */
export interface ClientEncryptedData {
  plaintext: UserGradeData; // Decrypted data (in memory)
  dek: Uint8Array; // Current session DEK (memory)
}