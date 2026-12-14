CREATE TABLE `TableClaim` (
    `id` VARCHAR(36) NOT NULL,
    `tableId` VARCHAR(36) NOT NULL,
    `claimKey` VARCHAR(64) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `TableClaim_tableId_key`(`tableId`),
    UNIQUE INDEX `TableClaim_claimKey_key`(`claimKey`),
    INDEX `TableClaim_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `TableClaim`
    ADD CONSTRAINT `TableClaim_tableId_fkey`
    FOREIGN KEY (`tableId`) REFERENCES `DiningTable`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE;
