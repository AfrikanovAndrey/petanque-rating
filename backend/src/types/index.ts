export interface Player {
  id: number;
  name: string;
  license_number?: string | null;
  gender?: "male" | "female" | null;
  city?: string | null;
  created_at: Date;
  updated_at: Date;
}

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
  /** После «Начать турнир»: подтверждение явки до выбора формата */
  FINAL_REGISTRATION = "FINAL_REGISTRATION",
  IN_PROGRESS = "IN_PROGRESS",
}

export enum TournamentPlayFormat {
  GROUPS = "GROUPS",
  SWISS = "SWISS",
}

export enum TiebreakerCriterion {
  BUCHHOLZ = "BUCHHOLZ",
  /** @deprecated в БД — миграция на TOTAL_BUCHHOLZ; при чтении нормализуется в parseTiebreakerOrder */
  DOUBLE_BUCHHOLZ = "DOUBLE_BUCHHOLZ",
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

/** Сид команды в швейцарской системе */
export type SwissSeedEntry = {
  team_id: number;
  seed: number;
  rating: number;
  random_tie: number;
};

/** Снятие команды со швейцарки начиная с тура from_round */
export type SwissWithdrawal = {
  team_id: number;
  from_round: number;
};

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
  /** Сохранённые составы при старте (для AB → A/B и отображения) */
  pools?: Partial<
    Record<"AB" | "A" | "B" | "C" | "D", Array<{
      team_id: number;
      group_number: number;
      place: number;
      wins: number;
      point_diff: number;
      points_for: number;
    }>>
  >;
};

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

export interface Tournament {
  id: number;
  name: string;
  type: TournamentType;
  category: string;
  date: string;
  end_date?: string | null;
  region_id?: number | null;
  venue?: string | null;
  organizer_organization?: string | null;
  /** Если задана — рейтинг команд считается на эту дату, а не на сегодня */
  rating_fixed_date?: string | Date | null;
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
  /** Сиды швейцарки после старта проведения */
  swiss_seed?: SwissSeedEntry[] | null;
  /** Снятия со швейцарки: не участвуют в паринге с from_round */
  swiss_withdrawals?: SwissWithdrawal[] | null;
  group_draw?: TournamentGroupDrawGroup[] | null;
  /** Конфиг финальных кубков (после старта финала) */
  cup_stage_config?: CupStageConfig | null;
  /** Признание президиумом / админом: только тогда результаты входят в публичный рейтинг */
  results_validated_at?: Date | string | null;
  /** Пользователь, создавший турнир (организатор) */
  organizer_user_id?: number | null;
  /** Краткое представление организатора (из JOIN) */
  organizer?: {
    id: number;
    name: string;
    username: string;
  } | null;
  created_at: Date;
  updated_at: Date;
  /** См. TournamentModel.getAllTournaments: DRAFT / ANNOUNCEMENT / REGISTRATION/FINAL_REGISTRATION/IN_PROGRESS — подтверждённые заявки, иначе результаты */
  teams_count?: number;
  /** Неподтверждённые заявки на регистрацию (getAllTournaments) */
  pending_registration_teams_count?: number;
}

export interface TournamentResult {
  id: number;
  tournament_id: number;
  team_id: number;
  cup_position: CupPosition | null;
  cup?: "A" | "B" | "C" | null;
  qualifying_wins?: number; // Количество побед команды в квалификационной части
  wins?: number; // Общее количество побед (qualifying_wins + бонусы за кубки)
  loses?: number; // Общее количество поражений
  created_at: Date;
  updated_at: Date;
  tournament?: Tournament;
  team?: TeamDB;
  // Дополнительные поля, добавляемые при JOIN запросах
  team_name?: string;
  tournament_name?: string;
  tournament_category: TournamentCategory;
  tournament_date?: string;
  team_players?: string; // Строка с именами игроков через запятую
}

// Таблица для рейтинговых очков игроков за турниры
// Простая структура: id | tournament_id | player_id | points
export interface PlayerTournamentPoints {
  id: number;
  tournament_id: number;
  player_id: number;
  points: number;
  created_at: Date;
  updated_at: Date;
  // Дополнительные поля для JOIN запросов
  player_name?: string;
  tournament_name?: string;
  tournament_date?: string;
}

export interface RatingSetting {
  id: number;
  setting_name: string;
  year: number;
  setting_value: string;
  description?: string;
  created_at: Date;
  updated_at: Date;
}

export enum UserRole {
  ADMIN = "ADMIN",
  MANAGER = "MANAGER",
  /** Управление лицензиями и пользователями (без турниров и игроков рейтинга) */
  LICENSE_MANAGER = "LICENSE_MANAGER",
  /** Признание результатов турниров для рейтинга */
  PRESIDIUM_MEMBER = "PRESIDIUM_MEMBER",
  /** Владелец клуба: свой клуб + раздел игроков (без удаления) */
  CLUB_OWNER = "CLUB_OWNER",
}

export interface Club {
  id: number;
  name: string;
  logo_path: string | null;
  created_at: Date | string;
  updated_at: Date | string;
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
  joined_at: string;
  /** Когда запись о членстве создана в системе */
  created_at: Date | string;
}

export interface ClubMemberInput {
  player_id: number;
  /** Дата вступления в клуб (YYYY-MM-DD); только ADMIN */
  joined_at?: string;
}

