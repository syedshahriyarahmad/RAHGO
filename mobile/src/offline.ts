import * as SQLite from "expo-sqlite";
import type { Opportunity, SavedItem } from "./types";

let database: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDatabase() {
  if (!database) {
    database = (async () => {
      const db = await SQLite.openDatabaseAsync("rahgo-offline.db");
      await db.execAsync("PRAGMA journal_mode = WAL;");
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS saved_opportunities (
          opportunity_id TEXT PRIMARY KEY NOT NULL,
          payload TEXT NOT NULL,
          cached_at TEXT NOT NULL
        );
      `);
      return db;
    })();
  }
  return database;
}

export async function cacheSavedItems(items: SavedItem[]) {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.execAsync("DELETE FROM saved_opportunities;");
    for (const item of items) {
      await db.runAsync(
        "INSERT OR REPLACE INTO saved_opportunities (opportunity_id,payload,cached_at) VALUES (?,?,?)",
        item.opportunity.id,
        JSON.stringify(item),
        new Date().toISOString(),
      );
    }
  });
}

export async function addSavedItemToCache(opportunity: Opportunity) {
  const db = await getDatabase();
  await db.runAsync(
    "INSERT OR REPLACE INTO saved_opportunities (opportunity_id,payload,cached_at) VALUES (?,?,?)",
    opportunity.id,
    JSON.stringify({saved_at:new Date().toISOString(),opportunity}),
    new Date().toISOString(),
  );
}

export async function removeSavedItemFromCache(opportunityId: string) {
  const db = await getDatabase();
  await db.runAsync("DELETE FROM saved_opportunities WHERE opportunity_id = ?", opportunityId);
}

export async function getSavedItemsOffline(): Promise<SavedItem[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{payload:string}>(
    "SELECT payload FROM saved_opportunities ORDER BY cached_at DESC",
  );
  return rows.map(row => JSON.parse(row.payload) as SavedItem);
}
