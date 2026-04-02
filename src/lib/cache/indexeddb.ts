import { UserGradeData } from "@/lib/types/encryption";

const DB_NAME = "grade-tracker-encrypted-db";
const STORE_NAME = "user-data";
const VERSION = 1;

interface CachedDataEntry {
  userId: string;
  plaintext: UserGradeData;
  timestamp: number;
  salt: string; // Store salt for verification
}

/**
 * Get or create IndexedDB instance
 */
const getDatabase = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, VERSION);

    request.onerror = () => {
      reject(new Error(`IndexedDB error: ${request.error}`));
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;

      // Create object store if it doesn't exist
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "userId" });
        store.createIndex("timestamp", "timestamp", { unique: false });
      }
    };
  });
};

/**
 * Cache decrypted user data to IndexedDB
 * Called after successful login or data update
 */
export const cacheEncryptedData = async (
  userId: string,
  plaintext: UserGradeData,
  salt: string
): Promise<void> => {
  try {
    const db = await getDatabase();
    const transaction = db.transaction([STORE_NAME], "readwrite");
    const store = transaction.objectStore(STORE_NAME);

    const entry: CachedDataEntry = {
      userId,
      plaintext,
      timestamp: Date.now(),
      salt,
    };

    return new Promise((resolve, reject) => {
      const request = store.put(entry);

      request.onsuccess = () => {
        console.log(`✓ Cached data for user ${userId}`);
        resolve();
      };

      request.onerror = () => {
        reject(
          new Error(`Failed to cache data: ${request.error}`)
        );
      };
    });
  } catch (error) {
    console.error("Cache error:", error);
    // Don't throw - caching failure shouldn't block the app
  }
};

/**
 * Retrieve cached user data from IndexedDB
 * Returns null if not found or cache is stale
 */
export const getCachedData = async (
  userId: string,
  maxAge: number = 24 * 60 * 60 * 1000 // 24 hours default
): Promise<{ plaintext: UserGradeData; salt: string } | null> => {
  try {
    const db = await getDatabase();
    const transaction = db.transaction([STORE_NAME], "readonly");
    const store = transaction.objectStore(STORE_NAME);

    return new Promise((resolve, reject) => {
      const request = store.get(userId);

      request.onsuccess = () => {
        const entry = request.result as CachedDataEntry | undefined;

        if (!entry) {
          resolve(null);
          return;
        }

        // Check if cache is stale
        const age = Date.now() - entry.timestamp;
        if (age > maxAge) {
          console.log(`Cache expired for user ${userId}`);
          resolve(null);
          return;
        }

        console.log(`✓ Retrieved cached data for user ${userId}`);
        resolve({
          plaintext: entry.plaintext,
          salt: entry.salt,
        });
      };

      request.onerror = () => {
        reject(
          new Error(`Failed to retrieve cache: ${request.error}`)
        );
      };
    });
  } catch (error) {
    console.error("Cache retrieval error:", error);
    return null;
  }
};

/**
 * Clear cache for specific user
 * Called on logout
 */
export const clearUserCache = async (userId: string): Promise<void> => {
  try {
    const db = await getDatabase();
    const transaction = db.transaction([STORE_NAME], "readwrite");
    const store = transaction.objectStore(STORE_NAME);

    return new Promise((resolve, reject) => {
      const request = store.delete(userId);

      request.onsuccess = () => {
        console.log(`✓ Cleared cache for user ${userId}`);
        resolve();
      };

      request.onerror = () => {
        reject(new Error(`Failed to clear cache: ${request.error}`));
      };
    });
  } catch (error) {
    console.error("Cache clear error:", error);
  }
};

/**
 * Clear all cached data
 * Called on app reset or user preference
 */
export const clearAllCache = async (): Promise<void> => {
  try {
    const db = await getDatabase();
    const transaction = db.transaction([STORE_NAME], "readwrite");
    const store = transaction.objectStore(STORE_NAME);

    return new Promise((resolve, reject) => {
      const request = store.clear();

      request.onsuccess = () => {
        console.log("✓ Cleared all cache");
        resolve();
      };

      request.onerror = () => {
        reject(new Error(`Failed to clear all cache: ${request.error}`));
      };
    });
  } catch (error) {
    console.error("Cache clear error:", error);
  }
};

/**
 * Get cache statistics (for debugging)
 */
export const getCacheStats = async (): Promise<{
  count: number;
  totalSize: number;
  entries: Array<{ userId: string; age: number }>;
} | null> => {
  try {
    const db = await getDatabase();
    const transaction = db.transaction([STORE_NAME], "readonly");
    const store = transaction.objectStore(STORE_NAME);

    return new Promise((resolve, reject) => {
      const request = store.getAll();

      request.onsuccess = () => {
        const entries = request.result as CachedDataEntry[];
        const stats = {
          count: entries.length,
          totalSize: JSON.stringify(entries).length,
          entries: entries.map((e) => ({
            userId: e.userId,
            age: Date.now() - e.timestamp,
          })),
        };
        resolve(stats);
      };

      request.onerror = () => {
        reject(new Error(`Failed to get stats: ${request.error}`));
      };
    });
  } catch (error) {
    console.error("Stats error:", error);
    return null;
  }
};

/**
 * Initialize IndexedDB on app start
 * Returns true if successful
 */
export const initializeIndexedDB = async (): Promise<boolean> => {
  try {
    // Check browser support
    if (!indexedDB) {
      console.warn("IndexedDB not supported in this browser");
      return false;
    }

    // Try to open database to verify it works
    const db = await getDatabase();
    console.log("✓ IndexedDB initialized successfully");
    return true;
  } catch (error) {
    console.error("IndexedDB initialization failed:", error);
    return false;
  }
};