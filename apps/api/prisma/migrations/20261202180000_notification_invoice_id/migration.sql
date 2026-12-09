-- AlterTable
ALTER TABLE `Notification` ADD COLUMN `invoiceId` VARCHAR(191) NULL;

-- CreateIndex
CREATE INDEX `Notification_invoiceId_idx` ON `Notification`(`invoiceId`);
