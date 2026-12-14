import { expect, test } from "@playwright/test";
import { ymdFromSqlDate } from "../../utils/ymdDate";

test.describe("ymdFromSqlDate", () => {
  test("принимает YYYY-MM-DD", () => {
    expect(ymdFromSqlDate("2026-03-15")).toBe("2026-03-15");
  });

  test("отрезает время от ISO-строки", () => {
    expect(ymdFromSqlDate("2026-03-15T00:00:00.000Z")).toBe("2026-03-15");
  });

  test("отклоняет пустые и некорректные значения", () => {
    expect(ymdFromSqlDate(null)).toBeNull();
    expect(ymdFromSqlDate("")).toBeNull();
    expect(ymdFromSqlDate("15.03.2026")).toBeNull();
    expect(ymdFromSqlDate("2026-13-01")).toBeNull();
  });
});
