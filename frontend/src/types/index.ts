// API Response типы
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  total?: number; // Для пагинации
}

// Игрок
export interface Player {
  id: number;
  name: string;
  license_number?: string | null;
  gender: string;
  city?: string | null;
  created_at: string;
  updated_at: string;
}

// Тип турнира
export enum TournamentType {
  TRIPLETTE = "TRIPLETTE",
  DOUBLETTE_MALE = "DOUBLETTE_MALE",
  DOUBLETTE_FEMALE = "DOUBLETTE_FEMALE",
  DOUBLETTE_MIXT = "DOUBLETTE_MIXT",
  DOUBLETTE_ANY = "DOUBLETTE_ANY",
  TET_A_TET_MALE = "TET_A_TET_MALE",
  TET_A_TET_FEMALE = "TET_A_TET_FEMALE",
  TET_A_TET_ANY = "TET_A_TET_ANY",
  TEAM = "TEAM",
}

export enum TournamentStatus {
  DRAFT = "DRAFT",
  ANNOUNCEMENT = "ANNOUNCEMENT",
  FINISHED = "FINISHED",
  REGISTRATION = "REGISTRATION",
  /** После старта турнира: подтверждение явки до выбора формата */
  FINAL_REGISTRATION = "FINAL_REGISTRATION",
  IN_PROGRESS = "IN_PROGRESS",
}

export enum TournamentPlayFormat {
  GROUPS = "GROUPS",
  SWISS = "SWISS",
}

export enum TiebreakerCriterion {
  BUCHHOLZ = "BUCHHOLZ",
  TOTAL_BUCHHOLZ = "TOTAL_BUCHHOLZ",
  AVERAGED_BUCHHOLZ_1 = "AVERAGED_BUCHHOLZ_1",
  AVERAGED_BUCHHOLZ_2 = "AVERAGED_BUCHHOLZ_2",
  TRUNCATED_BUCHHOLZ_1 = "TRUNCATED_BUCHHOLZ_1",
  TRUNCATED_BUCHHOLZ_2 = "TRUNCATED_BUCHHOLZ_2",
  BERGER = "BERGER",
  PROGRESS = "PROGRESS",
  POINT_DIFF = "POINT_DIFF",
}

export interface TournamentGroupDrawGroup {
  group_number: number;
  team_ids: number[];
}

export type CupThirdPlaceByCup = Partial<
  Record<"A" | "B" | "C" | "D", boolean>
>;

export type CupStageConfig = {
  a: number;
  b: number;
  c: number;
  d: number;
  ab_playoff: boolean;
  /**
   * Матч за 3-е место.
   * - boolean (legacy): одно значение для всех кубков;
   * - объект: по кубкам; A в UI не спрашиваем и всегда true.
   */
  third_place?: boolean | CupThirdPlaceByCup;
};

export type CupBracketCode = "AB" | "A" | "B" | "C" | "D";

export interface TournamentCupMatchView {
  id: number;
  round_number: number;
  match_index: number;
  team_a_id: number | null;
  team_b_id: number | null;
  team_a_players: string[];
  team_b_players: string[];
  score_a: number | null;
  score_b: number | null;
  court: number | null;
  is_third_place: boolean;
}

export interface TournamentCupStageView {
  cup: CupBracketCode;
  matches: TournamentCupMatchView[];
}

export type PublicTournamentListItem = Pick<
  Tournament,
  | "id"
  | "name"
  | "type"
  | "category"
  | "date"
  | "end_date"
  | "region_id"
  | "venue"
  | "organizer_organization"
  | "status"
>;

