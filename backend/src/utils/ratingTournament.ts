import { TournamentType } from "../types";

// В рейтинговых запросах таблица tournaments имеет псевдоним t.
export const ratingTournamentCondition = `t.type <> '${TournamentType.TEAM}'`;
