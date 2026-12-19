ALTER TABLE `cinema_media` ADD `usage` text DEFAULT 'PLAYBACK' NOT NULL;
--> statement-breakpoint
UPDATE `cinema_media`
SET `usage` = 'BACKGROUND'
WHERE `kind` = 'LOCAL'
  AND `id` = (
    SELECT CASE WHEN json_valid(`value_json`) THEN json_extract(`value_json`, '$.mediaId') END
    FROM `settings`
    WHERE `key` = 'cinema_background'
  );
