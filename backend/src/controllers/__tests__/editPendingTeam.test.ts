import { expect, test } from "@playwright/test";
import sinon from "sinon";
import { Request, Response } from "express";
import { pool } from "../../config/database";
import { TeamModel } from "../../models/TeamModel";
import { TournamentModel } from "../../models/TournamentModel";
import { TournamentRegistrationModel } from "../../models/TournamentRegistrationModel";
import { TournamentStatus, TournamentType } from "../../types";
import { AdminController } from "../AdminController";

test.afterEach(() => { sinon.restore(); });

test("сохраняет данные нового игрока при добавлении участника TEAM", async () => {
  const pending = { kind: "new", display_name: "Анна", gender: "female", city: "Москва", license_number: "123" };
  const existing = { kind: "player", player_id: 1, display_name: "Иван" };
  const connection = {
    beginTransaction: sinon.stub(), commit: sinon.stub(), rollback: sinon.stub(), release: sinon.stub(),
    query: sinon.stub().resolves([[{ got: 1 }]]),
    execute: sinon.stub()
      .onFirstCall().resolves([[{ registration_roster_json: { version: 1, slots: [existing, pending] } }]])
      .onSecondCall().resolves([[{ id: 1, name: "Иван" }, { id: 2, name: "Ольга" }]]),
  };
  sinon.stub(pool, "getConnection").resolves(connection as unknown as Awaited<ReturnType<typeof pool.getConnection>>);
  sinon.stub(TournamentModel, "getTournamentById").resolves({
    status: TournamentStatus.REGISTRATION, type: TournamentType.TEAM,
  } as NonNullable<Awaited<ReturnType<typeof TournamentModel.getTournamentById>>>);
  sinon.stub(TeamModel, "createTeam").resolves(11);
  sinon.stub(TournamentRegistrationModel, "isTeamRegistered").resolves(false);
  const replace = sinon.stub(TournamentRegistrationModel, "replaceRegisteredTeam").resolves(true);
  const req = { params: { tournamentId: "3", teamId: "10" }, body: {
    player_ids: [1, 2], slot_player_ids: [1, null, 2],
  }} as unknown as Request;
  await AdminController.updateTournamentRegistrationTeam(req, { json: sinon.stub() } as unknown as Response);
  expect(replace.args).toContainEqual([3, 10, 11, connection, {
    version: 1, slots: [existing, pending, { kind: "player", player_id: 2, display_name: "Ольга" }],
  }]);
  expect(connection.commit.called).toBe(true);
});
