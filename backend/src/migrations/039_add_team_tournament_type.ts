import { Pool, RowDataPacket } from "mysql2/promise";
import { formatEnumSql, parseEnumValues } from "./enumColumnUtils";

export async function up(pool: Pool): Promise<void> {
  const [columns] = await pool.execute<RowDataPacket[]>(`
    SELECT COLUMN_TYPE FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'tournaments' AND COLUMN_NAME = 'type'
  `);
  const types = parseEnumValues(columns[0]?.COLUMN_TYPE);
  if (!types.length || types.includes("TEAM")) return;

  await pool.execute(`
    ALTER TABLE tournaments
    MODIFY COLUMN type ${formatEnumSql([...types, "TEAM"])}
    NOT NULL
  `);
}
