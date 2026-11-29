import bcrypt from "bcrypt";
import jwt, { type SignOptions } from "jsonwebtoken";
import { pool } from "../../config/db";
import { env } from "../../config/env";
import { AppError } from "../../utils/AppError";
import { authRepository, type PublicUser } from "./auth.repository";
import type { LoginInput, SignupInput } from "./auth.schema";

const SALT_ROUNDS = 10; // spec: between 8 and 12
// Used to keep response time similar when the email does not exist.
const DUMMY_HASH = bcrypt.hashSync("eventhive-dummy-password", SALT_ROUNDS);

export const authService = {
  async signup(input: SignupInput): Promise<PublicUser> {
    const existing = await authRepository.findByEmail(pool, input.email);
    if (existing) throw AppError.conflict("Email already registered");

    const hashed = await bcrypt.hash(input.password, SALT_ROUNDS);
    return authRepository.create(pool, {
      name: input.name,
      email: input.email,
      password: hashed,
      role: input.role ?? "attendee",
    });
  },

  async login(input: LoginInput) {
    const user = await authRepository.findByEmail(pool, input.email);
    const passwordOk = await bcrypt.compare(input.password, user?.password ?? DUMMY_HASH);

    if (!user || !passwordOk) throw AppError.unauthorized("Invalid email or password");

    const token = jwt.sign({ id: user.id, role: user.role }, env.JWT_SECRET, {
      algorithm: "HS256",
      expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
    });

    return {
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    };
  },
};
