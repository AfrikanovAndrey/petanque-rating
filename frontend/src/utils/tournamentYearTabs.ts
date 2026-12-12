import { Tournament, TournamentStatus } from "../types";

export function getTournamentYear(tournament: Pick<Tournament, "date">): number {
  return new Date(tournament.date).getFullYear();
}

export type BuildYearTabsOptions = {
  /** Для админки: вкладка следующего года, если есть любые турниры (в т.ч. черновики) */
  includeNextYearWhenHasTournaments?: boolean;
};

/** Вкладки: следующий год (при анонсе или открытой регистрации) → текущий → прошлые по убыванию */
export function buildYearTabs(
  tournaments: Pick<Tournament, "date" | "status">[],
  currentYear: number,
  options?: BuildYearTabsOptions
): number[] {
  const nextYear = currentYear + 1;
  const hasNextYearAnnouncementOrRegistration = tournaments.some(
    (t) =>
      getTournamentYear(t) === nextYear &&
      (t.status === TournamentStatus.ANNOUNCEMENT ||
        t.status === TournamentStatus.REGISTRATION)
  );
  const hasNextYearTournaments = tournaments.some(
    (t) => getTournamentYear(t) === nextYear
  );
  const showNextYear =
    hasNextYearAnnouncementOrRegistration ||
    (options?.includeNextYearWhenHasTournaments === true &&
      hasNextYearTournaments);

  const pastYears = [
    ...new Set(
      tournaments
        .map(getTournamentYear)
        .filter((year) => year < currentYear)
    ),
  ].sort((a, b) => b - a);

  const tabs: number[] = [];
  if (showNextYear) {
    tabs.push(nextYear);
  }
  tabs.push(currentYear);
  tabs.push(...pastYears);
  return tabs;
}

export function filterTournamentsByYear<T extends Pick<Tournament, "date">>(
  tournaments: T[],
  year: number
): T[] {
  return tournaments
    .filter((t) => getTournamentYear(t) === year)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}

export function isUpcomingTournament(
  tournament: Pick<Tournament, "date" | "end_date">,
  today: number
): boolean {
  return new Date(tournament.end_date || tournament.date).getTime() >= today;
}