// Турнир
export interface Tournament {
  id: number;
  name: string;
  type: TournamentType;
  category: TournamentCategory;
  date: string;
  end_date?: string | null;
  region_id?: number | null;
  venue?: string | null;
  organizer_organization?: string | null;
  /** Если задана — рейтинг команд считается на эту дату, а не на сегодня */
  rating_fixed_date?: string | null;
  manual: boolean; // true - при обработке результатов турнира с листа "Ручной ввод"
  /** true — ведение в системе; false — итоги загружаются из файла */
  conducted_online?: boolean;
  status: TournamentStatus;
  regulations?: string | null;
  play_format?: TournamentPlayFormat | null;
  group_size?: number | null;
  /** Трёхтуровая французская система в группах из 4 */
  french_system?: boolean;
  swiss_rounds?: number | null;
  tiebreaker_order?: TiebreakerCriterion[] | null;
  group_draw?: TournamentGroupDrawGroup[] | null;
  cup_stage_config?: CupStageConfig | null;
  /** Признание президиумом: учёт результатов в рейтинге */
  results_validated_at?: string | null;
  /** Пользователь, создавший турнир (организатор) */
  organizer_user_id?: number | null;
  /** Краткое представление организатора */
  organizer?: {
    id: number;
    name: string;
    username: string;
  } | null;
  created_at: string;
  updated_at: string;
  /** Для FINISHED — команды с результатами; для DRAFT / ANNOUNCEMENT / REGISTRATION / FINAL_REGISTRATION / IN_PROGRESS — только подтверждённые заявки */
  teams_count?: number;
  /** Неподтверждённые заявки (список турниров в админке) */
  pending_registration_teams_count?: number;
}

/** Слот состава в заявке (ответ API регистрации). */
export type RegistrationRosterSlotDto =
  | { kind: "player"; player_id: number; name: string }
  | {
      kind: "new";
      display_name: string;
      gender?: "male" | "female";
      license_number?: string;
      city?: string;
    }
  | { kind: "empty" };

/** Тело POST заявки: слоты в порядке формы (пустой — только триплет). */
export type RegisterTournamentSlotPayload =
  | { kind: "player"; player_id: number }
  | {
      kind: "new";
      display_name: string;
      gender: "male" | "female";
      license_number?: string;
      city?: string;
    }
  | { kind: "empty" };

/** Команда, записанная на турнир (фаза регистрации) */
export interface TournamentRegisteredTeam {
  team_id: number;
  updated_at: string;
  player_ids: number[];
  players: string[];
  is_confirmed: boolean;
  /** Слоты состава; при отсутствии в ответе API считать устаревшим форматом. */
  roster_slots?: RegistrationRosterSlotDto[];
  has_pending_new_players?: boolean;
  /** Игроки из базы, уже записанные в другой заявке на этот турнир */
  players_registered_in_other_teams?: string[];
}

export interface TournamentRegistrationPageData {
  tournament: Tournament;
  teams: TournamentRegisteredTeam[];
  /** Групповой этап (только IN_PROGRESS + GROUPS) */
  groups?: TournamentGroupStageView[];
  /** Швейцарская система (только IN_PROGRESS + SWISS) */
  swiss?: TournamentSwissStageView | null;
  /** Финальные кубки / стык AB */
  cups?: TournamentCupStageView[];
}

/** Страница завершённого турнира: сведения, заявки, итоги кубков */
export interface TournamentFinishedPageData {
  tournament: Tournament;
  teams: TournamentRegisteredTeam[];
  results: TournamentResult[];
  /** Есть только если турнир проводился в системе (не ручная загрузка файла) */
  groups?: TournamentGroupStageView[];
  swiss?: TournamentSwissStageView | null;
  cups?: TournamentCupStageView[];
}

export interface TournamentGroupMatchView {
  id: number;
  round_number: number;
  match_index?: number;
  team_a_id: number | null;
  team_b_id: number | null;
  score_a: number | null;
  score_b: number | null;
  court: number | null;
  is_third_place?: boolean;
  next_match_round?: number | null;
  next_match_index?: number | null;
  next_slot?: "a" | "b" | null;
  loser_next_match_round?: number | null;
  loser_next_match_index?: number | null;
  loser_next_slot?: "a" | "b" | null;
}

export interface TournamentGroupTeamStanding {
  team_id: number;
  players: string[];
  wins: number;
  point_diff: number;
  points_for?: number;
  place: number;
  played: number;
}

