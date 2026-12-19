ALTER TABLE `Transaction`
  ADD COLUMN `customerName` VARCHAR(191) NULL,
  ADD COLUMN `gatewayOrderId` VARCHAR(64) NULL,
  ADD COLUMN `gatewayStatus` VARCHAR(32) NULL,
  ADD COLUMN `snapToken` VARCHAR(255) NULL,
  ADD COLUMN `expiresAt` DATETIME(3) NULL;
CREATE UNIQUE INDEX `Transaction_gatewayOrderId_key` ON `Transaction`(`gatewayOrderId`);
CREATE INDEX `Transaction_status_expiresAt_idx` ON `Transaction`(`status`, `expiresAt`);
ALTER TABLE `TransactionItem` ADD COLUMN `stockReserved` BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE `SavedBill` ADD COLUMN `customerName` VARCHAR(191) NULL;
ALTER TABLE `Payment` MODIFY `status` ENUM('PENDING','CONFIRMED','FAILED') NOT NULL DEFAULT 'CONFIRMED';
