import { Pool, RowDataPacket } from "mysql2/promise";

export async function up(pool: Pool): Promise<void> {
  const [parts] = await pool.execute<RowDataPacket[]>(`
    SELECT SEQ_IN_INDEX FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'licensed_players'
      AND INDEX_NAME = 'unique_player_year'
  `);
  if (parts.length === 3) return;

  // Для декабря уникальна дата покупки, для остальных месяцев — год.
  await pool.execute(`
    ALTER TABLE licensed_players
      DROP INDEX unique_player_year,
      ADD UNIQUE INDEX unique_player_year (
        player_id, year,
        (CASE WHEN MONTH(license_date) = 12 THEN DAYOFMONTH(license_date) ELSE 0 END)
      )
  `);
}
