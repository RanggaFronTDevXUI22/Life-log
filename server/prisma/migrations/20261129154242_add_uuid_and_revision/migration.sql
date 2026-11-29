-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_JournalEntry" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "uuid" TEXT,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "type" TEXT NOT NULL,
    "periodKey" TEXT NOT NULL,
    "periodStart" TEXT NOT NULL,
    "periodEnd" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "templateName" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "templateId" INTEGER,
    CONSTRAINT "JournalEntry_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "JournalTemplate" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_JournalEntry" ("createdAt", "id", "periodEnd", "periodKey", "periodStart", "status", "templateId", "templateName", "type", "updatedAt") SELECT "createdAt", "id", "periodEnd", "periodKey", "periodStart", "status", "templateId", "templateName", "type", "updatedAt" FROM "JournalEntry";
DROP TABLE "JournalEntry";
ALTER TABLE "new_JournalEntry" RENAME TO "JournalEntry";
CREATE UNIQUE INDEX "JournalEntry_uuid_key" ON "JournalEntry"("uuid");
CREATE INDEX "JournalEntry_periodStart_idx" ON "JournalEntry"("periodStart");
CREATE UNIQUE INDEX "JournalEntry_type_periodKey_key" ON "JournalEntry"("type", "periodKey");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
