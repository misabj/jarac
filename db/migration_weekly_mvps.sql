-- Dva ravnopravna nedeljna MVP priznanja za novu sezonu.
-- Postojeci is_mvp ostaje istorijski "MVP meca" i ne menja stare rezultate.

ALTER TABLE `match_players`
  ADD COLUMN `is_attacking_mvp` TINYINT(1) NOT NULL DEFAULT 0 AFTER `is_mvp`,
  ADD COLUMN `is_defensive_mvp` TINYINT(1) NOT NULL DEFAULT 0 AFTER `is_attacking_mvp`;
