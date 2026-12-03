import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { cookies } from "next/headers";

export type TeamRole = "owner" | "admin" | "staff";

export interface StoredTeamMember {
  id: string;
  name: string;
  email: string;
  role: "admin" | "staff";
  passwordHash: string;
  salt: string;
  createdAt: string;
}

export interface SafeTeamMember {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
  createdAt: string;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
}

export const SESSION_COOKIE_NAME = "km_control_session";

const TEAM_FILE_PATH = path.join(process.cwd(), "config", "team.json");

function getSessionSecret(): string {
  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 16) return fromEnv;
  // Deterministic fallback for local dev only — always set SESSION_SECRET in production
  return "km-topup-local-dev-session-secret-change-in-production";
}

export function getOwnerCredentials(): {
  email: string;
  password: string;
  isDefaultDev: boolean;
} | null {
  const envEmail = process.env.ADMIN_EMAIL?.trim();
  const envPassword = process.env.ADMIN_PASSWORD;
  if (envEmail && envPassword) {
    return { email: envEmail, password: envPassword, isDefaultDev: false };
  }
  if (process.env.NODE_ENV !== "production") {
    return {
      email: "admin@kmtopupnepal.com",
      password: "kmadmin123",
      isDefaultDev: true,
    };
  }
  return null;
}

export function hashPassword(password: string, existingSalt?: string): {
  hash: string;
  salt: string;
} {
  const salt = existingSalt || crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return { hash: derived, salt };
}

export function verifyPassword(
  password: string,
  expectedHash: string,
  salt: string
): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function readTeamMembers(): Promise<StoredTeamMember[]> {
  try {
    const raw = await fs.readFile(TEAM_FILE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as StoredTeamMember[];
    }
    return [];
  } catch {
    return [];
  }
}

export async function writeTeamMembersLocal(
  members: StoredTeamMember[]
): Promise<boolean> {
  try {
    await fs.mkdir(path.dirname(TEAM_FILE_PATH), { recursive: true });
    await fs.writeFile(
      TEAM_FILE_PATH,
      `${JSON.stringify(members, null, 2)}\n`,
      "utf8"
    );
    return true;
  } catch {
    // Serverless read-only filesystems (e.g. Vercel) persist via GitHub CMS commit instead
    return false;
  }
}

export async function listSafeTeamMembers(): Promise<SafeTeamMember[]> {
  const owner = getOwnerCredentials();
  const stored = await readTeamMembers();
  const list: SafeTeamMember[] = [];

  if (owner) {
    list.push({
      id: "owner-env",
      name: "Store Owner",
      email: owner.email,
      role: "owner",
      createdAt: "Environment variable",
    });
  }

  for (const m of stored) {
    list.push({
      id: m.id,
      name: m.name,
      email: m.email,
      role: m.role,
      createdAt: m.createdAt,
    });
  }

  return list;
}

export async function authenticateUser(
  emailInput: string,
  passwordInput: string
): Promise<SessionUser | null> {
  const email = emailInput.trim().toLowerCase();
  if (!email || !passwordInput) return null;

  const owner = getOwnerCredentials();
  if (
    owner &&
    owner.email.toLowerCase() === email &&
    passwordInput === owner.password
  ) {
    return {
      id: "owner-env",
      name: "Store Owner",
      email: owner.email,
      role: "owner",
    };
  }

  const members = await readTeamMembers();
  const match = members.find((m) => m.email.toLowerCase() === email);
  if (!match) return null;

  if (!verifyPassword(passwordInput, match.passwordHash, match.salt)) {
    return null;
  }

  return {
    id: match.id,
    name: match.name,
    email: match.email,
    role: match.role,
  };
}

export function createSessionToken(user: SessionUser): string {
  const payload = {
    ...user,
    iat: Date.now(),
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionUser | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;

  const expected = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");

  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionUser & { iat?: number };
    if (!parsed.id || !parsed.email || !parsed.role) return null;
    return {
      id: parsed.id,
      name: parsed.name,
      email: parsed.email,
      role: parsed.role,
    };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}
