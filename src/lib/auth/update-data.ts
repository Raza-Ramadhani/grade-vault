import {
  encryptData,
  uint8ArrayToBase64,
  base64ToUint8Array,
} from "@/lib/crypto/encryption";
import { UserGradeData } from "@/lib/types/encryption";
import { sessionStore } from "./session";

/**
 * Update user data and re-encrypt
 * The DEK remains the same, only the data is re-encrypted
 */
export const updateGradeData = async (
  newData: UserGradeData
): Promise<void> => {
  const session = sessionStore.getSession();

  if (!session.userId || !session.dek) {
    throw new Error("Not authenticated");
  }

  // Re-encrypt new data with the same DEK
  const { ciphertext, nonce: dataNonce } = encryptData(newData, session.dek);

  // Send to server
  const response = await fetch("/api/grades/update", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      "X-Session-Token": sessionStore.getSessionToken() || "",
    },
    body: JSON.stringify({
      userId: session.userId,
      ciphertext: uint8ArrayToBase64(ciphertext),
      dataNonce: uint8ArrayToBase64(dataNonce),
      // Salt and encryptedDEK remain unchanged
    }),
  });

  if (!response.ok) {
    throw new Error("Failed to update grades");
  }

  // Update local session
  sessionStore.setSession(session.userId, session.dek, newData);
};

/**
 * Add a grade entry
 */
export const addGrade = async (
  subject: string,
  grade: number,
  schoolYear: string
): Promise<void> => {
  const session = sessionStore.getSession();

  if (!session.data) {
    throw new Error("Not authenticated");
  }

  const updatedData: UserGradeData = {
    ...session.data,
    grades: [
      ...session.data.grades,
      {
        id: `grade_${Date.now()}`,
        subject,
        grade,
        schoolYear,
        timestamp: Date.now(),
      },
    ],
    lastUpdated: Date.now(),
  };

  await updateGradeData(updatedData);
};