-- =====================================================
-- Migracija: push obaveštenja o postavama
-- push_devices: anonimni Expo push tokeni (bez imena i IP adrese).
-- notification_log: istorija poslatih obaveštenja.
-- Pokreni jednom na postojećoj bazi (lokalno i na produkciji).
-- Kroz phpMyAdmin (Import) ili:
--   mysql -u USER -p jarac < db/migration_push_notifications.sql
-- =====================================================

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `push_devices` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `token` VARCHAR(255) NOT NULL,
  `platform` ENUM('android','ios') NOT NULL,
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `app_version` VARCHAR(20) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `last_seen_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `disabled_reason` VARCHAR(64) NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_push_devices_token` (`token`),
  KEY `idx_push_devices_enabled` (`enabled`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `notification_log` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `kind` VARCHAR(32) NOT NULL,
  `play_date` DATE NULL,
  `match_ids` VARCHAR(255) NOT NULL DEFAULT '',
  `title` VARCHAR(255) NOT NULL,
  `body` TEXT NOT NULL,
  `sent_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `error_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_notification_log_kind_date` (`kind`, `play_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
