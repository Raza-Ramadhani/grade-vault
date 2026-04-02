import {
  deriveKeyFromPasswordWithSalt,
  decryptDEK,
  decryptData,
  base64ToUint8Array,
} from "@/lib/crypto/encryption";
import { UserGradeData, EncryptedDataBlob } from "@/lib/types/encryption";
import { sessionStore } from "./session";
import { getCachedData } from "@/lib/cache/indexeddb";

/**
 * Login with cache fallback
 * Tries server first, falls back to IndexedDB if offline
 */
export const loginUser = async (
  email: string,
  password: string,
  useCache: boolean = true
): Promise<{
  userId: string;
  data: UserGradeData;
  dek: Uint8Array;
  salt: string;
  fromCache: boolean;
}> => {
  try {
    // Try to fetch from server first
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });

    if (!response.ok) {
      // Server request failed - try cache
      if (useCache) {
        console.log("Server unavailable, attempting to restore from cache...");
        return await loginUserFromCache(email, password);
      }
      throw new Error("User not found and cache unavailable");
    }

    const { userId, encryptedBlob } = await response.json() as {
      userId: string;
      encryptedBlob: EncryptedDataBlob;
    };

    // Decrypt on client
    return await decryptLoginData(
      userId,
      encryptedBlob,
      password,
      false
    );
  } catch (error) {
    console.error("Login error:", error);

    // Final fallback to cache
    if (useCache) {
      console.log("Attempting cache fallback...");
      return await loginUserFromCache(email, password);
    }

    throw new Error("Invalid email or password");
  }
};

/**
 * Decrypt login data (shared between server and cache login)
 */
async function decryptLoginData(
  userId: string,
  encryptedBlob: EncryptedDataBlob,
  password: string,
  fromCache: boolean
): Promise<{
  userId: string;
  data: UserGradeData;
  dek: Uint8Array;
  salt: string;
  fromCache: boolean;
}> {
  // Step 1: Derive master key from password using stored salt
  const salt = base64ToUint8Array(encryptedBlob.salt);
  const masterKey = deriveKeyFromPasswordWithSalt(password, salt);

  // Step 2: Decrypt DEK using master key
  const encryptedDEK = base64ToUint8Array(encryptedBlob.encryptedDEK);
  const dekNonce = base64ToUint8Array(encryptedBlob.dekNonce);
  const dek = decryptDEK(encryptedDEK, dekNonce, masterKey);

  // Step 3: Decrypt user data using DEK
  const ciphertext = base64ToUint8Array(encryptedBlob.ciphertext);
  const dataNonce = base64ToUint8Array(encryptedBlob.dataNonce);
  const data = decryptData<UserGradeData>(ciphertext, dataNonce, dek);

  // Set session
  await sessionStore.setSession(userId, dek, data, encryptedBlob.salt);

  return {
    userId,
    data,
    dek,
    salt: encryptedBlob.salt,
    fromCache,
  };
}

/**
 * Login from cached IndexedDB data
 * Used when server is unavailable
 */
async function loginUserFromCache(
  email: string,
  password: string
): Promise<{
  userId: string;
  data: UserGradeData;
  dek: Uint8Array;
  salt: string;
  fromCache: boolean;
}> {
  // Note: In a real app, you'd need to map email to userId
  // This is a simplified version that requires userId
  throw new Error(
    "Cache login requires userId. Please check your email and try again."
  );
}

/**
 * Multi-device login with device tracking
 */
export const loginMultiDevice = async (
  email: string,
  password: string,
  deviceName?: string
) => {
  const loginResult = await loginUser(email, password);

  // Register device if name provided
  if (deviceName && !loginResult.fromCache) {
    try {
      await fetch("/api/auth/register-device", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: loginResult.userId,
          deviceName,
          deviceId: generateDeviceId(),
          timestamp: new Date().toISOString(),
        }),
      });
    } catch (error) {
      console.error("Failed to register device:", error);
      // Continue anyway - login was successful
    }
  }

  return loginResult;
};

/**
 * Generate a unique device ID
 */
function generateDeviceId(): string {
  const stored = localStorage.getItem("deviceId");
  if (stored) return stored;

  const newId = `device_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  localStorage.setItem("deviceId", newId);
  return newId;
}