-- Rename the unique transaction number column.
ALTER TABLE `Transaction` DROP INDEX `Transaction_receiptNumber_key`;
ALTER TABLE `Transaction` RENAME COLUMN `receiptNumber` TO `transactionNumber`;
ALTER TABLE `Transaction` ADD UNIQUE INDEX `Transaction_transactionNumber_key`(`transactionNumber`);

-- Add transaction snapshots and payment timing.
ALTER TABLE `Transaction`
    ADD COLUMN `cashierName` VARCHAR(191) NULL,
    ADD COLUMN `discountId` VARCHAR(36) NULL,
    ADD COLUMN `discountName` VARCHAR(191) NULL,
    ADD COLUMN `paidAt` DATETIME(3) NULL;

UPDATE `Transaction` AS `t`
INNER JOIN `User` AS `u` ON `u`.`id` = `t`.`cashierId`
SET `t`.`cashierName` = `u`.`name`
WHERE `t`.`cashierName` IS NULL;

ALTER TABLE `Transaction`
    MODIFY `cashierName` VARCHAR(191) NOT NULL,
    MODIFY `paidAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0;

-- Preserve existing COMPLETED rows while introducing PENDING and PAID.
ALTER TABLE `Transaction`
    MODIFY `status` ENUM('COMPLETED', 'PENDING', 'PAID', 'VOIDED') NOT NULL DEFAULT 'PENDING';

UPDATE `Transaction`
SET `status` = 'PAID'
WHERE `status` = 'COMPLETED';

ALTER TABLE `Transaction`
    MODIFY `status` ENUM('PENDING', 'PAID', 'VOIDED') NOT NULL DEFAULT 'PENDING';

UPDATE `Transaction`
SET `paidAt` = `createdAt`
WHERE `status` = 'PAID' AND `paidAt` IS NULL;

-- Create reusable discounts.
CREATE TABLE `Discount` (
    `id` VARCHAR(36) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `code` VARCHAR(64) NULL,
    `type` ENUM('PERCENTAGE', 'FIXED') NOT NULL,
    `value` DECIMAL(12, 2) NOT NULL,
    `minPurchaseAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `maxDiscountAmount` DECIMAL(12, 2) NULL,
    `validFrom` DATETIME(3) NULL,
    `validUntil` DATETIME(3) NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Discount_code_key`(`code`),
    INDEX `Discount_active_validFrom_validUntil_idx`(`active`, `validFrom`, `validUntil`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Add discount references and snapshots to paid/unpaid transactions.
ALTER TABLE `SavedBill`
    ADD COLUMN `discountId` VARCHAR(36) NULL,
    ADD COLUMN `discountName` VARCHAR(191) NULL;

ALTER TABLE `SavedBill`
    ADD INDEX `SavedBill_discountId_idx`(`discountId`);

ALTER TABLE `Transaction`
    ADD INDEX `Transaction_discountId_idx`(`discountId`),
    ADD INDEX `Transaction_status_paidAt_idx`(`status`, `paidAt`);

ALTER TABLE `Transaction`
    DROP INDEX `Transaction_customerId_idx`,
    DROP INDEX `Transaction_tableId_idx`,
    ADD INDEX `Transaction_customerId_createdAt_idx`(`customerId`, `createdAt`),
    ADD INDEX `Transaction_tableId_createdAt_idx`(`tableId`, `createdAt`);

ALTER TABLE `Transaction`
    ADD CONSTRAINT `Transaction_discountId_fkey`
    FOREIGN KEY (`discountId`) REFERENCES `Discount`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `SavedBill`
    ADD CONSTRAINT `SavedBill_discountId_fkey`
    FOREIGN KEY (`discountId`) REFERENCES `Discount`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;

-- Create product image storage.
CREATE TABLE `ProductImage` (
    `id` VARCHAR(36) NOT NULL,
    `productId` VARCHAR(36) NOT NULL,
    `url` VARCHAR(2048) NOT NULL,
    `altText` VARCHAR(191) NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `isPrimary` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ProductImage_productId_sortOrder_idx`(`productId`, `sortOrder`),
    INDEX `ProductImage_productId_isPrimary_idx`(`productId`, `isPrimary`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `ProductImage`
    ADD CONSTRAINT `ProductImage_productId_fkey`
    FOREIGN KEY (`productId`) REFERENCES `Product`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE;

-- Move stock quantity into a dedicated inventory record.
CREATE TABLE `Inventory` (
    `id` VARCHAR(36) NOT NULL,
    `productId` VARCHAR(36) NOT NULL,
    `quantity` INTEGER NOT NULL DEFAULT 0,
    `reservedQuantity` INTEGER NOT NULL DEFAULT 0,
    `lowStockThreshold` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Inventory_productId_key`(`productId`),
    INDEX `Inventory_quantity_idx`(`quantity`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `Inventory`
    (`id`, `productId`, `quantity`, `reservedQuantity`, `lowStockThreshold`, `createdAt`, `updatedAt`)
SELECT
    UUID(),
    `id`,
    `stockQuantity`,
    0,
    0,
    CURRENT_TIMESTAMP(3),
    CURRENT_TIMESTAMP(3)
FROM `Product`;

ALTER TABLE `Inventory`
    ADD CONSTRAINT `Inventory_productId_fkey`
    FOREIGN KEY (`productId`) REFERENCES `Product`(`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `Product` DROP COLUMN `stockQuantity`;

-- Create immutable stock movement history.
CREATE TABLE `InventoryMovement` (
    `id` VARCHAR(36) NOT NULL,
    `inventoryId` VARCHAR(36) NOT NULL,
    `productId` VARCHAR(36) NOT NULL,
    `actorId` VARCHAR(36) NOT NULL,
    `transactionId` VARCHAR(36) NULL,
    `type` ENUM('RESTOCK', 'SALE', 'ADJUSTMENT', 'RETURN', 'VOID_REVERSAL') NOT NULL,
    `quantityBefore` INTEGER NOT NULL,
    `quantityDelta` INTEGER NOT NULL,
    `quantityAfter` INTEGER NOT NULL,
    `reason` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `InventoryMovement_inventoryId_createdAt_idx`(`inventoryId`, `createdAt`),
    INDEX `InventoryMovement_productId_createdAt_idx`(`productId`, `createdAt`),
    INDEX `InventoryMovement_actorId_createdAt_idx`(`actorId`, `createdAt`),
    INDEX `InventoryMovement_transactionId_idx`(`transactionId`),
    INDEX `InventoryMovement_type_createdAt_idx`(`type`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `InventoryMovement`
    ADD CONSTRAINT `InventoryMovement_inventoryId_fkey`
    FOREIGN KEY (`inventoryId`) REFERENCES `Inventory`(`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `InventoryMovement_productId_fkey`
    FOREIGN KEY (`productId`) REFERENCES `Product`(`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `InventoryMovement_actorId_fkey`
    FOREIGN KEY (`actorId`) REFERENCES `User`(`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `InventoryMovement_transactionId_fkey`
    FOREIGN KEY (`transactionId`) REFERENCES `Transaction`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;

-- Add setting metadata.
ALTER TABLE `Setting`
    ADD COLUMN `description` VARCHAR(191) NULL;