export interface ClubWithDetails extends Club {
  owners: ClubOwnerSummary[];
  members: ClubMemberSummary[];
  logo_url?: string | null;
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

export interface User {
  id: number;
  name: string;
  username: string;
  password_hash: string;
  role: UserRole;
  roles?: UserRole[];
  created_at: Date;
  updated_at: Date;
}

// Для обратной совместимости
export interface Admin {
  id: number;
  username: string;
  password_hash: string;
  created_at: Date;
  updated_at: Date;
}

export interface PlayerRating {
  player_id: number | null; // Может быть null для лицензированных игроков без записи в players
  player_name: string;
  gender?: "male" | "female" | null;
  total_points: number;
  best_results: TournamentResultWithTournament[];
  all_results: TournamentResultWithTournament[];
  licensed_name?: string; // Полное имя из лицензионной базы
}

export interface TournamentResultWithTournament
  extends Omit<TournamentResult, "cup_position"> {
  tournament_name: string;
  tournament_date: string;
  tournament_type: TournamentType; // Тип турнира
  is_counted: boolean; // Входит ли результат в топ-8 лучших
  team_players: string; // Строка с именами игроков команды через запятую
  points: number; // Очки за этот результат (добавлено для совместимости с рейтингом)
  cup_position: string; // Причина получения очков (может быть из разных источников)
}

export interface RatingTableRow {
  rank: number;
  player_id: number | null; // Может быть null для лицензированных игроков без записи в players
  player_name: string;
  total_points: number;
}

export interface TournamentUploadData {
  tournament_name: string;
  tournament_date: string;
  tournament_type: TournamentType; // тип турнира
  total_teams?: number; // общее количество команд для расчета очков кубка
  tournament_category?: "1" | "2" | "3" | "4"; // категория турнира (1 — РФП, 2 — региональный, 3 — без рейтинга, 4 — чемпионат)
  results: Array<{
    player_name: string;
    cup_position: string;
    cup?: Cup | null;
  }>;
}

export interface AuthRequest {
  username: string;
  password: string;
}

export interface AuthResponse {
  success: boolean;
  token?: string;
  message?: string;
  user?: {
    id: number;
    name: string;
    username: string;
    role: UserRole;
    roles?: UserRole[];
  };
}

export interface CreateUserRequest {
  name: string;
  username: string;
  password: string;
  role?: UserRole;
  roles?: UserRole[];
}

export interface UpdateUserRequest {
  name?: string;
  username?: string;
  password?: string;
  role?: UserRole;
  roles?: UserRole[];
}

export type TournamentCategory = "FEDERAL" | "REGIONAL" | "NO_RATING" | "CHAMPIONSHIP";

export enum TournamentCategoryEnum {
  FEDERAL = 1,
  REGIONAL = 2,
  NO_RATING = 3,
  CHAMPIONSHIP = 4,
}

export enum CupPosition {
  WINNER = "1",
  RUNNER_UP = "2",
  THIRD_PLACE = "3",
  ROUND_OF_4 = "1/2",
  ROUND_OF_8 = "1/4",
  ROUND_OF_16 = "1/8",
}

export interface Team {
  number: number;
  players: string[];
}

export interface PlayersTeam {
  teamId: number;
  players: number[];
}

export type Cup = "A" | "B" | "C" | "D";

export interface CupTeamResult {
  team: string;
  cup: Cup;
  cup_position: CupPosition;
}

export interface LicensedPlayer {
  id: number;
  player_id: number;
  license_date: Date;
  year: number;
  created_at: Date;
  updated_at: Date;
}

export interface LicensedPlayerUploadData {
  license_number: string;
  player_name: string; // Имя игрока, будет создан/найден в таблице players
  full_name?: string; // Полное имя для совместимости
  city: string;
  license_date: string;
  year: number;
}

// Типы для команд в БД
export interface TeamDB {
  id: number;
  created_at: Date;
  updated_at: Date;
}

export interface TeamMember {
  id: number;
  team_id: number;
  player_id: number;
  sort_order: number;
  created_at: Date;
  updated_at: Date;
}

export interface TeamWithMembers extends TeamDB {
  // Получение всех участников команды как массив ID игроков
  getPlayerIds(): number[];
  // Получение всех участников команды с именами
  getPlayersWithNames(): Promise<
    Array<{
      player_id: number;
      player_name: string;
      sort_order: number;
    }>
  >;
}

export interface TeamRating {
  team_id: number;
  team_name: string;
  players: string[];
  total_points: number;
  best_results: TournamentResultWithTournament[];
  all_results: TournamentResultWithTournament[];
}

export interface TournamentTeamUploadData {
  tournament_name: string;
  tournament_date: string;
  tournament_type: TournamentType; // тип турнира
  total_teams?: number;
  tournament_category?: "1" | "2" | "3" | "4";
  results: Array<{
    team_name: string;
    team_players: string[]; // массив имен игроков в команде (1-4)
    cup_position: string;
    cup?: "A" | "B" | null;
  }>;
}

// Типы для стадий турнира
export type StageWithCells = {
  cells: string[];
  position: CupPosition;
};

export type TeamResults = {
  cup?: Cup;
  cupPosition?: CupPosition;
  qualifyingWins: number;
  wins: number;
  loses: number;
  points?: number;
};