export interface TournamentGroupStageView {
  group_number: number;
  format?: "ROUND_ROBIN" | "FRENCH";
  teams: TournamentGroupTeamStanding[];
  matches: TournamentGroupMatchView[];
}

export interface TournamentSwissMatchView {
  id: number;
  round_number: number;
  team_a_id: number;
  team_b_id: number | null;
  score_a: number | null;
  score_b: number | null;
  is_bye: boolean;
  court: number | null;
}

export interface TournamentSwissStanding {
  team_id: number;
  players: string[];
  seed: number;
  rating: number;
  random_tie: number;
  wins: number;
  point_diff: number;
  points_for: number;
  played: number;
  place: number;
  tiebreakers: Partial<Record<TiebreakerCriterion, number>>;
  /** Снята начиная с этого тура; null/undefined — играет */
  withdrawn_from_round?: number | null;
}

export interface TournamentSwissWithdrawal {
  team_id: number;
  from_round: number;
}

export interface TournamentSwissStageView {
  swiss_rounds: number;
  completed_rounds: number;
  tiebreaker_order: TiebreakerCriterion[];
  standings: TournamentSwissStanding[];
  matches: TournamentSwissMatchView[];
  withdrawals?: TournamentSwissWithdrawal[];
}

/** Ответ GET /rating/players/search (автодополнение) */
export interface PlayerSearchResult {
  id: number;
  name: string;
  gender: "male" | "female" | null;
}

export type TournamentCategory = "FEDERAL" | "REGIONAL" | "NO_RATING" | "CHAMPIONSHIP";

// Enum для причин получения очков
export enum CupPosition {
  // Кубки
  WINNER = "1",
  RUNNER_UP = "2",
  THIRD_PLACE = "3",
  ROUND_OF_4 = "1/2",
  ROUND_OF_8 = "1/4",
  ROUND_OF_16 = "1/8",

  // Квалификация (швейцарка)
  QUALIFYING_HIGH = "QUALIFYING_HIGH", // >=3 побед
  QUALIFYING_LOW = "QUALIFYING_LOW", // 1-2 побед
}

export function getCupPositionText(
  cupPosition: CupPosition | string,
  cup?: "A" | "B" | "C" | "D" | null
) {
  // Для обратной совместимости со старыми данными
  if (typeof cupPosition === "string") {
    // Проверяем, является ли строка валидным значением PointsReason
    if (Object.values(CupPosition).includes(cupPosition as CupPosition)) {
      // Преобразуем строку в соответствующий enum
      cupPosition = cupPosition as CupPosition;
    } else {
      return cupPosition; // Возвращаем как есть, если не нашли соответствие
    }
  }

  if (cup) {
    switch (cupPosition) {
      case CupPosition.WINNER:
        return `1 ${cup}`;

      case CupPosition.RUNNER_UP:
        return `2 ${cup}`;

      case CupPosition.THIRD_PLACE:
        return `3 ${cup}`;

      case CupPosition.ROUND_OF_4:
        return `1/2 ${cup}`;

      case CupPosition.ROUND_OF_8:
        return `1/4 ${cup}`;

      case CupPosition.ROUND_OF_16:
        return `1/8 ${cup}`;
    }
  }

  // TODO: доделать очки за победы в квалификационном этапе
  // switch (cupPosition) {
  //   case CupPosition.QUALIFYING_HIGH:
  //     if (qualifyingWins !== undefined && qualifyingWins >= 3) {
  //       return `Победы в квалификационном этапе: >= 3`;
  //     }
  //     return "Квалификация >=3 побед";

  //   case CupPosition.QUALIFYING_LOW:
  //     if (
  //       qualifyingWins !== undefined &&
  //       qualifyingWins > 0 &&
  //       qualifyingWins <= 2
  //     ) {
  //       return `Победы в квалификационном этапе: 1-2`;
  //     }
  //     return "Квалификация 1-2 победы";

  //   default:
  //     throw new Error(`Неизвестное значение PointsReason: ${cupPosition}`);
  // }
}

