CREATE TABLE `site_content` (
	`contentKey` varchar(64) NOT NULL,
	`payload` longtext NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `site_content_contentKey` PRIMARY KEY(`contentKey`)
);
