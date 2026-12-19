ALTER TABLE `cinema_media` ADD `remote_ref` text;--> statement-breakpoint
CREATE UNIQUE INDEX `cinema_media_remote_ref_unique` ON `cinema_media` (`remote_ref`);