CREATE TABLE `counter_questions` (
	`id` text PRIMARY KEY NOT NULL,
	`mode` text NOT NULL,
	`title` text NOT NULL,
	`options_json` text NOT NULL,
	`allow_change` integer NOT NULL,
	`opened_at_ms` integer NOT NULL,
	`closes_at_ms` integer NOT NULL,
	`closed_at_ms` integer,
	`result_json` text
);
--> statement-breakpoint
CREATE INDEX `counter_questions_open_idx` ON `counter_questions` (`closed_at_ms`,`closes_at_ms`);--> statement-breakpoint
CREATE TABLE `counter_votes` (
	`question_id` text NOT NULL,
	`user_id` text NOT NULL,
	`option_index` integer,
	`event_seq` integer NOT NULL,
	`received_at_ms` integer NOT NULL,
	PRIMARY KEY(`question_id`, `user_id`),
	FOREIGN KEY (`question_id`) REFERENCES `counter_questions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `counter_votes_question_seq_idx` ON `counter_votes` (`question_id`,`event_seq`);--> statement-breakpoint
CREATE TABLE `live_event_receipts` (
	`source` text NOT NULL,
	`event_id` text NOT NULL,
	`question_id` text NOT NULL,
	`received_at_ms` integer NOT NULL,
	PRIMARY KEY(`source`, `event_id`),
	FOREIGN KEY (`question_id`) REFERENCES `counter_questions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `live_event_receipts_question_idx` ON `live_event_receipts` (`question_id`,`received_at_ms`);