// Результат турнира
export interface TournamentResult {
  id: number;
  tournament_id: number;
  team_id: number;
  cup_position: CupPosition;
  points: number;
  cup?: "A" | "B" | "C" | "D" | null; // Кубок, null если не попал в кубки
  qualifying_wins?: number; // Количество побед команды в квалификационной части
  wins?: number; // Общее количество побед (qualifying_wins + бонусы за кубки)
  loses?: number; // Общее количество поражений
  created_at: string;
  updated_at: string;
  tournament_name?: string;
  tournament_date?: string;
  tournament_type?: TournamentType; // Тип турнира
  tournament_manual?: boolean; // true - при обработке результатов турнира с листа "Ручной ввод"
  team_name?: string;
  team_players?: string; // Строка с именами игроков через запятую
  is_counted?: boolean; // Входит ли в топ-N лучших результатов
}

// Рейтинг игрока
export interface PlayerRating {
  player_id: number | null; // Может быть null для лицензированных игроков без записи в players
  player_name: string;
  gender?: "male" | "female" | null;
  total_points: number;
  rank?: number;
  best_results: TournamentResult[];
  all_results: TournamentResult[];
  licensed_name?: string; // Полное имя из лицензионной базы
}

// Рейтинг команды
export interface TeamRating {
  team_id: number;
  team_name: string;
  players: string[]; // Массив имен игроков
  total_points: number;
  rank?: number;
  best_results: TournamentResult[];
  all_results: TournamentResult[];
}

// Строка таблицы рейтинга
export interface RatingTableRow {
  rank: number;
  player_id: number | null;
  player_name: string;
  gender?: "male" | "female" | null;
  total_points: number;
}

// Настройка рейтинга
export interface RatingSetting {
  id: number;
  setting_name: string;
  setting_value: string;
  description?: string;
  created_at: string;
  updated_at: string;
}

// Роли пользователей
export enum UserRole {
  ADMIN = "ADMIN",
  MANAGER = "MANAGER",
  LICENSE_MANAGER = "LICENSE_MANAGER",
  PRESIDIUM_MEMBER = "PRESIDIUM_MEMBER",
  CLUB_OWNER = "CLUB_OWNER",
}

export interface ClubOwnerSummary {
  user_id: number;
  name: string;
  username: string;
}

export interface ClubMemberSummary {
  player_id: number;
  player_name: string;
  city?: string | null;
  license_number?: string | null;
  /** Дата вступления в клуб (YYYY-MM-DD) */
  joined_at?: string;
  /** Когда запись о членстве создана в системе */
  created_at?: string;
}

export interface ClubMemberInput {
  player_id: number;
  joined_at?: string;
}

export interface Club {
  id: number;
  name: string;
  logo_path?: string | null;
  logo_url?: string | null;
  created_at?: string;
  updated_at?: string;
  owners?: ClubOwnerSummary[];
  members?: ClubMemberSummary[];
  members_count?: number;
}

export interface CreateClubRequest {
  name: string;
  owner_user_ids?: number[];
  member_player_ids?: number[];
  members?: ClubMemberInput[];
}

export interface UpdateClubRequest {
  name?: string;
  owner_user_ids?: number[];
  member_player_ids?: number[];
  members?: ClubMemberInput[];
}

// Пользователь
export interface User {
  id: number;
  name: string;
  username: string;
  role: UserRole;
  roles?: UserRole[];
  created_at: string;
  updated_at: string;
}

// Авторизация
export interface LoginCredentials {
  username: string;
  password: string;
}

export interface AuthResponse {
  success: boolean;
  token?: string;
  message?: string;
  user?: User;
}

// Создание пользователя
export interface CreateUserRequest {
  name: string;
  username: string;
  password: string;
  role?: UserRole;
  roles?: UserRole[];
}

// Обновление пользователя
export interface UpdateUserRequest {
  name?: string;
  username?: string;
  password?: string;
  role?: UserRole;
  roles?: UserRole[];
}

// Турнир с результатами
export interface TournamentWithResults {
  tournament: Tournament;
  results: TournamentResult[];
}
