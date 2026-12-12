import { Pool, RowDataPacket } from "mysql2/promise";

async function hasColumn(pool: Pool): Promise<boolean> {
  const [columns] = await pool.execute<RowDataPacket[]>(`
    SELECT COLUMN_NAME FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'tournaments'
      AND COLUMN_NAME = 'organizer_organization'
  `);
  return columns.length > 0;
}

export async function up(pool: Pool): Promise<void> {
  if (!(await hasColumn(pool))) {
    await pool.execute(`
      ALTER TABLE tournaments
      ADD COLUMN organizer_organization VARCHAR(255) NULL DEFAULT NULL
        COMMENT 'Клуб или федерация, организующие турнир'
    `);
  }
}

export async function down(pool: Pool): Promise<void> {
  if (await hasColumn(pool)) {
    await pool.execute("ALTER TABLE tournaments DROP COLUMN organizer_organization");
  }
}
