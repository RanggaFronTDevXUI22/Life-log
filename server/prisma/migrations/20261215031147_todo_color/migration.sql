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
    "color" TEXT NOT NULL DEFAULT '',
    "updatedAt" DATETIME NOT NULL,
    "templateId" INTEGER,
    CONSTRAINT "JournalEntry_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "JournalTemplate" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_JournalEntry" ("createdAt", "id", "periodEnd", "periodKey", "periodStart", "revision", "status", "templateId", "templateName", "type", "updatedAt", "uuid") SELECT "createdAt", "id", "periodEnd", "periodKey", "periodStart", "revision", "status", "templateId", "templateName", "type", "updatedAt", "uuid" FROM "JournalEntry";
DROP TABLE "JournalEntry";
ALTER TABLE "new_JournalEntry" RENAME TO "JournalEntry";
CREATE UNIQUE INDEX "JournalEntry_uuid_key" ON "JournalEntry"("uuid");
CREATE INDEX "JournalEntry_periodStart_idx" ON "JournalEntry"("periodStart");
CREATE UNIQUE INDEX "JournalEntry_type_periodKey_key" ON "JournalEntry"("type", "periodKey");
CREATE TABLE "new_JournalTemplate" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "type" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "color" TEXT NOT NULL DEFAULT '',
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_JournalTemplate" ("createdAt", "id", "isActive", "name", "type", "updatedAt") SELECT "createdAt", "id", "isActive", "name", "type", "updatedAt" FROM "JournalTemplate";
DROP TABLE "JournalTemplate";
ALTER TABLE "new_JournalTemplate" RENAME TO "JournalTemplate";
CREATE INDEX "JournalTemplate_type_idx" ON "JournalTemplate"("type");
CREATE TABLE "new_LearnNote" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "date" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "body" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "color" TEXT NOT NULL DEFAULT '',
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_LearnNote" ("body", "createdAt", "date", "id", "title", "updatedAt") SELECT "body", "createdAt", "date", "id", "title", "updatedAt" FROM "LearnNote";
DROP TABLE "LearnNote";
ALTER TABLE "new_LearnNote" RENAME TO "LearnNote";
CREATE INDEX "LearnNote_date_idx" ON "LearnNote"("date");
CREATE TABLE "new_TodoItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "date" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "text" TEXT NOT NULL DEFAULT '',
    "done" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL,
    "color" TEXT NOT NULL DEFAULT '',
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_TodoItem" ("date", "done", "id", "position", "section", "text", "updatedAt") SELECT "date", "done", "id", "position", "section", "text", "updatedAt" FROM "TodoItem";
DROP TABLE "TodoItem";
ALTER TABLE "new_TodoItem" RENAME TO "TodoItem";
CREATE INDEX "TodoItem_date_idx" ON "TodoItem"("date");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
