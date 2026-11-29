import { z } from "zod";
import { requiredString } from "../../utils/zodHelpers";

export const signupSchema = z.object({
  name: requiredString("Name"),
  email: z
    .string({ error: (i) => (i.input === undefined ? "Email is required" : "Email must be a string") })
    .trim()
    .toLowerCase()
    .max(255, "Email must be at most 255 characters")
    .pipe(z.email("Invalid email address")),
  password: z
    .string({ error: (i) => (i.input === undefined ? "Password is required" : "Password must be a string") })
    .min(6, "Password must be at least 6 characters")
    .max(72, "Password must be at most 72 characters"),
  role: z
    .enum(["attendee", "organizer"], { error: "Role must be either 'attendee' or 'organizer'" })
    .optional(),
});

export const loginSchema = z.object({
  email: z
    .string({ error: (i) => (i.input === undefined ? "Email is required" : "Email must be a string") })
    .trim()
    .toLowerCase()
    .min(1, "Email is required"),
  password: z
    .string({ error: (i) => (i.input === undefined ? "Password is required" : "Password must be a string") })
    .min(1, "Password is required"),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
