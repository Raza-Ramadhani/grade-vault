import { UserGradeData } from "@/lib/types/encryption";
import {
  cacheEncryptedData,
  getCachedData,
  clearUserCache,
} from "@/lib/cache/indexeddb";
import crypto from "crypto";

/**
 * Client-side session store (in-memory)
 * Integrates with IndexedDB for persistence
 */
class SessionStore {
  private userId: string | null = null;
  private dek: Uint8Array | null = null;
  private data: UserGradeData | null = null;
  private sessionToken: string | null = null;
  private salt: string | null = null;

  /**
   * Set session after successful login
   * Also caches data to IndexedDB
   */
  async setSession(
    userId: string,
    dek: Uint8Array,
    data: UserGradeData,
    salt: string
  ) {
    this.userId = userId;
    this.dek = dek;
    this.data = data;
    this.salt = salt;
    this.sessionToken = this.generateSessionToken();

    // Cache to IndexedDB for offline access
    try {
      await cacheEncryptedData(userId, data, salt);
      console.log("✓ Session data cached to IndexedDB");
    } catch (error) {
      console.error("Failed to cache session:", error);
      // Continue anyway - in-memory session still works
    }
  }

  /**
   * Restore session from IndexedDB cache
   * Useful for detecting if user was previously logged in
   */
  async restoreFromCache(userId: string): Promise<boolean> {
    try {
      const cached = await getCachedData(userId);

      if (!cached) {
        return false;
      }

      this.userId = userId;
      this.data = cached.plaintext;
      this.salt = cached.salt;
      this.sessionToken = this.generateSessionToken();

      console.log("✓ Session restored from cache");
      return true;
    } catch (error) {
      console.error("Failed to restore from cache:", error);
      return false;
    }
  }

  getSession() {
    return { 
      userId: this.userId, 
      dek: this.dek, 
      data: this.data,
      salt: this.salt 
    };
  }

  getDEK(): Uint8Array | null {
    return this.dek;
  }

  getData(): UserGradeData | null {
    return this.data;
  }

  getSessionToken(): string | null {
    return this.sessionToken;
  }

  getUserId(): string | null {
    return this.userId;
  }

  isAuthenticated(): boolean {
    return !!this.userId && !!this.dek;
  }

  /**
   * Clear session and cache
   * Called on logout
   */
  async clear() {
    if (this.userId) {
      try {
        await clearUserCache(this.userId);
      } catch (error) {
        console.error("Failed to clear cache on logout:", error);
      }
    }

    this.userId = null;
    this.dek = null;
    this.data = null;
    this.sessionToken = null;
    this.salt = null;
  }

  /**
   * Update data in-memory and IndexedDB
   */
  async updateData(newData: UserGradeData) {
    this.data = newData;

    if (this.userId && this.salt) {
      try {
        await cacheEncryptedData(this.userId, newData, this.salt);
      } catch (error) {
        console.error("Failed to update cache:", error);
      }
    }
  }

  private generateSessionToken(): string {
    // Generate a random token for the session
    return crypto.randomBytes(32).toString("hex");
  }
}

export const sessionStore = new SessionStore();