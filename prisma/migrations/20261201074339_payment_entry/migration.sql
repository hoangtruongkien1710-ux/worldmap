-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "entryId" TEXT;

-- CreateIndex
CREATE INDEX "Payment_entryId_idx" ON "Payment"("entryId");

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "WaitlistEntry"("id") ON DELETE SET NULL ON UPDATE CASCADE;
