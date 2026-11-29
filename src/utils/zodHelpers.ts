import { z } from "zod";

const typeMessage = (label: string, expected: string) => (issue: { input?: unknown }) =>
  issue.input === undefined ? `${label} is required` : `${label} must be ${expected}`;

export const requiredString = (label: string, max = 255) =>
  z
    .string({ error: typeMessage(label, "a string") })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be at most ${max} characters`);

export const positiveInt = (label: string, max = 2_147_483_647) =>
  z
    .number({ error: typeMessage(label, "a number") })
    .int(`${label} must be an integer`)
    .min(1, "Must be at least 1")
    .max(max, `${label} is too large`);
