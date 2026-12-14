import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import {
  TournamentCategory,
  TournamentStatus,
  TournamentType,
  UserRole,
} from "../types";

// Реэкспорт функции для получения иконок типа турнира
export { getTournamentTypeIcons } from "./tournamentIcons";

export {
  buildYearTabs,
  filterTournamentsByYear,
  getTournamentYear,
} from "./tournamentYearTabs";

import { clearAdminTournamentFiltersCookie } from "./tournamentFiltersCookie";

export {
  applyTournamentListFilters,
  EMPTY_TOURNAMENT_LIST_FILTERS,
  hasActiveTournamentFilters,
  loadAdminTournamentFiltersFromCookie,
  loadTournamentFiltersFromCookie,
  saveAdminTournamentFiltersToCookie,
  saveTournamentFiltersToCookie,
  TOURNAMENT_FILTER_ADMIN_STATUS_OPTIONS,
  type TournamentListFilters,
} from "./tournamentFiltersCookie";

// Утилита для объединения классов Tailwind
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Форматирование даты
export function formatDate(dateString: string): string {
  try {
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      const [year, month, day] = dateString.split("-").map(Number);
      return new Date(year, month - 1, day).toLocaleDateString("ru-RU", {
        year: "numeric",
        month: "numeric",
        day: "numeric",
      });
    }
    const date = new Date(dateString);
    return date.toLocaleDateString("ru-RU", {
      year: "numeric",
      month: "numeric",
      day: "numeric",
    });
  } catch {
    return dateString;
  }
}

export function parseDate(dateString: string): Date {
  let date: Date;
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    const [year, month, day] = dateString.split("-").map(Number);
    date = new Date(year, month - 1, day);
  } else {
    date = new Date(dateString);
  }
  return date;
}

export function formatDateWithoutYear(dateString: string): string {
  try {
    let date: Date;
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      const [year, month, day] = dateString.split("-").map(Number);
      date = new Date(year, month - 1, day);
    } else {
      date = new Date(dateString);
    }
    return date.toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "long",
    });
  } catch {
    return dateString;
  }
}

export function formatTournamentDate(
  dateString: string,
  endDateString?: string | null,
  withoutYear: boolean = false
): string {
  try {
    const startDate = parseDate(dateString);

    if (!endDateString) {
      return formatTournamentDatePart(startDate, withoutYear);
    }

    const endDate = parseDate(endDateString);

    if (startDate.getTime() === endDate.getTime()) {
      return formatTournamentDatePart(startDate, withoutYear);
    }

    return formatTournamentDateRange(startDate, endDate, withoutYear);
  } catch {
    return endDateString
      ? `${dateString} — ${endDateString}`
      : dateString;
  }
}

function formatTournamentDatePart(
  date: Date,
  withoutYear: boolean
): string {
  if (withoutYear) {
    return date.toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "long",
    });
  }

  return date.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatTournamentDateRange(
  startDate: Date,
  endDate: Date,
  withoutYear: boolean
): string {
  const sameMonthAndYear =
    startDate.getFullYear() === endDate.getFullYear() &&
    startDate.getMonth() === endDate.getMonth();

  if (sameMonthAndYear) {
    const month = getMonthInGenitive(endDate);

    if (withoutYear) {
      return `${startDate.getDate()}–${endDate.getDate()} ${month}`;
    }

    const year = endDate.getFullYear();

    return `${startDate.getDate()}–${endDate.getDate()} ${month} ${year}`;
  }

  return `${formatTournamentDatePart(startDate, withoutYear)} — ${formatTournamentDatePart(endDate, withoutYear)}`;
}

function getMonthInGenitive(date: Date): string {
  const parts = new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
  }).formatToParts(date);

  return parts.find((part) => part.type === "month")?.value ?? "";
}


