ALTER TABLE `Transaction`
    ADD COLUMN `idempotencyKey` VARCHAR(64) NULL;

ALTER TABLE `Transaction`
    ADD UNIQUE INDEX `Transaction_idempotencyKey_key`(`idempotencyKey`);

ALTER TABLE `Payment`
    ADD COLUMN `status` ENUM('PENDING', 'CONFIRMED') NOT NULL DEFAULT 'CONFIRMED';

ALTER TABLE `Payment`
    ADD INDEX `Payment_status_createdAt_idx`(`status`, `createdAt`);
