import { expect, test } from "@playwright/test";
import sinon from "sinon";
import { pool } from "../../config/database";
import { TournamentRegistrationModel } from "../../models/TournamentRegistrationModel";
import { TournamentType } from "../../types";
import { TournamentController } from "../TournamentController";

test.afterEach(() => { sinon.restore(); });

for (const [type, names] of [
  [TournamentType.TET_A_TET_ANY, ["Новый игрок"]],
  [TournamentType.TEAM, ["Первый игрок", "Второй игрок"]],
] as const) {
  test(`сохраняет заявку ${type} целиком из новых игроков`, async () => {
    const slots = names.map(display_name => ({ kind: "new", display_name, gender: "male" } as const));
    const connection = {
      beginTransaction: sinon.stub(),
      query: sinon.stub().resolves([[{ got: 1 }]]),
      execute: sinon.stub().resolves([{ insertId: 17 }]),
      commit: sinon.stub(),
      rollback: sinon.stub(),
      release: sinon.stub(),
    };
    sinon.stub(pool, "getConnection").resolves(connection as unknown as Awaited<ReturnType<typeof pool.getConnection>>);
    sinon.stub(TournamentRegistrationModel, "isTeamRegistered").resolves(false);
    const save = sinon.stub(TournamentRegistrationModel, "addRegistration").resolves();

    await expect(TournamentController.registerTeamWithSlots(5, type, slots))
      .resolves.toEqual({ success: true, teamId: 17 });
    expect(connection.execute.callCount).toBe(1);
    expect(connection.execute.args).toContainEqual([expect.stringContaining("INSERT INTO teams")]);
    expect(save.args).toContainEqual([5, 17, connection, expect.objectContaining({ slots })]);
    expect(connection.commit.called).toBe(true);
  });
}
