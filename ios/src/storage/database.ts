/**
 * Local SQLite database for offline storage.
 *
 * Mirrors the backend schema. Used for offline-first operation:
 * data is stored locally, then synced when connected.
 */
import * as SQLite from "expo-sqlite";

let _db: SQLite.SQLiteDatabase | null = null;

export function getDatabase(): SQLite.SQLiteDatabase {
  if (!_db) {
    _db = SQLite.openDatabaseSync("studai.db");
    initializeSchema(_db);
  }
  return _db;
}

function initializeSchema(db: SQLite.SQLiteDatabase) {
  db.execSync(`
    CREATE TABLE IF NOT EXISTS notebooks (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      icon TEXT DEFAULT '📓',
      sort_order INTEGER DEFAULT 0,
      created_at TEXT,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS topics (
      id TEXT PRIMARY KEY,
      notebook_id TEXT,
      parent_id TEXT,
      path TEXT DEFAULT '',
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      icon TEXT DEFAULT '📝',
      sort_order INTEGER DEFAULT 0,
      created_at TEXT,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS flashcards (
      id TEXT PRIMARY KEY,
      concept_id TEXT,
      topic_id TEXT NOT NULL,
      card_type TEXT NOT NULL DEFAULT 'basic',
      front TEXT NOT NULL DEFAULT '',
      back TEXT NOT NULL DEFAULT '',
      options TEXT,
      correct_answer TEXT,
      explanation TEXT,
      source TEXT DEFAULT 'manual',
      created_at TEXT,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS review_items (
      id TEXT PRIMARY KEY,
      flashcard_id TEXT NOT NULL,
      topic_id TEXT NOT NULL,
      fsrs_state TEXT DEFAULT '{}',
      next_review_at TEXT,
      total_reviews INTEGER DEFAULT 0,
      total_lapses INTEGER DEFAULT 0,
      is_suspended INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS user_preferences (
      key TEXT PRIMARY KEY,
      value TEXT
    );
  `);
}

export async function closeDatabase() {
  if (_db) {
    await _db.closeAsync();
    _db = null;
  }
}
