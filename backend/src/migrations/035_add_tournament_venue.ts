import { Pool, RowDataPacket } from "mysql2/promise";

export async function up(pool: Pool): Promise<void> {
  const [columns] = await pool.execute<RowDataPacket[]>(`
    SELECT DATA_TYPE, CHARACTER_MAXIMUM_LENGTH
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'tournaments'
      AND COLUMN_NAME = 'venue'
  `);

  if (columns.length === 0) {
    await pool.execute(`
      ALTER TABLE tournaments
      ADD COLUMN venue VARCHAR(255) NULL DEFAULT NULL
        COMMENT 'Место проведения турнира'
        AFTER date
    `);
    console.log("✅ tournaments.venue добавлено");
    return;
  }

  if (
    columns[0].DATA_TYPE !== "varchar" ||
    Number(columns[0].CHARACTER_MAXIMUM_LENGTH) < 255
  ) {
    await pool.execute(`
      ALTER TABLE tournaments
      MODIFY COLUMN venue VARCHAR(255) NULL DEFAULT NULL
        COMMENT 'Место проведения турнира'
    `);
  }

  await pool.execute(`
    UPDATE tournaments
    SET venue = CASE venue
      WHEN 'NOVAYA_ZARYA' THEN '«Новая заря» (Москва)'
      WHEN 'PETERHOF_CLUB' THEN 'Петергофский клуб'
      ELSE venue
    END
    WHERE venue IN ('NOVAYA_ZARYA', 'PETERHOF_CLUB')
  `);
  console.log("✅ tournaments.venue поддерживает произвольное место проведения");
}

export async function down(pool: Pool): Promise<void> {
  const [columns] = await pool.execute<RowDataPacket[]>(`
    SELECT COLUMN_NAME
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'tournaments'
      AND COLUMN_NAME = 'venue'
  `);

  if (columns.length === 0) {
    console.log("⏭️  tournaments.venue уже удалено");
    return;
  }

  await pool.execute(`ALTER TABLE tournaments DROP COLUMN venue`);
  console.log("✅ tournaments.venue удалено");
}
