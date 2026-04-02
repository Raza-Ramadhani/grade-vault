"use client";

import { useState, useEffect } from "react";
import { loginUser, loginMultiDevice } from "@/lib/auth/login";
import { addGrade } from "@/lib/auth/update-data";
import { sessionStore } from "@/lib/auth/session";
import { initializeIndexedDB, getCacheStats } from "@/lib/cache/indexeddb";
import { UserGradeData, GradeEntry } from "@/lib/types/encryption";
import { initializeSodium } from "@/lib/crypto/encryption";
import { signupUser } from "@/lib/auth/signup";

export default function GradesDashboard() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [grades, setGrades] = useState<GradeEntry[]>([]);
  const [schoolYear, setSchoolYear] = useState<string>("");
  const [newSubject, setNewSubject] = useState("");
  const [newGrade, setNewGrade] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);
  const [cacheStats, setCacheStats] = useState<string>("");

  // Initialize on mount
  useEffect(() => {
    const init = async () => {
      try {
        await initializeSodium();
        const dbInitialized = await initializeIndexedDB();
        console.log(`IndexedDB initialized: ${dbInitialized}`);

        // Get cache stats for debugging
        const stats = await getCacheStats();
        if (stats) {
          setCacheStats(`Cache: ${stats.count} users, ${stats.totalSize} bytes`);
        }

        // Check if user was previously logged in
        const session = sessionStore.getSession();
        if (session.userId) {
          setIsLoggedIn(true);
          setGrades(session.data?.grades || []);
          setSchoolYear(session.data?.schoolYear || "");
        }
      } catch (error) {
        console.error("Initialization error:", error);
      }
    };

    init();

    // Listen for offline/online events
    window.addEventListener("offline", () => setIsOffline(true));
    window.addEventListener("online", () => setIsOffline(false));

    return () => {
      window.removeEventListener("offline", () => setIsOffline(true));
      window.removeEventListener("online", () => setIsOffline(false));
    };
  }, []);

  // Login handler
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const result = await loginMultiDevice(
        email,
        password,
        navigator.userAgent
      );

      sessionStore.setSession(
        result.userId,
        result.dek,
        result.data,
        result.salt
      );

      setGrades(result.data.grades);
      setSchoolYear(result.data.schoolYear);
      setIsLoggedIn(true);

      const fromCacheMsg = result.fromCache ? " (from cache)" : "";
      console.log(`✓ Login successful${fromCacheMsg}`);
    } catch (err) {
      const errorMsg =
        err instanceof Error ? err.message : "Login failed";
      setError(errorMsg);
      console.error("Login failed:", err);
    } finally {
      setLoading(false);
    }
  };

  // Add grade handler
  const handleAddGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await addGrade(newSubject, newGrade, schoolYear);

      const session = sessionStore.getSession();
      if (session.data) {
        setGrades(session.data.grades);
        setNewSubject("");
        setNewGrade(0);
      }
    } catch (err) {
      const errorMsg =
        err instanceof Error ? err.message : "Failed to add grade";
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  // Logout handler
  const handleLogout = async () => {
    await sessionStore.clear();
    setIsLoggedIn(false);
    setGrades([]);
    setEmail("");
    setPassword("");
  };

  if (!isLoggedIn) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-500 to-purple-600">
        <div className="bg-white p-8 rounded-lg shadow-2xl w-96">
          <h1 className="text-3xl font-bold mb-2 text-center">Grade Tracker</h1>
          <p className="text-center text-gray-600 mb-6">
            Zero-Knowledge Encryption 🔒
          </p>

          {isOffline && (
            <div className="bg-yellow-100 border border-yellow-400 text-yellow-800 px-4 py-2 rounded mb-4">
              ⚠️ You're offline. Login with cached credentials only.
            </div>
          )}

          {error && (
            <div className="bg-red-100 border border-red-400 text-red-800 px-4 py-2 rounded mb-4">
              ❌ {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-500 text-white py-2 rounded-lg hover:bg-blue-600 disabled:bg-gray-400 font-semibold"
            >
              {loading ? "Logging in..." : "Login"}
            </button>
          </form>
                                <form onSubmit={async () => await signupUser('example2@example.com','12345678')}>
                <button type="submit">Signup</button>
            </form>

          {cacheStats && (
            <p className="text-center text-xs text-gray-500 mt-6">
              {cacheStats}
            </p>
          )}
        </div>
      </div>
    );
  }

  const averageGrade =
    grades.length > 0
      ? (grades.reduce((sum, g) => sum + g.grade, 0) / grades.length).toFixed(2)
      : "N/A";

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold">Grade Tracker 📚</h1>
            {isOffline && (
              <p className="text-sm text-yellow-600">📡 Offline Mode</p>
            )}
          </div>
          <button
            onClick={handleLogout}
            className="bg-red-500 text-white px-4 py-2 rounded-lg hover:bg-red-600 font-semibold"
          >
            Logout
          </button>
        </div>

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-800 px-4 py-3 rounded mb-6">
            ❌ {error}
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 gap-4 mb-8">
          <div className="bg-white p-6 rounded-lg shadow">
            <p className="text-gray-600">School Year</p>
            <p className="text-2xl font-bold">{schoolYear}</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow">
            <p className="text-gray-600">Average Grade</p>
            <p className="text-2xl font-bold">{averageGrade}</p>
          </div>
        </div>

        {/* Add Grade Form */}
        <div className="bg-white p-6 rounded-lg shadow mb-8">
          <h2 className="text-xl font-bold mb-4">Add Grade</h2>
          <form onSubmit={handleAddGrade} className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <input
                type="text"
                placeholder="Subject"
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                required
              />
              <input
                type="number"
                placeholder="Grade (0-100)"
                min="0"
                max="100"
                value={newGrade}
                onChange={(e) => setNewGrade(parseFloat(e.target.value))}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                required
              />
              <button
                type="submit"
                disabled={loading}
                className="bg-green-500 text-white py-2 rounded-lg hover:bg-green-600 disabled:bg-gray-400 font-semibold"
              >
                {loading ? "Adding..." : "Add"}
              </button>
            </div>
          </form>
        </div>

        {/* Grades List */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
          {grades.length === 0 ? (
            <div className="p-6 text-center text-gray-500">
              No grades yet. Add your first grade above!
            </div>
          ) : (
            <table className="w-full">
              <thead className="bg-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left font-bold">Subject</th>
                  <th className="px-6 py-3 text-left font-bold">Grade</th>
                  <th className="px-6 py-3 text-left font-bold">School Year</th>
                  <th className="px-6 py-3 text-left font-bold">Date</th>
                </tr>
              </thead>
              <tbody>
                {grades.map((grade) => (
                  <tr key={grade.id} className="border-t hover:bg-gray-50">
                    <td className="px-6 py-3">{grade.subject}</td>
                    <td className="px-6 py-3 font-bold">{grade.grade}</td>
                    <td className="px-6 py-3">{grade.schoolYear}</td>
                    <td className="px-6 py-3 text-sm text-gray-600">
                      {new Date(grade.timestamp).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer */}
        <div className="mt-8 text-center text-sm text-gray-600">
          <p>🔐 Your data is encrypted end-to-end. Only you can access it.</p>
        </div>
      </div>
    </div>
  );
}