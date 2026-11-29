import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import { parseId } from "../../utils/parseId";
import { sendSuccess } from "../../utils/response";
import { parseWith } from "../../utils/validation";
import { searchQuerySchema, updateEventSchema, type CreateEventInput } from "./event.schema";
import { eventService } from "./event.service";

const currentUser = (req: Request) => {
  if (!req.user) throw AppError.unauthorized("Authentication required");
  return req.user;
};

export const eventController = {
  async create(req: Request, res: Response): Promise<void> {
    const event = await eventService.create(currentUser(req), req.body as CreateEventInput);
    sendSuccess(res, 201, "Event created successfully", event);
  },

  async list(req: Request, res: Response): Promise<void> {
    const { search } = parseWith(searchQuerySchema, req.query);
    const events = await eventService.list(search);
    sendSuccess(res, 200, "Events retrieved successfully", events);
  },

  async getById(req: Request, res: Response): Promise<void> {
    const event = await eventService.getById(parseId(req.params.id));
    sendSuccess(res, 200, "Event retrieved successfully", event);
  },

  async update(req: Request, res: Response): Promise<void> {
    const id = parseId(req.params.id);
    const user = currentUser(req);
    // Resource existence (404) and ownership (403) are checked before body validation (400).
    await eventService.assertOwner(id, user);
    const input = parseWith(updateEventSchema, req.body);
    const event = await eventService.update(id, user, input);
    sendSuccess(res, 200, "Event updated successfully", event);
  },

  async remove(req: Request, res: Response): Promise<void> {
    await eventService.remove(parseId(req.params.id), currentUser(req));
    sendSuccess(res, 200, "Event deleted successfully", null);
  },
};
