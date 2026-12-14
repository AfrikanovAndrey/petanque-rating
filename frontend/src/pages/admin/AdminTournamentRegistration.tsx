import {
  ArrowDownTrayIcon,
  ArrowLeftIcon,
  ArrowUpTrayIcon,
  ArrowUturnLeftIcon,
  DocumentArrowUpIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ClipboardDocumentListIcon,
  PencilSquareIcon,
  TrashIcon,
  UserPlusIcon,
} from "@heroicons/react/24/outline";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import TournamentStartWizardModal from "../../components/admin/TournamentStartWizardModal";
import TournamentResultsUploadModal from "../../components/admin/TournamentResultsUploadModal";
import { EditRegisteredTeamModal } from "../../components/EditRegisteredTeamModal";
import { RegisterTeamModal } from "../../components/RegisterTeamModal";
import RegulationsMarkdown from "../../components/RegulationsMarkdown";
import { adminApi, getRegions, ratingApi } from "../../services/api";
import {
  TournamentRegisteredTeam,
  TournamentStatus,
  TournamentType,
} from "../../types";
import {
  formatDate,
  formatDateTime,
  formatDateForInput,
  getTornamentCategoryText,
  tournamentCategoryToFormValue,
  handleApiError,
  tournamentRatingAsOfDate,
} from "../../utils";
import CsvUtils from "../../utils/csv";
import {
  compareTeamsByRating,
  playerPointsFromNames,
  teamRatingFromPlayerPoints,
} from "../../utils/swissSeed";

interface TournamentParamsForm {
  name: string;
  date: string;
  end_date: string;
  type: TournamentType;
  category: string;
  status: TournamentStatus;
  regulations: string;
  region_id: string;
  venue: string;
  organizer_organization: string;
  fix_rating: boolean;
  rating_fixed_date: string;
  conducted_online: boolean;
}

type TeamsSortColumn = "rating" | "updated_at" | "status";
type SortDirection = "asc" | "desc";

