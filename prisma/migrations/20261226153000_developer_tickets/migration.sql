-- CreateTable
CREATE TABLE "developer_tickets" (
    "id" TEXT NOT NULL,
    "ticket_number" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'fix',
    "priority" TEXT NOT NULL DEFAULT 'normal',
    "status" TEXT NOT NULL DEFAULT 'open',
    "page_url" TEXT,
    "screenshot_url" TEXT,
    "created_by_email" TEXT NOT NULL,
    "comments" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "developer_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "developer_tickets_ticket_number_key" ON "developer_tickets"("ticket_number");

-- CreateIndex
CREATE INDEX "developer_tickets_status_idx" ON "developer_tickets"("status");

-- CreateIndex
CREATE INDEX "developer_tickets_created_by_email_idx" ON "developer_tickets"("created_by_email");
