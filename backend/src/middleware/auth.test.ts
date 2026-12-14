import { Response } from "express";
import { TournamentModel } from "../models/TournamentModel";
import { UserRole } from "../types";
import { AuthRequest, requireTournamentOrganizerOrAdmin } from "./auth";

jest.mock("../models/TournamentModel", () => ({
  TournamentModel: { getTournamentById: jest.fn() },
}));

describe("requireTournamentOrganizerOrAdmin", () => {
  it.each([
    { role: UserRole.MANAGER, organizer: 7, allowed: true },
    { role: UserRole.MANAGER, organizer: 8, allowed: false },
    { role: UserRole.MANAGER, organizer: null, allowed: false },
    { role: UserRole.ADMIN, organizer: null, allowed: true },
  ])("$role, organizer=$organizer, allowed=$allowed", async ({ role, organizer, allowed }) => {
    (TournamentModel.getTournamentById as jest.Mock).mockResolvedValue({
      organizer_user_id: organizer,
    });
    const req = {
      params: { tournamentId: "12" },
      userId: 7,
      userRoles: [role],
    } as unknown as AuthRequest;
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const next = jest.fn();

    await requireTournamentOrganizerOrAdmin(req, res as unknown as Response, next);

    expect(next).toHaveBeenCalledTimes(allowed ? 1 : 0);
    if (!allowed) expect(res.status).toHaveBeenCalledWith(403);
  });
});
