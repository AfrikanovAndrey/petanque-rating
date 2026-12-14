import { ResultSetHeader, RowDataPacket } from "mysql2";
import type { PoolConnection } from "mysql2/promise";
import { pool } from "../config/database";
import { LicensedPlayer, LicensedPlayerUploadData, Player } from "../types";

// В админке декабрьские покупки относятся к следующему году.
const licenseListYear = "YEAR(DATE_ADD(lp.license_date, INTERVAL 1 MONTH))";

export class LicenseDateConflict extends Error {}

export class InvalidLicenseDate extends Error {}

async function validatePurchaseDate(connection: PoolConnection, date: string): Promise<void> {
  const parsed = new Date(date);
  if (typeof date !== "string" || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new InvalidLicenseDate("Некорректная дата лицензии");
  }
  const [rows] = await connection.execute<RowDataPacket[]>(
    "SELECT CAST(? AS DATE) > CURDATE() AS is_future", [date]
  );
  if (rows[0].is_future) {
    throw new InvalidLicenseDate("Дата покупки лицензии не может быть позже сегодняшней");
  }
}

async function checkLicenseDate(
  connection: PoolConnection,
  playerId: number,
  date: string,
  confirmed: boolean
): Promise<void> {
  await validatePurchaseDate(connection, date);
  await connection.execute("SELECT id FROM players WHERE id = ? FOR UPDATE", [playerId]);
  const [rows] = await connection.execute<RowDataPacket[]>(
    `SELECT DATE_FORMAT(license_date, '%d.%m.%Y') AS conflict_date,
            DATE_FORMAT(?, '%d.%m.%Y') AS requested_date,
            DATEDIFF(?, license_date) AS days_since_purchase,
            CAST(? AS DATE) < DATE_ADD(license_date, INTERVAL 1 YEAR) AS early_renewal
     FROM licensed_players
     WHERE player_id = ?
     ORDER BY license_date DESC, id DESC LIMIT 1 FOR UPDATE`,
    [date, date, date, playerId]
  );
  const latest = rows[0];
  if (!latest) return;
  if (latest.days_since_purchase < 0) {
    throw new InvalidLicenseDate(`Дата покупки раньше даты последней лицензии (${latest.conflict_date})`);
  }
  if (latest.days_since_purchase === 0) {
    throw new InvalidLicenseDate(`У игрока уже есть лицензия от ${latest.conflict_date}`);
  }
  if (latest.early_renewal && !confirmed) {
    throw new LicenseDateConflict(
      `С даты приобретения последней лицензии (${latest.conflict_date}) и указанной вами даты (${latest.requested_date}) прошло менее года. Сохранить лицензию?`
    );
  }
}

