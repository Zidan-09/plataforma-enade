-- DropIndex
DROP INDEX "PdfImport_storageKey_key";

-- AlterTable
ALTER TABLE "PdfImport" DROP COLUMN "storageKey",
ADD COLUMN     "contentHash" TEXT,
ADD COLUMN     "reviewedAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "PdfImport_contentHash_key" ON "PdfImport"("contentHash");

