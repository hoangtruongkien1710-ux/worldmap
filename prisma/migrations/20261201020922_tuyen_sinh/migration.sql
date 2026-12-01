-- CreateEnum
CREATE TYPE "LeadStatus" AS ENUM ('NEW', 'UNREACHABLE', 'CONSULTED', 'TRIAL_BOOKED', 'TRIAL_DONE', 'REGISTERED', 'POSTPONED', 'DROPPED');

-- CreateEnum
CREATE TYPE "WaitStatus" AS ENUM ('WAITING', 'PLACED', 'CANCELLED');

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'SALE';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "shortName" TEXT;

-- CreateTable
CREATE TABLE "LeadImportBatch" (
    "id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "importedById" TEXT NOT NULL,
    "rowCount" INTEGER NOT NULL,
    "skippedDup" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT,

    CONSTRAINT "LeadImportBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lead" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "seq" INTEGER NOT NULL,
    "batchId" TEXT,
    "receivedAt" DATE NOT NULL,
    "studentName" TEXT NOT NULL,
    "birthDate" DATE,
    "gender" TEXT,
    "address" TEXT,
    "school" TEXT,
    "studentPhone" TEXT,
    "parentName" TEXT,
    "parentRelation" TEXT,
    "parentPhone" TEXT,
    "interestText" TEXT,
    "source" TEXT NOT NULL,
    "assignedToId" TEXT,
    "assignedAt" TIMESTAMP(3),
    "status" "LeadStatus" NOT NULL DEFAULT 'NEW',
    "need" TEXT,
    "nextAction" TEXT,
    "nextActionDate" DATE,
    "note" TEXT,
    "studentId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadContact" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "result" TEXT,

    CONSTRAINT "LeadContact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WaitlistEntry" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "addedAt" DATE NOT NULL,
    "preferredTime" TEXT,
    "status" "WaitStatus" NOT NULL DEFAULT 'WAITING',
    "classId" TEXT,
    "enrollmentId" TEXT,
    "placedAt" DATE,
    "placedById" TEXT,
    "cancelReason" TEXT,
    "note" TEXT,

    CONSTRAINT "WaitlistEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Lead_code_key" ON "Lead"("code");

-- CreateIndex
CREATE INDEX "Lead_assignedToId_status_idx" ON "Lead"("assignedToId", "status");

-- CreateIndex
CREATE INDEX "Lead_parentPhone_idx" ON "Lead"("parentPhone");

-- CreateIndex
CREATE INDEX "Lead_studentPhone_idx" ON "Lead"("studentPhone");

-- CreateIndex
CREATE UNIQUE INDEX "Lead_batchId_seq_key" ON "Lead"("batchId", "seq");

-- CreateIndex
CREATE INDEX "LeadContact_leadId_at_idx" ON "LeadContact"("leadId", "at");

-- CreateIndex
CREATE INDEX "WaitlistEntry_courseId_status_idx" ON "WaitlistEntry"("courseId", "status");

-- CreateIndex
CREATE INDEX "WaitlistEntry_saleId_status_idx" ON "WaitlistEntry"("saleId", "status");

-- AddForeignKey
ALTER TABLE "LeadImportBatch" ADD CONSTRAINT "LeadImportBatch_importedById_fkey" FOREIGN KEY ("importedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "LeadImportBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadContact" ADD CONSTRAINT "LeadContact_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadContact" ADD CONSTRAINT "LeadContact_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WaitlistEntry" ADD CONSTRAINT "WaitlistEntry_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WaitlistEntry" ADD CONSTRAINT "WaitlistEntry_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WaitlistEntry" ADD CONSTRAINT "WaitlistEntry_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WaitlistEntry" ADD CONSTRAINT "WaitlistEntry_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WaitlistEntry" ADD CONSTRAINT "WaitlistEntry_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "Enrollment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
