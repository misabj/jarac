-- =====================================================
-- Migracija: admin sesije (prijava na sajtu i u aplikaciji)
-- Cuva se samo SHA-256 tokena i SHA-256 trenutne admin sifre:
-- promena ADMIN_PASSWORD odjavljuje sve uredjaje.
-- Pokreni jednom na postojecoj bazi (lokalno i na produkciji).
-- Kroz phpMyAdmin (Import) ili:
--   mysql -u USER -p jarac < db/migration_admin_sessions.sql
-- =====================================================

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `admin_sessions` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `token_hash` CHAR(64) NOT NULL,
  `password_fp` CHAR(64) NOT NULL,
  `client` ENUM('app','web') NOT NULL,
  `label` VARCHAR(64) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `last_used_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `expires_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_admin_sessions_token` (`token_hash`),
  KEY `idx_admin_sessions_expires` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
