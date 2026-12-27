-- AlterTable
ALTER TABLE "developer_tickets"
    ADD COLUMN "source" TEXT NOT NULL DEFAULT 'artist',
    ADD COLUMN "reporter_name" TEXT,
    ADD COLUMN "context_meta" JSONB,
    ALTER COLUMN "created_by_email" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "developer_tickets_source_idx" ON "developer_tickets"("source");