/** Сегодня в формате YYYY-MM-DD (локальная дата) */
export function todayDateStr(): string {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Форматирование даты для input[type="date"] (YYYY-MM-DD)
export function formatDateForInput(dateString: string): string {
  try {
    const date = new Date(dateString);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  } catch {
    return dateString;
  }
}

/** YYYY-MM-DD для расчёта рейтинга команд; undefined — актуальный рейтинг */
export function tournamentRatingAsOfDate(
  ratingFixedDate: string | null | undefined
): string | undefined {
  if (!ratingFixedDate) {
    return undefined;
  }
  return formatDateForInput(String(ratingFixedDate));
}


export function getTornamentCategoryText(category: TournamentCategory) {
  if (category === "FEDERAL") {
    return "РФП";
  } else if (category === "REGIONAL") {
    return "Региональный";
  } else if (category === "CHAMPIONSHIP") {
    return "Чемпионат";
  } else if (category === "NO_RATING" || category === "CLUB") {
    return "Без рейтинга";
  }
}

export function tournamentCategoryToFormValue(
  category: TournamentCategory,
): string {
  if (category === "FEDERAL") {
    return "1";
  }
  if (category === "REGIONAL") {
    return "2";
  }
  if (category === "CHAMPIONSHIP") {
    return "4";
  }
  return "3";
}

export function getTournamentStatusText(
  status: TournamentStatus | string | undefined,
): string {
  const key = status ?? TournamentStatus.FINISHED;
  switch (key) {
    case TournamentStatus.DRAFT:
      return "Черновик";
    case TournamentStatus.ANNOUNCEMENT:
      return "Анонс";
    case TournamentStatus.REGISTRATION:
      return "Регистрация";
    case TournamentStatus.FINAL_REGISTRATION:
      return "Финальная регистрация";
    case TournamentStatus.IN_PROGRESS:
      return "В процессе";
    case TournamentStatus.FINISHED:
    default:
      return "Завершён";
  }
}

export function getTournamentTypeText(type: TournamentType) {
  switch (type) {
    case "TEAM":
      return "Командный";
    case "TRIPLETTE":
      return "Триплеты";
    case "DOUBLETTE_MALE":
      return "Дуплеты мужские";
    case "DOUBLETTE_FEMALE":
      return "Дуплеты женские";
    case "DOUBLETTE_MIXT":
      return "Дуплеты микст";
    case "DOUBLETTE_ANY":
      return "Дуплеты смешанные";
    case "TET_A_TET_MALE":
      return "Тет-а-тет мужской";
    case "TET_A_TET_FEMALE":
      return "Тет-а-тет женский";
    case "TET_A_TET_ANY":
      return "Тет-а-тет смешанный";
  }
}

// Форматирование времени
export function formatDateTime(dateString: string): string {
  try {
    const date = new Date(dateString);
    return date.toLocaleString("ru-RU", {
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateString;
  }
}

// Форматирование чисел с разделителями тысяч
export function formatNumber(num: number): string {
  return num.toLocaleString("ru-RU");
}

// Проверка авторизации
export function isAuthenticated(): boolean {
  return !!localStorage.getItem("admin_token");
}

/** Возвращает нормализованный список ролей пользователя. */
export function getUserRoles(
  input:
    | {
        role?: UserRole;
        roles?: UserRole[];
      }
    | UserRole
    | null
    | undefined,
): UserRole[] {
  if (!input) return [];
  if (typeof input === "string") return [input];
  const fromArray = input.roles && input.roles.length > 0 ? input.roles : [];
  const merged =
    fromArray.length > 0 ? fromArray : input.role ? [input.role] : [];
  return [...new Set(merged)];
}

/** Проверка наличия хотя бы одной роли у пользователя. */
export function hasAnyUserRole(
  user: { role?: UserRole; roles?: UserRole[] } | null | undefined,
  allowedRoles: UserRole[],
): boolean {
  const roles = getUserRoles(user);
  return allowedRoles.some((role) => roles.includes(role));
}

/**
 * Может ли пользователь управлять данными турнира (заявки, сетки, счета…).
 * ADMIN — всегда; MANAGER — только свой турнир.
 */
export function canManageTournamentData(
  user: { id?: number; role?: UserRole; roles?: UserRole[] } | null | undefined,
  tournament: { organizer_user_id?: number | null } | null | undefined,
): boolean {
  if (!user || !tournament) {
    return false;
  }
  if (hasAnyUserRole(user, [UserRole.ADMIN])) {
    return true;
  }
  if (!hasAnyUserRole(user, [UserRole.MANAGER])) {
    return false;
  }
  return user.id != null && tournament.organizer_user_id === user.id;
}

/**
 * Удаление турнира: ADMIN — всегда; организатор — не FINISHED с признанными результатами.
 */
export function canDeleteTournament(
  user: { id?: number; role?: UserRole; roles?: UserRole[] } | null | undefined,
  tournament:
    | {
        status?: TournamentStatus;
        results_validated_at?: string | null;
      }
    | null
    | undefined,
): boolean {
  if (!user || !tournament) {
    return false;
  }
  if (hasAnyUserRole(user, [UserRole.ADMIN])) {
    return true;
  }
  if (
    tournament.status === TournamentStatus.FINISHED &&
    tournament.results_validated_at
  ) {
    return false;
  }
  return true;
}

/** Стартовая страница админки после входа в зависимости от роли(ей) */
export function getAdminHomePath(roleOrRoles: UserRole | UserRole[]): string {
  const roles = Array.isArray(roleOrRoles) ? roleOrRoles : [roleOrRoles];
  if (roles.includes(UserRole.ADMIN)) return "/admin/dashboard";
  if (roles.includes(UserRole.MANAGER)) return "/admin/tournaments";
  if (roles.includes(UserRole.LICENSE_MANAGER)) return "/admin/players";
  if (roles.includes(UserRole.PRESIDIUM_MEMBER)) return "/admin/tournaments";
  if (roles.includes(UserRole.CLUB_OWNER)) return "/admin/clubs";
  return "/admin/tournaments";
}

export function getUserRoleLabel(role: UserRole): string {
  switch (role) {
    case UserRole.ADMIN:
      return "Администратор";
    case UserRole.MANAGER:
      return "Организатор турнира";
    case UserRole.LICENSE_MANAGER:
      return "Менеджер лицензий";
    case UserRole.PRESIDIUM_MEMBER:
      return "Член президиума";
    case UserRole.CLUB_OWNER:
      return "Владелец клуба";
    default:
      return String(role);
  }
}

export function getUserRolesLabel(roles: UserRole[]): string {
  if (roles.length === 0) return "—";
  return roles.map((role) => getUserRoleLabel(role)).join(", ");
}

// Выход из системы
export function logout(): void {
  localStorage.removeItem("admin_token");
  localStorage.removeItem("current_user");
  clearAdminTournamentFiltersCookie();
  window.location.href = "/admin/login";
}

/** Текст регламента для UI: пусто и служебные артефакты сборки не показываем как регламент. */
export function regulationsForDisplay(raw: string | null | undefined): string {
  const s = raw?.trim();
  if (!s) return "— не указан —";
  if (/\[vite\]|Internal server error|Failed to resolve import/i.test(s)) {
    return "— не указан —";
  }
  return s;
}

// Обработка ошибок API
export function handleApiError(error: any): string {
  if (error.response?.data?.message) {
    return error.response.data.message;
  }

  if (error.response?.status === 404) {
    return "Ресурс не найден";
  }

  if (error.response?.status === 401) {
    return "Ошибка авторизации";
  }

  if (error.response?.status >= 500) {
    return "Внутренняя ошибка сервера";
  }

  if (error.code === "NETWORK_ERROR") {
    return "Ошибка сети";
  }

  return error.message || "Произошла неизвестная ошибка";
}