export class LicensedPlayerModel {
  static async createForPlayer(playerId: number, date: string, year: number, confirmed = false): Promise<number> {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      await checkLicenseDate(connection, playerId, date, confirmed);
      const [result] = await connection.execute<ResultSetHeader>(
        "INSERT INTO licensed_players (player_id, license_date, year) VALUES (?, ?, ?)",
        [playerId, date, year]
      );
      await connection.commit();
      return result.insertId;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  // Получить всех лицензионных игроков с именами игроков и номерами лицензий
  static async getAllLicensedPlayers(
    year?: number
  ): Promise<(LicensedPlayer & { list_year: number; player_name: string; license_number: string | null; city: string | null })[]> {
    const query = `SELECT lp.*, ${licenseListYear} AS list_year,
                          p.name AS player_name, p.license_number, p.city
                   FROM licensed_players lp
                   LEFT JOIN players p ON lp.player_id = p.id
                   ${year ? `WHERE ${licenseListYear} = ?` : ""}
                   ORDER BY list_year DESC, p.name`;
    const params = year ? [year] : [];

    const [rows] = await pool.execute<
      (LicensedPlayer & { list_year: number; player_name: string; license_number: string | null; city: string | null })[] & RowDataPacket[]
    >(query, params);
    return rows;
  }

  // Получить игроков с действующей лицензией
  static async getActiveLicensedPlayers(): Promise<(LicensedPlayer & { player_name: string; license_number: string | null; city: string | null })[]> {
    const [rows] = await pool.execute<
      (LicensedPlayer & { player_name: string; license_number: string | null; city: string | null })[] & RowDataPacket[]
    >(
      `SELECT lp.*, p.name as player_name, p.license_number, p.city 
       FROM licensed_players lp 
       LEFT JOIN players p ON lp.player_id = p.id 
       WHERE lp.id = (
         SELECT candidate.id
         FROM licensed_players candidate
         WHERE candidate.player_id = lp.player_id
           AND candidate.license_date <= CURDATE()
           AND DATE_ADD(candidate.license_date, INTERVAL 1 YEAR) > CURDATE()
         ORDER BY candidate.license_date DESC, candidate.id DESC
         LIMIT 1
       )
       ORDER BY p.name`
    );
    return rows;
  }

  // Получить лицензионного игрока по ID
  static async getLicensedPlayerById(
    id: number
  ): Promise<(LicensedPlayer & { player_name: string; license_number: string | null; city: string | null }) | null> {
    const [rows] = await pool.execute<
      (LicensedPlayer & { player_name: string; license_number: string | null; city: string | null })[] & RowDataPacket[]
    >(
      `SELECT lp.*, p.name as player_name, p.license_number, p.city 
       FROM licensed_players lp 
       LEFT JOIN players p ON lp.player_id = p.id 
       WHERE lp.id = ?`,
      [id]
    );
    return rows[0] || null;
  }

  // Добавить нового лицензионного игрока
  static async addLicensedPlayer(
    playerData: LicensedPlayerUploadData
  ): Promise<number> {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // 1. Создаем или находим игрока в таблице players
      let playerId: number;

      const [existingPlayer] = await connection.execute<RowDataPacket[]>(
        "SELECT id FROM players WHERE LOWER(TRIM(name)) = LOWER(TRIM(?))",
        [playerData.player_name]
      );

      if (existingPlayer.length > 0) {
        playerId = existingPlayer[0].id;
        // Обновляем город и номер лицензии игрока
        await connection.execute(
          "UPDATE players SET city = ?, license_number = ? WHERE id = ?",
          [playerData.city, playerData.license_number, playerId]
        );
      } else {
        const [insertResult] = await connection.execute<ResultSetHeader>(
          "INSERT INTO players (name, city, license_number) VALUES (?, ?, ?)",
          [playerData.player_name, playerData.city, playerData.license_number]
        );
        playerId = insertResult.insertId;
      }

      // 2. Добавляем лицензионного игрока
      const [result] = await connection.execute<ResultSetHeader>(
        `INSERT INTO licensed_players (player_id, license_date, year) 
         VALUES (?, ?, ?)`,
        [playerId, playerData.license_date, playerData.year]
      );

      await connection.commit();
      return result.insertId;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  // Обновить лицензионного игрока
  static async updateLicensedPlayer(
    id: number,
    playerData: Partial<LicensedPlayerUploadData>
  ): Promise<boolean> {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      let playerId: number | undefined;

      const [records] = await connection.execute<RowDataPacket[]>(
        "SELECT player_id, year, DATE_FORMAT(license_date, '%Y-%m-%d') AS license_date FROM licensed_players WHERE id = ? FOR UPDATE",
        [id]
      );
      if (!records.length) {
        await connection.rollback();
        return false;
      }
      const currentPlayerId = records[0].player_id;

      if (playerData.player_name !== undefined) {
        // Проверяем, есть ли игрок с новым именем
        const [existingPlayer] = await connection.execute<RowDataPacket[]>(
          "SELECT id FROM players WHERE LOWER(TRIM(name)) = LOWER(TRIM(?))",
          [playerData.player_name]
        );

        if (existingPlayer.length > 0) {
          playerId = existingPlayer[0].id;
        } else {
          // Обновляем имя существующего игрока или создаем нового
          // Проверяем, не используется ли текущий player_id в других местах
          const [playerUsage] = await connection.execute<RowDataPacket[]>(
            `SELECT COUNT(*) as count FROM (
              SELECT player_id FROM licensed_players WHERE player_id = ? AND id != ?
              UNION ALL
              SELECT player_id FROM team_players WHERE player_id = ?
            ) as usage_count`,
            [currentPlayerId, id, currentPlayerId]
          );

          if (playerUsage[0].count === 0) {
            // Можно обновить существующего игрока
            await connection.execute(
              "UPDATE players SET name = ?, city = ?, license_number = ? WHERE id = ?",
              [
                playerData.player_name,
                playerData.city || null,
                playerData.license_number || null,
                currentPlayerId,
              ]
            );
            playerId = currentPlayerId;
          } else {
            // Нужно создать нового игрока
            const [insertResult] = await connection.execute<ResultSetHeader>(
              "INSERT INTO players (name, city, license_number) VALUES (?, ?, ?)",
              [
                playerData.player_name,
                playerData.city || null,
                playerData.license_number || null,
              ]
            );
            playerId = insertResult.insertId;
          }
        }
      }

      if (playerData.license_date !== undefined) {
        await validatePurchaseDate(connection, playerData.license_date);
        if (Number(playerData.license_date.slice(0, 4)) !== records[0].year) {
          throw new InvalidLicenseDate("При редактировании лицензии нельзя изменить год покупки");
        }
      }
      if (playerData.year !== undefined && playerData.year !== records[0].year) {
        throw new InvalidLicenseDate("При редактировании лицензии нельзя изменить год покупки");
      }

      // Обновляем запись в licensed_players
      const fields: string[] = [];
      const values: any[] = [];

      if (playerId !== undefined) {
        fields.push("player_id = ?");
        values.push(playerId);
      }
      if (playerData.license_date !== undefined) {
        fields.push("license_date = ?");
        values.push(playerData.license_date);
      }
      if (playerData.year !== undefined) {
        fields.push("year = ?");
        values.push(playerData.year);
      }

      if (fields.length > 0) {
        values.push(id);
        const [result] = await connection.execute<ResultSetHeader>(
          `UPDATE licensed_players SET ${fields.join(", ")} WHERE id = ?`,
          values
        );

        await connection.commit();
        return result.affectedRows > 0;
      }

      await connection.commit();
      return false;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  // Удалить лицензионного игрока
  static async deleteLicensedPlayer(id: number): Promise<boolean> {
    const [result] = await pool.execute<ResultSetHeader>(
      "DELETE FROM licensed_players WHERE id = ?",
      [id]
    );
    return result.affectedRows > 0;
  }

  // Загрузить лицензионных игроков массово
  static async uploadLicensedPlayers(
    playersData: LicensedPlayerUploadData[],
    replaceExisting: boolean = false
  ): Promise<{
    success: number;
    created: number;
    updated: number;
    errors: Array<{ player: LicensedPlayerUploadData; error: string }>;
  }> {
    const connection = await pool.getConnection();
    let success = 0;
    let created = 0;
    let updated = 0;
    const errors: Array<{ player: LicensedPlayerUploadData; error: string }> =
      [];

    try {
      await connection.beginTransaction();

      for (const player of playersData) {
        try {
          // Проверяем обязательные поля
          if (
            !player.license_number ||
            !player.player_name ||
            !player.city ||
            !player.license_date ||
            !player.year
          ) {
            errors.push({
              player,
              error: "Отсутствуют обязательные поля",
            });
            continue;
          }

          // Создаем или находим игрока
          let playerId: number;

          const [existingPlayer] = await connection.execute<RowDataPacket[]>(
            "SELECT id FROM players WHERE LOWER(TRIM(name)) = LOWER(TRIM(?))",
            [player.player_name]
          );

          if (existingPlayer.length > 0) {
            playerId = existingPlayer[0].id;
            // Обновляем город игрока при массовой загрузке
            await connection.execute(
              "UPDATE players SET city = ? WHERE id = ?",
              [player.city, playerId]
            );
          } else {
            const [insertResult] = await connection.execute<ResultSetHeader>(
              "INSERT INTO players (name, city) VALUES (?, ?)",
              [player.player_name, player.city]
            );
            playerId = insertResult.insertId;
          }

          // Проверяем, не существует ли уже такая лицензия
          const [existingLicense] = await connection.execute<RowDataPacket[]>(
            "SELECT id FROM licensed_players WHERE license_number = ?",
            [player.license_number]
          );

          if (existingLicense.length > 0) {
            if (replaceExisting) {
              // Обновляем существующую лицензию
              await connection.execute(
                `UPDATE licensed_players 
                 SET player_id = ?, city = ?, license_date = ?, year = ?, updated_at = CURRENT_TIMESTAMP
                 WHERE license_number = ?`,
                [
                  playerId,
                  player.city,
                  player.license_date,
                  player.year,
                  player.license_number,
                ]
              );
              updated++;
              success++;
            } else {
              errors.push({
                player,
                error: `Лицензия ${player.license_number} уже существует`,
              });
              continue;
            }
          } else {
            // Добавляем нового лицензионного игрока
            await connection.execute(
              `INSERT INTO licensed_players (player_id, license_number, city, license_date, year) 
               VALUES (?, ?, ?, ?, ?)`,
              [
                playerId,
                player.license_number,
                player.city,
                player.license_date,
                player.year,
              ]
            );
            created++;
            success++;
          }
        } catch (error: any) {
          console.error(
            `Ошибка при обработке игрока "${player.player_name}" (строка ${
              playersData.indexOf(player) + 1
            }):`,
            error
          );
          errors.push({
            player,
            error: error.message || "Неизвестная ошибка",
          });
        }
      }

      await connection.commit();
      console.log(
        `✅ Загружено ${success} игроков (создано: ${created}, обновлено: ${updated}), ошибок: ${errors.length}`
      );

      return { success, created, updated, errors };
    } catch (error) {
      await connection.rollback();
      console.error("❌ Ошибка при загрузке лицензионных игроков:", error);
      throw error;
    } finally {
      connection.release();
    }
  }

  // Получить игрока по номеру лицензии
  static async getPlayerByLicenseNumber(
    licenseNumber: string
  ): Promise<Player | null> {
    const [rows] = await pool.execute<any[]>(
      "SELECT * FROM players WHERE license_number = ?",
      [licenseNumber]
    );
    return rows[0] || null;
  }

  // Получить годы для которых есть лицензионные игроки
  static async getAvailableYears(): Promise<number[]> {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT DISTINCT ${licenseListYear} AS year FROM licensed_players lp ORDER BY year DESC`
    );
    return rows.map((row: any) => row.year);
  }

  // Получить статистику по лицензионным игрокам
  static async getStatistics(year: number = new Date().getFullYear()): Promise<{
    total: number;
    cities: { city: string; count: number }[];
  }> {
    const [totalRows] = await pool.execute<RowDataPacket[]>(
      `SELECT COUNT(*) as count FROM licensed_players lp WHERE ${licenseListYear} = ?`,
      [year]
    );

    const [citiesRows] = await pool.execute<RowDataPacket[]>(
      `SELECT p.city, COUNT(*) as count 
       FROM licensed_players lp
       JOIN players p ON lp.player_id = p.id
       WHERE ${licenseListYear} = ? AND p.city IS NOT NULL
       GROUP BY p.city 
       ORDER BY count DESC`,
      [year]
    );

    return {
      total: (totalRows[0] as any).count,
      cities: citiesRows as { city: string; count: number }[],
    };
  }
}
