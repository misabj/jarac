import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import mysql from 'mysql2/promise';

const output = process.argv[2];
if (!output) {
  console.error('Upotreba: node --import tsx/esm scripts/exportHistoricalSeasonsSql.ts <izlaz.sql>');
  process.exit(1);
}

const seasonNames = ['Jarac 2019/20', 'Jarac 2021/22', 'Jarac 2022/23', 'Jarac 2024/25'];

function sqlString(value: unknown): string {
  if (value == null) return 'NULL';
  return `'${String(value).replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;
}

function sqlNumber(value: unknown): string {
  if (value == null || value === '') return 'NULL';
  const number = Number(value);
  if (!Number.isFinite(number)) return 'NULL';
  return String(number);
}

async function main() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'jarac',
    decimalNumbers: true,
    dateStrings: true,
  });

  const placeholders = seasonNames.map(() => '?').join(', ');
  const [seasons] = await connection.query<any[]>(
    `SELECT id, name, starts_at, ends_at
     FROM seasons
     WHERE name IN (${placeholders})
     ORDER BY starts_at`,
    seasonNames
  );
  const [rows] = await connection.query<any[]>(
    `SELECT h.*, s.name AS season_name,
            p.first_name, p.last_name, p.display_name, p.slug
     FROM historical_player_stats h
     JOIN seasons s ON s.id = h.season_id
     JOIN players p ON p.id = h.player_id
     WHERE s.name IN (${placeholders})
     ORDER BY s.starts_at, p.display_name`,
    seasonNames
  );
  await connection.end();

  const migration = fs.readFileSync(path.resolve('db/migration_historical_seasons.sql'), 'utf8');
  const lines: string[] = [
    '-- Jarac: produkcijski uvoz istorijskih sezona',
    '-- Prvo i jedino pokretanje kroz phpMyAdmin.',
    'SET NAMES utf8mb4;',
    migration.trim(),
    '',
    'START TRANSACTION;',
  ];

  for (const season of seasons) {
    lines.push(
      `INSERT INTO seasons (name, starts_at, ends_at, is_active, public_stats_enabled) VALUES (${sqlString(season.name)}, ${sqlString(season.starts_at)}, ${sqlString(season.ends_at)}, 0, 1) ON DUPLICATE KEY UPDATE starts_at = VALUES(starts_at), ends_at = VALUES(ends_at), public_stats_enabled = 1;`
    );
  }

  const players = new Map<string, any>();
  for (const row of rows) players.set(row.display_name, row);
  for (const player of players.values()) {
    lines.push(
      `INSERT INTO players (first_name, last_name, display_name, slug, is_active) SELECT ${sqlString(player.first_name)}, ${sqlString(player.last_name)}, ${sqlString(player.display_name)}, ${sqlString(player.slug)}, 0 WHERE NOT EXISTS (SELECT 1 FROM players WHERE display_name = ${sqlString(player.display_name)});`
    );
  }

  const statFields = [
    'matches_played', 'goals', 'goals_per_match', 'assists', 'assists_per_match',
    'goals_plus_assists', 'goals_plus_assists_per_match', 'wins', 'draws', 'losses',
    'points', 'points_per_match', 'own_goals', 'previous_season_average',
    'points_average_diff', 'previous_season_goals_average', 'goals_average_diff',
    'untracked_matches', 'unknown_goals_matches', 'known_goals_matches', 'known_goals_average',
  ];
  for (const row of rows) {
    const values = statFields.map((field) => sqlNumber(row[field])).join(', ');
    const updates = statFields.map((field) => `${field} = VALUES(${field})`).join(', ');
    lines.push(
      `INSERT INTO historical_player_stats (season_id, player_id, ${statFields.join(', ')}) SELECT s.id, p.id, ${values} FROM seasons s JOIN players p ON p.display_name = ${sqlString(row.display_name)} WHERE s.name = ${sqlString(row.season_name)} LIMIT 1 ON DUPLICATE KEY UPDATE ${updates};`
    );
  }

  lines.push('COMMIT;', '');
  fs.writeFileSync(path.resolve(output), lines.join('\n'), 'utf8');
  console.log(`Izvezeno ${rows.length} statističkih redova u ${path.resolve(output)}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
