-- CreateEnum
CREATE TYPE "GrantStatus" AS ENUM ('INTENT', 'SUBMITTED', 'CONFIRMED', 'FAILED', 'EXPIRED');

-- CreateTable
CREATE TABLE "Nonprofit" (
    "id" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "payout" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "website" TEXT,
    "category" TEXT,
    "logoUrl" TEXT,
    "metadataHash" TEXT NOT NULL,
    "metadataUri" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "registeredTx" TEXT,
    "registeredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Nonprofit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Fund" (
    "id" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "advisor" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Fund_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Grant" (
    "id" TEXT NOT NULL,
    "grantId" TEXT NOT NULL,
    "fundAddress" TEXT NOT NULL,
    "nonprofitAddress" TEXT NOT NULL,
    "amount" TEXT NOT NULL,
    "memo" TEXT,
    "memoHash" TEXT NOT NULL,
    "status" "GrantStatus" NOT NULL DEFAULT 'INTENT',
    "txHash" TEXT,
    "blockNumber" BIGINT,
    "signer" TEXT,
    "error" TEXT,
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "confirmedAt" TIMESTAMP(3),

    CONSTRAINT "Grant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IndexerCursor" (
    "id" TEXT NOT NULL,
    "chainId" INTEGER NOT NULL,
    "contract" TEXT NOT NULL,
    "lastBlock" BIGINT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IndexerCursor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "actor" TEXT,
    "subject" TEXT,
    "data" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Nonprofit_address_key" ON "Nonprofit"("address");

-- CreateIndex
CREATE UNIQUE INDEX "Nonprofit_slug_key" ON "Nonprofit"("slug");

-- CreateIndex
CREATE INDEX "Nonprofit_active_idx" ON "Nonprofit"("active");

-- CreateIndex
CREATE INDEX "Nonprofit_name_idx" ON "Nonprofit"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Fund_address_key" ON "Fund"("address");

-- CreateIndex
CREATE INDEX "Fund_advisor_idx" ON "Fund"("advisor");

-- CreateIndex
CREATE UNIQUE INDEX "Grant_grantId_key" ON "Grant"("grantId");

-- CreateIndex
CREATE UNIQUE INDEX "Grant_txHash_key" ON "Grant"("txHash");

-- CreateIndex
CREATE INDEX "Grant_fundAddress_idx" ON "Grant"("fundAddress");

-- CreateIndex
CREATE INDEX "Grant_nonprofitAddress_idx" ON "Grant"("nonprofitAddress");

-- CreateIndex
CREATE INDEX "Grant_status_idx" ON "Grant"("status");

-- CreateIndex
CREATE INDEX "Grant_createdAt_idx" ON "Grant"("createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_action_idx" ON "AuditLog"("action");

-- CreateIndex
CREATE INDEX "AuditLog_subject_idx" ON "AuditLog"("subject");

-- AddForeignKey
ALTER TABLE "Grant" ADD CONSTRAINT "Grant_fundAddress_fkey" FOREIGN KEY ("fundAddress") REFERENCES "Fund"("address") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Grant" ADD CONSTRAINT "Grant_nonprofitAddress_fkey" FOREIGN KEY ("nonprofitAddress") REFERENCES "Nonprofit"("address") ON DELETE RESTRICT ON UPDATE CASCADE;
