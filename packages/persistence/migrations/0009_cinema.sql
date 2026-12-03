CREATE TABLE `cinema_media` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text DEFAULT 'LOCAL' NOT NULL,
	`label` text NOT NULL,
	`file_rel_path` text NOT NULL,
	`duration_ms` integer,
	`codec_ok` integer DEFAULT 0 NOT NULL,
	`video_codec` text,
	`audio_codec` text,
	`size_bytes` integer NOT NULL,
	`created_at_ms` integer NOT NULL,
	`updated_at_ms` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `cinema_media_file_rel_path_unique` ON `cinema_media` (`file_rel_path`);
--> statement-breakpoint
INSERT OR IGNORE INTO `settings` (`key`, `value_json`, `updated_at_ms`) VALUES ('app_mode', '"QUIZ"', 0);
--> statement-breakpoint
INSERT OR IGNORE INTO `settings` (`key`, `value_json`, `updated_at_ms`) VALUES ('mode_epoch', '0', 0);
