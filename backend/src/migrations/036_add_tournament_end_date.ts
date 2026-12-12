import { Pool, RowDataPacket } from "mysql2/promise";

export async function up(pool: Pool): Promise<void> {
  const [columns] = await pool.execute<RowDataPacket[]>(`
    SELECT COLUMN_NAME
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'tournaments'
      AND COLUMN_NAME = 'end_date'
  `);

  if (columns.length > 0) {
    console.log("⏭️  tournaments.end_date уже существует");
    return;
  }

  await pool.execute(`
    ALTER TABLE tournaments
    ADD COLUMN end_date DATE NULL DEFAULT NULL
      COMMENT 'Дата окончания турнира; NULL для однодневного турнира'
      AFTER date
  `);
  console.log("✅ tournaments.end_date добавлено");
}

export async function down(pool: Pool): Promise<void> {
  const [columns] = await pool.execute<RowDataPacket[]>(`
    SELECT COLUMN_NAME
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'tournaments'
      AND COLUMN_NAME = 'end_date'
  `);

  if (columns.length === 0) {
    console.log("⏭️  tournaments.end_date уже удалено");
    return;
  }

  await pool.execute(`ALTER TABLE tournaments DROP COLUMN end_date`);
  console.log("✅ tournaments.end_date удалено");
}