const AdminTournamentRegistration: React.FC = () => {
  const { tournamentId: tournamentIdParam } = useParams<{
    tournamentId: string;
  }>();
  const tournamentId = parseInt(tournamentIdParam || "", 10);
  const location = useLocation();
  const isDraftPage = location.pathname.endsWith("/draft");
  const isFinalRegistrationPage = location.pathname.endsWith(
    "/final-registration"
  );
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [teamForEdit, setTeamForEdit] = useState<TournamentRegisteredTeam | null>(
    null
  );
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [startWizardOpen, setStartWizardOpen] = useState(false);
  const [resultsUploadModalOpen, setResultsUploadModalOpen] = useState(false);
  const csvImportInputRef = useRef<HTMLInputElement>(null);
  const [teamsSortColumn, setTeamsSortColumn] = useState<TeamsSortColumn | null>(
    null
  );
  const [teamsSortDirection, setTeamsSortDirection] =
    useState<SortDirection>("desc");

  const pageQueryKey = isDraftPage
    ? (["tournamentDraft", tournamentId] as const)
    : isFinalRegistrationPage
      ? (["tournamentFinalRegistration", tournamentId] as const)
      : (["tournamentRegistration", tournamentId] as const);

  const { data, isLoading, error } = useQuery(
    pageQueryKey,
    async () => {
      const response = isDraftPage
        ? await adminApi.getTournamentDraftPage(tournamentId)
        : await adminApi.getTournamentRegistrationPage(tournamentId);
      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.message || "Не удалось загрузить данные");
      }
      return response.data.data;
    },
    {
      enabled: Number.isFinite(tournamentId) && tournamentId > 0,
      retry: false,
    }
  );

  const { data: regions = [] } = useQuery("regions", getRegions);

  const { data: fullRating } = useQuery(
    [
      "registrationFullRating",
      tournamentRatingAsOfDate(data?.tournament.rating_fixed_date) ?? "today",
    ],
    async () => {
      const asOf = tournamentRatingAsOfDate(data?.tournament.rating_fixed_date);
      const response = await ratingApi.getFullRating(
        asOf ? { date: asOf } : undefined
      );
      return response.data.success && response.data.data ? response.data.data : [];
    },
    {
      enabled: Boolean(data?.tournament),
      retry: false,
      staleTime: 60_000,
    }
  );

  const ratingByPlayerName = useMemo(
    () =>
      new Map(
        (fullRating ?? []).map((player) => [
          player.player_name,
          player.total_points,
        ])
      ),
    [fullRating]
  );

  const teams = data?.teams ?? [];
  const tournamentType = data?.tournament?.type ?? TournamentType.TRIPLETTE;

  const getTeamPlayerPoints = useCallback(
    (players: string[]) => playerPointsFromNames(players, ratingByPlayerName),
    [ratingByPlayerName]
  );

  const getTeamTotalRating = useCallback(
    (players: string[]) =>
      teamRatingFromPlayerPoints(getTeamPlayerPoints(players), tournamentType),
    [getTeamPlayerPoints, tournamentType]
  );

  const handleTeamsSortClick = useCallback(
    (column: TeamsSortColumn) => {
      if (teamsSortColumn === column) {
        setTeamsSortDirection((direction) =>
          direction === "asc" ? "desc" : "asc"
        );
        return;
      }
      setTeamsSortColumn(column);
      setTeamsSortDirection(column === "status" ? "asc" : "desc");
    },
    [teamsSortColumn]
  );

  const sortedTeams = useMemo(() => {
    if (!teamsSortColumn) {
      return teams;
    }

    return [...teams].sort((a, b) => {
      let comparison = 0;
      if (teamsSortColumn === "rating") {
        comparison = -compareTeamsByRating(
          getTeamPlayerPoints(a.players),
          getTeamPlayerPoints(b.players),
          tournamentType
        );
      } else if (teamsSortColumn === "updated_at") {
        comparison =
          new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime();
      } else {
        comparison = Number(a.is_confirmed) - Number(b.is_confirmed);
      }
      return teamsSortDirection === "asc" ? comparison : -comparison;
    });
  }, [
    teams,
    teamsSortColumn,
    teamsSortDirection,
    getTeamPlayerPoints,
    tournamentType,
  ]);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    getValues,
    formState: { errors, isDirty },
  } = useForm<TournamentParamsForm>({
    defaultValues: {
      name: "",
      date: "",
      end_date: "",
      type: TournamentType.TRIPLETTE,
      category: "1",
      status: isDraftPage
        ? TournamentStatus.DRAFT
        : TournamentStatus.REGISTRATION,
      regulations: "",
      region_id: "",
      venue: "",
      organizer_organization: "",
      fix_rating: false,
      rating_fixed_date: "",
    },
  });

  useEffect(() => {
    if (!data?.tournament) return;
    const status = data.tournament.status;
    if (
      status === TournamentStatus.FINAL_REGISTRATION &&
      !isFinalRegistrationPage &&
      !isDraftPage
    ) {
      navigate(`/admin/tournaments/${tournamentId}/final-registration`, {
        replace: true,
      });
      return;
    }
    if (
      status === TournamentStatus.REGISTRATION &&
      isFinalRegistrationPage
    ) {
      navigate(`/admin/tournaments/${tournamentId}/registration`, {
        replace: true,
      });
    }
  }, [
    data?.tournament,
    isFinalRegistrationPage,
    isDraftPage,
    navigate,
    tournamentId,
  ]);

  useEffect(() => {
    if (!data?.tournament) return;
    const t = data.tournament;
    reset({
      name: t.name,
      date: formatDateForInput(t.date),
      end_date: t.end_date ? formatDateForInput(String(t.end_date)) : "",
      type: t.type as TournamentType,
      category: tournamentCategoryToFormValue(t.category),
      status: (t.status ??
        (isDraftPage
          ? TournamentStatus.DRAFT
          : isFinalRegistrationPage
            ? TournamentStatus.FINAL_REGISTRATION
            : TournamentStatus.REGISTRATION)) as TournamentStatus,
      regulations: t.regulations ?? "",
      region_id: String(t.region_id ?? ""),
      venue: t.venue ?? "",
      organizer_organization: t.organizer_organization ?? "",
      fix_rating: Boolean(t.rating_fixed_date),
      rating_fixed_date: t.rating_fixed_date
        ? formatDateForInput(String(t.rating_fixed_date))
        : "",
      conducted_online: t.conducted_online !== false,
    });
  }, [data, reset, isDraftPage, isFinalRegistrationPage]);

  const updateMutation = useMutation(
    async (form: TournamentParamsForm) => {
      return adminApi.updateTournament(tournamentId, {
        name: form.name,
        type: form.type,
        category: form.category,
        date: form.date,
        end_date: form.end_date || null,
        status: form.status,
        regulations: form.regulations.trim() === "" ? null : form.regulations,
        region_id: Number(form.region_id) || null,
        venue: form.venue.trim() === "" ? null : form.venue.trim(),
        organizer_organization: form.organizer_organization.trim() || null,
        rating_fixed_date: form.fix_rating ? form.rating_fixed_date : null,
        conducted_online: form.conducted_online,
      });
    },
    {
      onSuccess: (res, form) => {
        if (res.data.success) {
          toast.success("Параметры турнира сохранены");
          void queryClient.invalidateQueries("tournaments");
          void queryClient.invalidateQueries([
            "tournamentRegistration",
            tournamentId,
          ]);
          void queryClient.invalidateQueries([
            "tournamentFinalRegistration",
            tournamentId,
          ]);
          void queryClient.invalidateQueries(["tournamentDraft", tournamentId]);
          void queryClient.invalidateQueries("registrationFullRating");
          if (isDraftPage && form.status === TournamentStatus.REGISTRATION) {
            navigate(`/admin/tournaments/${tournamentId}/registration`);
          }
          if (!isDraftPage && form.status === TournamentStatus.DRAFT) {
            navigate(`/admin/tournaments/${tournamentId}/draft`);
          }
        } else {
          toast.error(res.data.message || "Ошибка сохранения");
        }
      },
      onError: (e) => {
        toast.error(handleApiError(e));
      },
    }
  );

  const invalidateRegistrationQueries = () => {
    void queryClient.invalidateQueries(["tournamentRegistration", tournamentId]);
    void queryClient.invalidateQueries([
      "tournamentFinalRegistration",
      tournamentId,
    ]);
    void queryClient.invalidateQueries("tournaments");
  };

  const confirmRegistrationMutation = useMutation(
    async (teamId: number) => {
      return adminApi.confirmTournamentRegistration(tournamentId, teamId);
    },
    {
      onSuccess: (res) => {
        if (res.data.success) {
          toast.success(res.data.message || "Заявка подтверждена");
          invalidateRegistrationQueries();
        } else {
          toast.error(res.data.message || "Ошибка подтверждения заявки");
        }
      },
      onError: (e) => {
        toast.error(handleApiError(e));
      },
    }
  );

  const deleteRegistrationMutation = useMutation(
    async (teamId: number) => {
      return adminApi.deleteTournamentRegistration(tournamentId, teamId);
    },
    {
      onSuccess: (res) => {
        if (res.data.success) {
          toast.success(res.data.message || "Заявка удалена");
          invalidateRegistrationQueries();
        } else {
          toast.error(res.data.message || "Ошибка удаления заявки");
        }
      },
      onError: (e) => {
        toast.error(handleApiError(e));
      },
    }
  );

  const startFinalRegistrationMutation = useMutation(
    () => adminApi.startTournament(tournamentId),
    {
      onSuccess: (res) => {
        if (res.data.success) {
          toast.success(
            res.data.message || "Турнир в статусе «Финальная регистрация»"
          );
          invalidateRegistrationQueries();
          navigate(`/admin/tournaments/${tournamentId}/final-registration`);
        } else {
          toast.error(res.data.message || "Не удалось начать турнир");
        }
      },
      onError: (e) => {
        toast.error(handleApiError(e));
      },
    }
  );

  const changeStatus = (status: TournamentStatus) =>
    handleSubmit((form) => updateMutation.mutate({ ...form, status }));

  const revertToRegistrationMutation = useMutation(
    async () =>
      adminApi.updateTournament(tournamentId, {
        status: TournamentStatus.REGISTRATION,
      }),
    {
      onSuccess: (res) => {
        if (res.data.success) {
          toast.success("Турнир возвращён в статус «Регистрация»");
          void queryClient.removeQueries([
            "tournamentFinalRegistration",
            tournamentId,
          ]);
          void queryClient.invalidateQueries([
            "tournamentRegistration",
            tournamentId,
          ]);
          void queryClient.invalidateQueries("tournaments");
          navigate(`/admin/tournaments/${tournamentId}/registration`);
        } else {
          toast.error(res.data.message || "Не удалось сменить статус");
        }
      },
      onError: (e) => {
        toast.error(handleApiError(e));
      },
    }
  );

  const importCsvMutation = useMutation(
    async (file: File) => {
      const response = await adminApi.importTournamentRegistrationsFromCsv(
        tournamentId,
        file
      );
      if (!response.data.success) {
        throw new Error(response.data.message || "Не удалось импортировать CSV");
      }
      return response.data;
    },
    {
      onSuccess: (data) => {
        toast.success(data.message || "Импорт завершён");
        const errors = data.data?.errors ?? [];
        if (errors.length > 0) {
          const preview = errors.slice(0, 5).join("\n");
          const more =
            errors.length > 5 ? `\n… и ещё ${errors.length - 5}` : "";
          toast.error(`Ошибки импорта:\n${preview}${more}`, {
            duration: 10_000,
          });
        }
        void queryClient.invalidateQueries(pageQueryKey);
        void queryClient.invalidateQueries("tournaments");
        if (csvImportInputRef.current) {
          csvImportInputRef.current.value = "";
        }
      },
      onError: (e) => {
        toast.error(handleApiError(e));
        if (csvImportInputRef.current) {
          csvImportInputRef.current.value = "";
        }
      },
    }
  );

  if (!Number.isFinite(tournamentId) || tournamentId <= 0) {
    return (
      <div className="space-y-4">
        <p className="text-red-600">Некорректный идентификатор турнира.</p>
        <Link to="/admin/tournaments" className="text-primary-600 hover:underline">
          ← К списку турниров
        </Link>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[320px]">
        <div className="text-center">
          <div className="loading-spinner mb-4 mx-auto" />
          <p className="text-gray-600">Загрузка…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
          {handleApiError(error)}
        </div>
        <Link
          to="/admin/tournaments"
          className="inline-flex items-center text-primary-600 hover:underline"
        >
          <ArrowLeftIcon className="h-4 w-4 mr-1" />
          К списку турниров
        </Link>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const { tournament } = data;
  const confirmedTeamsCount = teams.filter((team) => team.is_confirmed).length;

  const downloadTeamsCsv = () => {
    const teamsByRating = [...teams].sort((a, b) =>
      compareTeamsByRating(
        getTeamPlayerPoints(a.players),
        getTeamPlayerPoints(b.players),
        tournamentType
      )
    );
    const lines = [
      "№,состав команды,рейтинг",
      ...teamsByRating.map((team, index) => {
        const teamPlayers = team.players.join(", ");
        return `${index + 1},${CsvUtils.escapeCsvField(teamPlayers)},${getTeamTotalRating(
          team.players
        )}`;
      }),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const fileSafeTournamentName = tournament.name
      .replace(/[<>:"/\\|?*]+/g, "-")
      .trim();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Регистрация-${fileSafeTournamentName || "турнир"}-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin/tournaments"
          className="inline-flex items-center text-sm text-primary-600 hover:text-primary-800 mb-4"
        >
          <ArrowLeftIcon className="h-4 w-4 mr-1" />
          К списку турниров
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <ClipboardDocumentListIcon className="h-9 w-9 shrink-0 text-primary-600" />
            <div className="min-w-0">
              <h1 className="text-3xl font-bold text-gray-900">
              {tournament.name}
              </h1>
              <p className="mt-1 text-gray-600 break-words">
                {isDraftPage
                  ? tournament.status === TournamentStatus.ANNOUNCEMENT
                    ? "Анонс турнира"
                    : "Черновик турнира"
                  : isFinalRegistrationPage
                    ? "Финальная регистрация"
                    : "Регистрация на турнир"}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isDraftPage && tournament.status === TournamentStatus.DRAFT && (
              <button
                type="button"
                className="btn-primary shrink-0"
                disabled={updateMutation.isLoading}
                onClick={changeStatus(TournamentStatus.ANNOUNCEMENT)}
              >
                Открыть анонс
              </button>
            )}
            {isDraftPage && tournament.status === TournamentStatus.ANNOUNCEMENT && (
              <>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={updateMutation.isLoading}
                  onClick={changeStatus(TournamentStatus.DRAFT)}
                >
                  Вернуть в черновик
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={updateMutation.isLoading}
                  onClick={changeStatus(TournamentStatus.REGISTRATION)}
                >
                  Открыть регистрацию
                </button>
              </>
            )}
            {!isDraftPage &&
              !isFinalRegistrationPage &&
              tournament.status === TournamentStatus.REGISTRATION && (
                <button
                  type="button"
                  className="btn-primary shrink-0"
                  disabled={startFinalRegistrationMutation.isLoading}
                  onClick={() => {
                    if (
                      !window.confirm(
                        "Перейти к финальной регистрации? Подтверждения заявок будут сброшены — нужно будет подтвердить явку команд."
                      )
                    ) {
                      return;
                    }
                    startFinalRegistrationMutation.mutate();
                  }}
                >
                  {startFinalRegistrationMutation.isLoading
                    ? "Сохранение…"
                    : "Начать турнир"}
                </button>
              )}
            {isFinalRegistrationPage &&
              tournament.status === TournamentStatus.FINAL_REGISTRATION && (
                <>
                  <button
                    type="button"
                    className="inline-flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-900 shadow-sm hover:bg-amber-100 disabled:opacity-50"
                    disabled={revertToRegistrationMutation.isLoading}
                    onClick={() => {
                      if (
                        !window.confirm(
                          "Вернуть турнир в обычную регистрацию? Снова откроется публичная запись команд. Все текущие заявки будут отмечены как подтверждённые."
                        )
                      ) {
                        return;
                      }
                      revertToRegistrationMutation.mutate();
                    }}
                  >
                    <ArrowUturnLeftIcon className="h-5 w-5" />
                    {revertToRegistrationMutation.isLoading
                      ? "Сохранение…"
                      : "Вернуть в регистрацию"}
                  </button>
                  {tournament.conducted_online !== false ? (
                    <button
                      type="button"
                      className="btn-primary shrink-0"
                      disabled={confirmedTeamsCount === 0}
                      title={
                        confirmedTeamsCount === 0
                          ? "Подтвердите хотя бы одну команду"
                          : undefined
                      }
                      onClick={() => setStartWizardOpen(true)}
                    >
                      Начать проведение
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="inline-flex items-center gap-2 rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 shrink-0"
                      onClick={() => setResultsUploadModalOpen(true)}
                    >
                      <DocumentArrowUpIcon className="h-5 w-5 text-gray-500" />
                      Загрузить результаты
                    </button>
                  )}
                </>
              )}
          </div>
        </div>
      </div>

      <div className="card min-w-0 p-6 space-y-6">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            Параметры турнира
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Измените поля и нажмите «Сохранить».
          </p>
        </div>

        <form
          className="space-y-4"
          onSubmit={handleSubmit((form) => updateMutation.mutate(form))}
        >
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Название
            </label>
            <input
              type="text"
              className={`input-field ${errors.name ? "border-red-300" : ""}`}
              {...register("name", { required: "Укажите название" })}
            />
            {errors.name && (
              <p className="mt-1 text-sm text-red-600">{errors.name.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Дата начала
              </label>
              <input
                type="date"
                className={`input-field ${errors.date ? "border-red-300" : ""}`}
                {...register("date", { required: "Укажите дату" })}
              />
              {errors.date && (
                <p className="mt-1 text-sm text-red-600">{errors.date.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="tournament-end-date" className="block text-sm font-medium text-gray-700 mb-1">
                Дата окончания{" "}
                <span className="font-normal text-gray-500">(необязательно)</span>
              </label>
              <input
                id="tournament-end-date"
                type="date"
                className={`input-field ${errors.end_date ? "border-red-300" : ""}`}
                {...register("end_date", {
                  validate: (value, formValues) =>
                    !value ||
                    value >= formValues.date ||
                    "Дата окончания не может быть раньше даты начала",
                })}
              />
              {errors.end_date && (
                <p className="mt-1 text-sm text-red-600">
                  {errors.end_date.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Тип турнира
              </label>
              <select
                className={`input-field ${errors.type ? "border-red-300" : ""}`}
                {...register("type", { required: true })}
              >
                <option value={TournamentType.TRIPLETTE}>Триплеты</option>
                <option value={TournamentType.TEAM}>Командный</option>
                <option value={TournamentType.DOUBLETTE_MALE}>
                  Дуплеты мужские
                </option>
                <option value={TournamentType.DOUBLETTE_FEMALE}>
                  Дуплеты женские
                </option>
                <option value={TournamentType.DOUBLETTE_MIXT}>
                  Дуплеты микст
                </option>
                <option value={TournamentType.DOUBLETTE_ANY}>
                  Дуплеты смешанные
                </option>
                <option value={TournamentType.TET_A_TET_MALE}>
                  Тет-а-тет мужской
                </option>
                <option value={TournamentType.TET_A_TET_FEMALE}>
                  Тет-а-тет женский
                </option>
                <option value={TournamentType.TET_A_TET_ANY}>
                  Тет-а-тет смешанный
                </option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Категория
              </label>
              <select
                className={`input-field ${errors.category ? "border-red-300" : ""}`}
                {...register("category", { required: true })}
              >
                <option value="1">
                  1-я категория ({getTornamentCategoryText("FEDERAL")})
                </option>
                <option value="2">
                  2-я категория ({getTornamentCategoryText("REGIONAL")})
                </option>
                <option value="4">Чемпионат</option>
                <option value="3">
                  {getTornamentCategoryText("NO_RATING")}
                </option>
              </select>
            </div>
          </div>

          <label className="block">
            <span className="block text-sm font-medium text-gray-700 mb-1">Регион</span>
            <select className="input-field" value={watch("region_id")} {...register("region_id")}>
              <option value="">Не указан</option>
              {regions.map(region => (
                <option key={region.id} value={region.id}>{region.name}</option>
              ))}
            </select>
          </label>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Место проведения <span className="font-normal text-gray-500">(необязательно)</span>
            </label>
            <input
              type="text"
              className={`input-field ${errors.venue ? "border-red-300" : ""}`}
              placeholder="Город, спортивный комплекс или адрес"
              {...register("venue", {
                maxLength: {
                  value: 255,
                  message: "Не более 255 символов",
                },
              })}
            />
            {errors.venue && (
              <p className="mt-1 text-sm text-red-600">{errors.venue.message}</p>
            )}
          </div>

          <label className="block">
            <span className="block text-sm font-medium text-gray-700 mb-1">
              Организатор (клуб или федерация)
            </span>
            <input
              type="text"
              className="input-field"
              placeholder="Название клуба или федерации"
              maxLength={255}
              {...register("organizer_organization")}
            />
          </label>

          {(isDraftPage ||
            tournament.status === TournamentStatus.REGISTRATION ||
            tournament.status === TournamentStatus.FINAL_REGISTRATION) && (
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                  checked={watch("conducted_online")}
                  onChange={(e) => {
                    setValue("conducted_online", e.target.checked, {
                      shouldDirty: true,
                    });
                  }}
                />
                <span>
                  <span className="block text-sm font-medium text-gray-700">
                    Проводить турнир онлайн в системе
                  </span>
                  <span className="mt-0.5 block text-xs text-gray-500">
                    Если выключено, на финальной регистрации можно загрузить
                    итоги из Excel или Google Таблицы без группового этапа и
                    кубков в системе.
                  </span>
                </span>
              </label>
            </div>
          )}

          <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 space-y-3">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                checked={watch("fix_rating")}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setValue("fix_rating", checked, { shouldDirty: true });
                  if (checked && !getValues("rating_fixed_date")) {
                    setValue("rating_fixed_date", getValues("date") || "", {
                      shouldDirty: true,
                    });
                  }
                  if (!checked) {
                    setValue("rating_fixed_date", "", { shouldDirty: true });
                  }
                }}
              />
              <span>
                <span className="block text-sm font-medium text-gray-700">
                  Фиксировать рейтинг на указанную дату
                </span>
                <span className="mt-0.5 block text-xs text-gray-500">
                  Для посева и рейтинга команд в заявках берётся рейтинг на эту
                  дату, а не на сегодня.
                </span>
              </span>
            </label>
            {watch("fix_rating") && (
              <div className="pl-7">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Дата фиксации рейтинга
                </label>
                <input
                  type="date"
                  className={`input-field max-w-xs ${
                    errors.rating_fixed_date ? "border-red-300" : ""
                  }`}
                  {...register("rating_fixed_date", {
                    validate: (value, formValues) => {
                      if (!formValues.fix_rating) {
                        return true;
                      }
                      return value ? true : "Укажите дату фиксации рейтинга";
                    },
                  })}
                />
                {errors.rating_fixed_date && (
                  <p className="mt-1 text-sm text-red-600">
                    {errors.rating_fixed_date.message}
                  </p>
                )}
              </div>
            )}
          </div>

          <input type="hidden" {...register("status", { required: true })} />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Описание
            </label>
            <textarea
              rows={6}
              className={`input-field font-mono text-sm ${errors.regulations ? "border-red-300" : ""}`}
              placeholder="Описание для участников…"
              {...register("regulations")}
            />
            <p className="mt-1 text-xs text-gray-500">
              <a
                href="https://markdownlivepreview.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary-600 hover:underline"
              >
                Поддерживается Markdown
              </a>      
            </p>
          </div>
          <div>
            {isDraftPage && (
              <>
                <p className="mb-2 text-sm font-medium text-gray-700">
                  Предпросмотр
                </p>
                <div className="min-w-0 rounded-lg border border-gray-200 bg-gray-50 p-4">
                  <RegulationsMarkdown
                    source={watch("regulations")}
                    className="text-sm"
                  />
                </div>
              </>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-gray-200">
            <button
              type="button"
              className="btn-secondary"
              disabled={updateMutation.isLoading || !isDirty}
              onClick={() => reset()}
            >
              Сбросить
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={updateMutation.isLoading || !isDirty}
            >
              {updateMutation.isLoading ? "Сохранение…" : "Сохранить"}
            </button>
          </div>
        </form>

        {!isDraftPage && (
          <div className="rounded-md bg-gray-50 p-3 text-xs text-gray-600 border border-gray-100">
            <strong className="text-gray-700">Подсказка:</strong> при смене типа
            турнира проверьте соответствие уже записанных команд новым правилам
            состава на публичной странице регистрации.
          </div>
        )}
      </div>

      {!isDraftPage && (
      <div className="card overflow-hidden">
        <div className="border-b border-gray-200 px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                {isFinalRegistrationPage
                  ? "Команды на финальной регистрации"
                  : "Зарегистрированные команды"}
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Всего: {teams.length} • Подтверждено: {confirmedTeamsCount}
                {isFinalRegistrationPage
                  ? " — подтвердите явку команды отдельной кнопкой"
                  : ""}
                {tournamentRatingAsOfDate(tournament.rating_fixed_date)
                  ? ` • Рейтинг на ${formatDate(
                      tournamentRatingAsOfDate(tournament.rating_fixed_date)!
                    )}`
                  : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(tournament.status === TournamentStatus.REGISTRATION ||
                tournament.status === TournamentStatus.FINAL_REGISTRATION) && (
                <>
                  <button
                    type="button"
                    onClick={() => setRegisterModalOpen(true)}
                    className="inline-flex items-center gap-2 rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-primary-700"
                  >
                    <UserPlusIcon className="h-5 w-5 shrink-0" />
                    Зарегистрировать команду
                  </button>
                  <input
                    ref={csvImportInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) {
                        return;
                      }
                      importCsvMutation.mutate(file);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => csvImportInputRef.current?.click()}
                    disabled={importCsvMutation.isLoading}
                    className="inline-flex items-center gap-2 rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 disabled:opacity-50"
                    title="Формат как при скачивании: №, состав команды, рейтинг"
                  >
                    <ArrowUpTrayIcon className="h-5 w-5 text-gray-500" />
                    {importCsvMutation.isLoading
                      ? "Импорт…"
                      : "Импорт из CSV"}
                  </button>
                </>
              )}
              {teams.length > 0 && (
                <button
                  type="button"
                  onClick={downloadTeamsCsv}
                  className="inline-flex items-center gap-2 rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50"
                >
                  <ArrowDownTrayIcon className="h-5 w-5 text-gray-500" />
                  Скачать CSV
                </button>
              )}
            </div>
          </div>
        </div>
        {teams.length === 0 ? (
          <div className="px-6 py-12 text-center text-gray-500">
            Пока нет зарегистрированных команд.          
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    №
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Состав команды
                  </th>
                  <th
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase cursor-pointer select-none hover:bg-gray-100"
                    onClick={() => handleTeamsSortClick("rating")}
                    aria-sort={
                      teamsSortColumn === "rating"
                        ? teamsSortDirection === "asc"
                          ? "ascending"
                          : "descending"
                        : "none"
                    }
                  >
                    <span className="inline-flex items-center gap-1">
                      Рейтинг команды
                      {teamsSortColumn === "rating" &&
                        (teamsSortDirection === "asc" ? (
                          <ChevronUpIcon className="h-4 w-4 text-gray-500" />
                        ) : (
                          <ChevronDownIcon className="h-4 w-4 text-gray-500" />
                        ))}
                    </span>
                  </th>
                  <th
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase cursor-pointer select-none hover:bg-gray-100"
                    onClick={() => handleTeamsSortClick("updated_at")}
                    aria-sort={
                      teamsSortColumn === "updated_at"
                        ? teamsSortDirection === "asc"
                          ? "ascending"
                          : "descending"
                        : "none"
                    }
                  >
                    <span className="inline-flex items-center gap-1">
                      Дата заявки
                      {teamsSortColumn === "updated_at" &&
                        (teamsSortDirection === "asc" ? (
                          <ChevronUpIcon className="h-4 w-4 text-gray-500" />
                        ) : (
                          <ChevronDownIcon className="h-4 w-4 text-gray-500" />
                        ))}
                    </span>
                  </th>
                  <th
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase cursor-pointer select-none hover:bg-gray-100"
                    onClick={() => handleTeamsSortClick("status")}
                    aria-sort={
                      teamsSortColumn === "status"
                        ? teamsSortDirection === "asc"
                          ? "ascending"
                          : "descending"
                        : "none"
                    }
                  >
                    <span className="inline-flex items-center gap-1">
                      Статус
                      {teamsSortColumn === "status" &&
                        (teamsSortDirection === "asc" ? (
                          <ChevronUpIcon className="h-4 w-4 text-gray-500" />
                        ) : (
                          <ChevronDownIcon className="h-4 w-4 text-gray-500" />
                        ))}
                    </span>
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Действие
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {sortedTeams.map((team, index) => (
                  <tr
                    key={team.team_id}
                    className={
                      team.is_confirmed
                        ? "bg-green-50 hover:bg-green-100/80"
                        : "bg-white hover:bg-gray-50"
                    }
                  >
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {index + 1}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {team.players.join(", ")}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900 whitespace-nowrap">
                      {getTeamTotalRating(team.players)}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600 whitespace-nowrap">
                      {formatDateTime(team.updated_at)}
                    </td>
                    <td className="px-6 py-4 text-sm whitespace-nowrap">
                      {team.is_confirmed ? (
                        <div className="flex flex-col">
                          <span className="inline-flex w-fit rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                            {isFinalRegistrationPage
                              ? "Явка подтверждена"
                              : "Подтверждена"}
                          </span>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-1">
                          <span className="inline-flex w-fit rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
                            {isFinalRegistrationPage
                              ? "Ожидает подтверждения явки"
                              : "Ожидает подтверждения"}
                          </span>
                          {!!team.has_pending_new_players && (
                            <span className="text-xs text-amber-900">
                              Есть игрок не из базы — сначала правка состава
                            </span>
                          )}
                          {(team.players_registered_in_other_teams?.length ??
                            0) > 0 && (
                            <span className="text-xs text-orange-800">
                              Участник уже в другой заявке:{" "}
                              {team.players_registered_in_other_teams!.join(
                                ", "
                              )}
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        {!team.is_confirmed && (
                          <button
                            type="button"
                            className="btn-primary py-1.5 px-3 text-xs"
                            disabled={
                              confirmRegistrationMutation.isLoading ||
                              !!team.has_pending_new_players
                            }
                            title={
                              team.has_pending_new_players
                                ? "Сначала добавьте игрока в базу и укажите его в составе"
                                : undefined
                            }
                            onClick={() => {
                              confirmRegistrationMutation.mutate(team.team_id);
                            }}
                          >
                            {confirmRegistrationMutation.isLoading
                              ? "Подтверждение…"
                              : isFinalRegistrationPage
                                ? "Подтвердить явку"
                                : "Подтвердить"}
                          </button>
                        )}
                        <button
                          type="button"
                          className="inline-flex items-center rounded-md border border-gray-300 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                          onClick={() => setTeamForEdit(team)}
                        >
                          <PencilSquareIcon className="mr-1 h-4 w-4" />
                          Изменить состав
                        </button>
                        <button
                          type="button"
                          className="inline-flex items-center rounded-md border border-red-300 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                          disabled={deleteRegistrationMutation.isLoading}
                          onClick={() => {
                            const confirmed = window.confirm(
                              "Удалить заявку этой команды на турнир?"
                            );
                            if (!confirmed) {
                              return;
                            }
                            deleteRegistrationMutation.mutate(team.team_id);
                          }}
                        >
                          <TrashIcon className="mr-1 h-4 w-4" />
                          {deleteRegistrationMutation.isLoading
                            ? "Удаление…"
                            : "Удалить заявку"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      )}
      {teamForEdit && (
        <EditRegisteredTeamModal
          tournamentId={tournamentId}
          tournament={tournament}
          team={teamForEdit}
          onClose={() => setTeamForEdit(null)}
        />
      )}
      {registerModalOpen && (
        <RegisterTeamModal
          tournamentId={tournamentId}
          tournament={tournament}
          context="admin"
          invalidateQueryKeys={[
            ["tournamentRegistration", tournamentId],
            ["tournamentFinalRegistration", tournamentId],
          ]}
          onClose={() => setRegisterModalOpen(false)}
        />
      )}

      <TournamentResultsUploadModal
        variant="complete-in-progress"
        open={resultsUploadModalOpen}
        onClose={() => setResultsUploadModalOpen(false)}
        tournament={
          data?.tournament
            ? {
                id: data.tournament.id,
                name: data.tournament.name,
                date: data.tournament.date,
                end_date: data.tournament.end_date,
                type: data.tournament.type,
                category: String(data.tournament.category),
              }
            : undefined
        }
        onAfterSuccess={() => {
          void queryClient.invalidateQueries([
            "tournamentFinalRegistration",
            tournamentId,
          ]);
          void queryClient.invalidateQueries("tournaments");
          navigate(`/admin/tournaments/${tournamentId}/finished`);
        }}
      />

      {startWizardOpen && (
        <TournamentStartWizardModal
          open={startWizardOpen}
          onClose={() => setStartWizardOpen(false)}
          tournamentId={tournamentId}
          tournament={tournament}
          teams={teams}
          confirmedTeamsCount={confirmedTeamsCount}
          onSuccess={() => {
            void queryClient.invalidateQueries([
              "tournamentRegistration",
              tournamentId,
            ]);
            void queryClient.invalidateQueries([
              "tournamentFinalRegistration",
              tournamentId,
            ]);
            void queryClient.invalidateQueries(["tournamentDraft", tournamentId]);
            void queryClient.invalidateQueries("tournaments");
            void queryClient.removeQueries([
              "tournamentInProgress",
              tournamentId,
            ]);
            void queryClient.removeQueries([
              "publicTournamentInProgress",
              tournamentId,
            ]);
            navigate(`/admin/tournaments/${tournamentId}/in-progress`);
          }}
        />
      )}
    </div>
  );
};

export default AdminTournamentRegistration;
