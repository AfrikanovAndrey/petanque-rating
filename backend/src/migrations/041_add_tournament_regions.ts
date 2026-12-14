import { Pool, RowDataPacket } from "mysql2/promise";

export async function up(pool: Pool): Promise<void> {
  const [columns] = await pool.execute<RowDataPacket[]>(
    "SHOW COLUMNS FROM tournaments LIKE 'region_id'"
  );
  if (columns.length) return;
  await pool.execute(`CREATE TABLE IF NOT EXISTS tournament_regions (
    id INT PRIMARY KEY AUTO_INCREMENT, name VARCHAR(255) NOT NULL UNIQUE
  )`);
  await pool.execute(`INSERT IGNORE INTO tournament_regions (name) VALUES
    ('Москва'), ('Санкт-Петербург'), ('Приозерск'), ('Краснодарский край'), ('Калуга')`);
  await pool.execute(`ALTER TABLE tournaments ADD COLUMN region_id INT NULL,
    ADD CONSTRAINT fk_tournament_region FOREIGN KEY (region_id) REFERENCES tournament_regions(id)`);
}

export async function down(pool: Pool): Promise<void> {
  await pool.execute("ALTER TABLE tournaments DROP FOREIGN KEY fk_tournament_region, DROP COLUMN region_id");
  await pool.execute("DROP TABLE tournament_regions");
}
