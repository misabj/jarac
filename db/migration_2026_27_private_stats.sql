-- Nova regularna sezona pocinje sa zakljucanom javnom statistikom.
-- Stare sezone ostaju javne, a admin moze naknadno objaviti novu tabelu.

ALTER TABLE `seasons`
  ADD COLUMN `public_stats_enabled` TINYINT(1) NOT NULL DEFAULT 1 AFTER `is_active`;

INSERT INTO `seasons` (`name`, `starts_at`, `ends_at`, `is_active`, `public_stats_enabled`)
VALUES ('Jarac 2026/27', '2026-09-01', '2027-06-30', 1, 0)
ON DUPLICATE KEY UPDATE
  `starts_at` = VALUES(`starts_at`),
  `ends_at` = VALUES(`ends_at`),
  `is_active` = 1,
  `public_stats_enabled` = 0;

UPDATE `seasons`
SET `is_active` = CASE WHEN `name` = 'Jarac 2026/27' THEN 1 ELSE 0 END;

-- Ako je naredni termin vec zakazan, postaje deo nove sezone.
UPDATE `matches`
SET `season_id` = (SELECT `id` FROM `seasons` WHERE `name` = 'Jarac 2026/27' LIMIT 1)
WHERE `played_at` >= '2026-09-01 00:00:00';
