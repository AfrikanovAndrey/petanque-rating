import { expect, test } from "@playwright/test";
import sinon from "sinon";
import { Response } from "express";
import { TournamentModel } from "../models/TournamentModel";
import { UserRole } from "../types";
import { AuthRequest, requireTournamentOrganizerOrAdmin } from "./auth";

test.afterEach(() => { sinon.restore(); });

test.describe("requireTournamentOrganizerOrAdmin", () => {
  for (const { role, organizer, allowed } of [
    { role: UserRole.MANAGER, organizer: 7, allowed: true },
    { role: UserRole.MANAGER, organizer: 8, allowed: false },
    { role: UserRole.MANAGER, organizer: null, allowed: false },
    { role: UserRole.ADMIN, organizer: null, allowed: true },
  ]) {
    test(`${role}, organizer=${organizer}, allowed=${allowed}`, async () => {
      sinon.stub(TournamentModel, "getTournamentById").resolves({
        organizer_user_id: organizer,
      } as NonNullable<Awaited<ReturnType<typeof TournamentModel.getTournamentById>>>);
      const req = {
        params: { tournamentId: "12" },
        userId: 7,
        userRoles: [role],
      } as unknown as AuthRequest;
      const res = { status: sinon.stub().returnsThis(), json: sinon.stub() };
      const next = sinon.stub();

      await requireTournamentOrganizerOrAdmin(req, res as unknown as Response, next);

      expect(next.callCount).toBe(allowed ? 1 : 0);
      if (!allowed) expect(res.status.args).toContainEqual([403]);
    });
  }
});
