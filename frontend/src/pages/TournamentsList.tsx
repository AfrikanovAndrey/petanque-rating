import TournamentListRows from "../components/TournamentListRows";
import { isUpcomingTournament } from "../utils/tournamentYearTabs";
import { TrophyIcon } from "@heroicons/react/24/outline";
import React, { useEffect, useMemo, useState } from "react";
import { useQuery } from "react-query";
import { Link, useParams, useNavigate } from "react-router-dom";
import TournamentListFiltersPanel from "../components/TournamentListFiltersPanel";
import { getRegions, tournamentsApi } from "../services/api";
import { type PublicTournamentListItem, TournamentStatus } from "../types";
import {
  applyTournamentListFilters,
  buildYearTabs,
  cn,
  EMPTY_TOURNAMENT_LIST_FILTERS,
  filterTournamentsByYear,
  formatTournamentDate,
  getTornamentCategoryText,
  getTournamentStatusText,
  getTournamentYear,
  getTournamentTypeIcons,
  loadTournamentFiltersFromCookie,
  saveTournamentFiltersToCookie,
  type TournamentListFilters,
} from "../utils";
import {
  canUsePreferenceCookies,
  COOKIE_CONSENT_RESET_EVENT,
} from "../utils/cookieConsent";

const TournamentsList: React.FC = () => {
  const {regionId} = useParams();
  const {data: regions} = useQuery("regions", getRegions);
  const navigate = useNavigate();
  const currentYear = new Date().getFullYear();
  const [manualYear, setSelectedYear] = useState<number | null>(null);
  const [filters, setFilters] = useState<TournamentListFilters>(() =>
    loadTournamentFiltersFromCookie()
  );

  const {
    data: allTournaments,
    isLoading,
    error,
  } = useQuery(["tournaments", "public"], async () => {
    const response = await tournamentsApi.getAllTournaments();
    return response.data.data || [];
  });

  const tournaments = useMemo(() => {
    if (!regionId) return allTournaments;
    return allTournaments?.filter(tournament =>
      tournament.region_id === Number(regionId) &&
      (tournament.category === "NO_RATING" || tournament.category === "REGIONAL")
    );
  }, [allTournaments, regionId]);

  const yearTabs = useMemo(
    () => (tournaments?.length ? buildYearTabs(tournaments, currentYear, {
      includeNextYearWhenHasTournaments: true,
    }) : []),
    [tournaments, currentYear]
  );

  const today = new Date().setHours(0, 0, 0, 0);
  const hasCurrentYearUpcoming = tournaments?.some(
    (t) => getTournamentYear(t) === currentYear && isUpcomingTournament(t, today)
  );
  const defaultYear =
    !hasCurrentYearUpcoming && yearTabs.includes(currentYear + 1)
      ? currentYear + 1
      : currentYear;
  const selectedYear =
    manualYear !== null && yearTabs.includes(manualYear) ? manualYear : defaultYear;

  useEffect(() => {
    const resetFiltersOnConsentChange = () => {
      setFilters({ ...EMPTY_TOURNAMENT_LIST_FILTERS });
    };
    window.addEventListener(
      COOKIE_CONSENT_RESET_EVENT,
      resetFiltersOnConsentChange
    );
    return () => {
      window.removeEventListener(
        COOKIE_CONSENT_RESET_EVENT,
        resetFiltersOnConsentChange
      );
    };
  }, []);

  useEffect(() => {
    if (!canUsePreferenceCookies()) {
      return;
    }
    saveTournamentFiltersToCookie(filters);
  }, [filters]);

  const yearTournaments = useMemo(() => {
    if (!tournaments) {
      return [];
    }
    return filterTournamentsByYear(tournaments, selectedYear);
  }, [tournaments, selectedYear]);

  const displayedTournaments = useMemo(
    () => applyTournamentListFilters(yearTournaments, filters),
    [yearTournaments, filters]
  );

  const tableRef = React.useRef<HTMLTableElement>(null);

  React.useLayoutEffect(() => {
    const table = tableRef.current;
    const head = table?.tHead;
    const navigation = document.querySelector("header");
    if (!table || !head) return;

    // The horizontal scroll container prevents sticky positioning relative to the page.
    const updateHeader = () => {
      const { top, height } = table.getBoundingClientRect();
      const navBottom = navigation?.getBoundingClientRect().bottom ?? 0;
      const offset = Math.max(0, Math.min(navBottom - top, height - head.offsetHeight));
      head.style.transform = `translateY(${offset}px)`;
    };

    updateHeader();
    const observer = new ResizeObserver(updateHeader);
    observer.observe(table);
    if (navigation) observer.observe(navigation);
    window.addEventListener("scroll", updateHeader, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", updateHeader);
    };
  }, [isLoading, error]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin h-8 w-8 border-2 border-primary-600 border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-gray-600">Загрузка турниров...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <TrophyIcon className="mx-auto h-12 w-12 text-gray-400 mb-4" />
        <h3 className="text-lg font-medium text-gray-900 mb-2">
          Ошибка загрузки
        </h3>
        <p className="text-gray-500">Не удалось загрузить список турниров</p>
      </div>
    );
  }

  const publicSnapshotPath = (tournament: {
    id: number;
    status?: TournamentStatus | null;
  }) => {
    if (tournament.status === TournamentStatus.REGISTRATION) {
      return `/tournaments/${tournament.id}/registration`;
    }
    if (tournament.status === TournamentStatus.FINISHED) {
      return `/tournaments/${tournament.id}/finished`;
    }
    return `/tournaments/${tournament.id}/in-progress`;
  };

  const renderTournament = (tournament: PublicTournamentListItem) => {
    const isUnrated = ["NO_RATING", "CLUB"].includes(tournament.category);
    const navigatesToPublicSnapshot =
      tournament.status === TournamentStatus.REGISTRATION ||
      tournament.status === TournamentStatus.FINAL_REGISTRATION ||
      tournament.status === TournamentStatus.IN_PROGRESS ||
      tournament.status === TournamentStatus.FINISHED;

    return (
      <tr
        key={tournament.id}
        data-tournament-category={tournament.category}
        className={cn(
          navigatesToPublicSnapshot && "cursor-pointer",
          isUnrated && "!bg-[#c6e0b4]",
        )}
        onClick={
          navigatesToPublicSnapshot
            ? () => navigate(publicSnapshotPath(tournament))
            : undefined
        }
      >
        <td className="px-2 py-4 text-center text-sm text-gray-900">
          {formatTournamentDate(tournament.date, tournament.end_date, true)}
        </td>
        <td className="w-px px-1 py-4 whitespace-nowrap text-center">
          {getTournamentTypeIcons(tournament.type)}
        </td>
        <td className="px-4 sm:px-6 py-4 text-sm font-medium text-gray-900">
          {navigatesToPublicSnapshot ? (
            <Link
              to={publicSnapshotPath(tournament)}
              onClick={(event) => event.stopPropagation()}
              className="rounded outline-none hover:text-primary-700 focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
            >
              {tournament.name}
            </Link>
          ) : (
            tournament.name
          )}
        </td>
        <td className="px-4 py-4 text-center text-sm text-gray-700">
          {regions?.find(region => region.id === tournament.region_id)?.name || "—"}
        </td>
        <td className="px-4 py-4 text-center text-sm text-gray-700">
          {tournament.venue || (
            <span className="text-gray-400">—</span>
          )}
        </td>
        <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-center text-sm">
          {tournament.status !== TournamentStatus.ANNOUNCEMENT &&
            getTournamentStatusText(tournament.status)}
        </td>
        <td className="px-4 sm:px-6 py-4 text-center text-sm text-gray-700">
          {tournament.organizer_organization || (
            <span className="text-gray-400">—</span>
          )}
        </td>
        <td className="px-3 py-4 whitespace-nowrap text-center text-sm text-gray-700">
          {isUnrated
            ? null
            : getTornamentCategoryText(tournament.category) ?? "—"}
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid items-center gap-3 sm:grid-cols-[minmax(12rem,1fr)_auto_minmax(12rem,1fr)]">
        <div className="flex items-center gap-2">
          <TrophyIcon className="h-8 w-8 text-primary-600" aria-hidden="true" />
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
            Турниры{regionId && regions && ` · ${regions.find(region => region.id === Number(regionId))?.name ?? "Регион не найден"}`}
          </h1>
        </div>

        {yearTabs.length > 0 && (
          <div
            className="flex flex-wrap justify-center gap-2"
            role="tablist"
            aria-label="Турниры по годам"
          >
            {yearTabs.map((year) => (
              <button
                key={year}
                type="button"
                role="tab"
                aria-selected={selectedYear === year}
                onClick={() => setSelectedYear(year)}
                className={cn(
                  "px-4 py-2 rounded-lg text-sm font-medium transition-colors",
                  selectedYear === year
                    ? "bg-primary-600 text-white shadow"
                    : "bg-white text-gray-700 shadow hover:bg-gray-50"
                )}
              >
                {year}
              </button>
            ))}
          </div>
        )}
      </div>

      {tournaments && tournaments.length > 0 && (
        <div className="flex justify-center">
          <TournamentListFiltersPanel filters={filters} onChange={setFilters} />
        </div>
      )}

      <div className="lg:-mx-[68px] 2xl:-mx-[196px] overflow-x-auto rounded-lg bg-white shadow">
        <table ref={tableRef} className="min-w-[1180px] w-full">
          <thead className="relative z-10 bg-gray-50 shadow-sm">
            <tr>
              <th
                scope="col"
                className="w-28 px-2 py-3 text-center text-xs font-medium text-gray-900 uppercase tracking-wider"
              >
                Дата проведения
              </th>
              <th
                scope="col"
                className="w-px px-1 py-3 text-center text-xs font-medium text-gray-900 uppercase tracking-wider"
              >
                Формат
              </th>
              <th
                scope="col"
                className="min-w-[300px] px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider"
              >
                Название турнира
              </th>
              <th
                scope="col"
                className="min-w-[208px] px-4 py-3 text-center text-xs font-medium text-gray-900 uppercase tracking-wider"
              >
                Регион
              </th>
              <th scope="col" className="px-4 py-3 text-center text-xs uppercase">
                Место проведения
              </th>
              <th
                scope="col"
                className="px-4 sm:px-6 py-3 text-center text-xs font-medium text-gray-900 uppercase tracking-wider"
              >
                Статус
              </th>
              <th
                scope="col"
                className="px-4 sm:px-6 py-3 text-center text-xs font-medium text-gray-900 uppercase tracking-wider"
              >
                Организатор
              </th>
              <th scope="col" className="min-w-[160px] px-3 py-3 text-center text-xs font-medium text-gray-900 uppercase tracking-wider">
                Категория
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            <TournamentListRows
              key={selectedYear}
              initiallyExpanded={selectedYear < defaultYear}
              tournaments={displayedTournaments}
              colSpan={8}
              showEmptyYear={yearTournaments.length === 0}
            >
              {renderTournament}
            </TournamentListRows>
            {yearTournaments.length > 0 && displayedTournaments.length === 0 && (
              <tr>
                <td colSpan={8} className="px-6 py-12 text-center">
                  <TrophyIcon className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">
                    Нет турниров
                  </h3>
                  <p className="text-gray-500 mb-4">
                    Нет турниров по выбранным фильтрам
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setFilters({
                        statuses: [],
                        types: [],
                        categories: [],
                      })
                    }
                    className="text-sm font-medium text-primary-600 hover:text-primary-800"
                  >
                    Сбросить фильтры
                  </button>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default TournamentsList;
