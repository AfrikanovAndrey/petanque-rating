import { ArrowDownIcon, ArrowUpIcon } from "@heroicons/react/24/outline";
import { useState, type ReactNode } from "react";
import type { Tournament } from "../types";
import { isUpcomingTournament } from "../utils/tournamentYearTabs";

interface Props<T> {
  tournaments: T[];
  colSpan: number;
  showEmptyYear?: boolean;
  initiallyExpanded: boolean;
  children: (tournament: T) => ReactNode;
}

export default function TournamentListRows<T extends Pick<Tournament, "date" | "end_date">>({
  tournaments,
  colSpan,
  showEmptyYear = false,
  initiallyExpanded,
  children: renderRow,
}: Props<T>) {
  const [showPastTournaments, setShowPastTournaments] = useState(initiallyExpanded);
  const today = new Date().setHours(0, 0, 0, 0);
  const pastTournaments: T[] = [];
  const upcomingTournaments: T[] = [];
  for (const tournament of tournaments) {
    const group = isUpcomingTournament(tournament, today) ? upcomingTournaments : pastTournaments;
    group.push(tournament);
  }
  const ArrowIcon = showPastTournaments ? ArrowUpIcon : ArrowDownIcon;

  return (
    <>
      {showPastTournaments && pastTournaments.map(renderRow)}
      {pastTournaments.length > 0 && (
        <tr>
          <td colSpan={colSpan} className="py-3 text-center">
            <button
              type="button"
              aria-expanded={showPastTournaments}
              onClick={() => setShowPastTournaments((prev) => !prev)}
              className="inline-flex items-center gap-2 text-sm font-medium text-primary-600 hover:text-primary-800"
            >
              {showPastTournaments
                ? "Скрыть прошедшие турниры"
                : "Показать прошедшие турниры"}
              <ArrowIcon aria-hidden="true" className="h-4 w-4" />
            </button>
          </td>
        </tr>
      )}
      {upcomingTournaments.map(renderRow)}
      {upcomingTournaments.length === 0 && (!showPastTournaments || !pastTournaments.length) &&
        (pastTournaments.length > 0 || showEmptyYear) && (
          <tr>
            <td colSpan={colSpan} className="py-6 text-center text-gray-500">
              Предстоящие турниры отсутствуют
            </td>
          </tr>
        )}
    </>
  );
}
