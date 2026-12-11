-- CreateTable
CREATE TABLE "StudyPlan" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "weekday" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "startTime" TEXT,
    "note" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "StudyCheck" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "date" TEXT NOT NULL,
    "planId" INTEGER NOT NULL,
    CONSTRAINT "StudyCheck_planId_fkey" FOREIGN KEY ("planId") REFERENCES "StudyPlan" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "StudyPlan_weekday_idx" ON "StudyPlan"("weekday");

-- CreateIndex
CREATE INDEX "StudyCheck_date_idx" ON "StudyCheck"("date");

-- CreateIndex
CREATE UNIQUE INDEX "StudyCheck_planId_date_key" ON "StudyCheck"("planId", "date");
