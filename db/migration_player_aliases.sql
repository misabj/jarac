-- =====================================================
-- Migracija: nadimci igraca iz Viber grupe (aliasi)
-- Kad admin u aplikaciji izabere igraca za nepoznato ime iz Viber poruke,
-- ime se pamti ovde i sledeci put se prepoznaje samo.
-- alias_norm: ime bez velikih slova, kvacica i interpunkcije (npr. "mosa").
-- Pokreni jednom na postojecoj bazi (lokalno i na produkciji).
-- =====================================================

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `player_aliases` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `alias_norm` VARCHAR(80) NOT NULL,
  `player_id` INT UNSIGNED NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_player_aliases_alias` (`alias_norm`),
  KEY `idx_player_aliases_player` (`player_id`),
  CONSTRAINT `fk_player_aliases_player` FOREIGN KEY (`player_id`) REFERENCES `players` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Poznati nadimci iz Viber grupe (23.12.2026).
INSERT IGNORE INTO `player_aliases` (`alias_norm`, `player_id`)
SELECT 'filips', id FROM `players` WHERE display_name = 'Miša Philips' LIMIT 1;
INSERT IGNORE INTO `player_aliases` (`alias_norm`, `player_id`)
SELECT 'ajde', id FROM `players` WHERE display_name = 'Radosavljević Nikola' LIMIT 1;
INSERT IGNORE INTO `player_aliases` (`alias_norm`, `player_id`)
SELECT 'mosa', id FROM `players` WHERE display_name = 'Korunović Momir' LIMIT 1;
INSERT IGNORE INTO `player_aliases` (`alias_norm`, `player_id`)
SELECT 'zoki p', id FROM `players` WHERE display_name = 'Panić Zoran' LIMIT 1;
