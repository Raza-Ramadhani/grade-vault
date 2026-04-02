import {
  deriveKeyFromPassword,
  generateDataEncryptionKey,
  encryptDEK,
  encryptData,
  uint8ArrayToBase64,
} from "@/lib/crypto/encryption";
import { EncryptedDataBlob, UserGradeData } from "@/lib/types/encryption";
import { cacheEncryptedData } from "@/lib/cache/indexeddb";

export const signupUser = async (
  email: string,
  password: string,
  initialData?: UserGradeData
): Promise<{ userId: string; success: boolean }> => {
  try {
    // Step 1: Derive master key from password (browser)
    const { masterKey, salt } = deriveKeyFromPassword(password);

    // Step 2: Generate random DEK (browser)
    const dek = generateDataEncryptionKey();

    // Step 3: Encrypt DEK with master key (browser)
    const { encryptedDEK, nonce: dekNonce } = encryptDEK(dek, masterKey);

    // Step 4: Encrypt initial user data (browser)
    const defaultData: UserGradeData = initialData || {
      grades: [],
      schoolYear: new Date().getFullYear().toString(),
      lastUpdated: Date.now(),
    };

    const { ciphertext, nonce: dataNonce } = encryptData(defaultData, dek);

    const saltBase64 = uint8ArrayToBase64(salt);
    const encryptedBlob = {
      salt: saltBase64,
      encryptedDEK: uint8ArrayToBase64(encryptedDEK),
      dekNonce: uint8ArrayToBase64(dekNonce),
      ciphertext: uint8ArrayToBase64(ciphertext),
      dataNonce: uint8ArrayToBase64(dataNonce),
    };

    // Step 5: Send encrypted blob to server
    const response = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        encryptedBlob,
      }),
    });

    if (!response.ok) {
      throw new Error("Signup failed");
    }

    const result = await response.json();

    // Step 6: Cache to IndexedDB for offline access
    try {
      await cacheEncryptedData(result.userId, defaultData, saltBase64);
      console.log("✓ Signup data cached to IndexedDB");
    } catch (error) {
      console.error("Failed to cache signup data:", error);
      // Continue - signup was successful even if cache failed
    }

    return { userId: result.userId, success: true };
  } catch (error) {
    console.error("Signup error:", error);
    throw error;
  }
};