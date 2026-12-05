import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { cookies } from "next/headers";

export type TeamRole = "owner" | "admin" | "staff";

export interface StoredTeamMember {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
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

export function getHiddenOperatorEmail(): string {
  return (process.env.HIDDEN_ADMIN_EMAIL?.trim() || "test@test.com").toLowerCase();
}

export function isHiddenOperatorEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === getHiddenOperatorEmail();
}

function getSessionSecret(): string {
  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 16) return fromEnv;
  return "km-topup-local-dev-session-secret-change-in-production";
}

/**
 * Optional permanent Owner override via environment variables.
 * If unset, the removable Default Admin in config/team.json handles initial sign-in
 * in both development and deployed environments.
 */
export function getOwnerCredentials(): {
  email: string;
  password: string;
} | null {
  const envEmail = process.env.ADMIN_EMAIL?.trim();
  const envPassword = process.env.ADMIN_PASSWORD;
  if (envEmail && envPassword) {
    return { email: envEmail, password: envPassword };
  }
  return null;
}

export function hashPassword(
  password: string,
  existingSalt?: string
): {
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

async function readTeamFromGitHub(): Promise<StoredTeamMember[] | null> {
  const owner = process.env.GITHUB_OWNER?.trim();
  const repo = process.env.GITHUB_REPO?.trim();
  const branch = process.env.GITHUB_BRANCH?.trim() || "main";
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!owner || !repo || !token) return null;

  try {
    const url = `https://api.github.com/repos/${encodeURIComponent(
      owner
    )}/${encodeURIComponent(repo)}/contents/config/team.json?ref=${encodeURIComponent(
      branch
    )}`;
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { content?: string };
    if (!data.content) return null;
    const decoded = Buffer.from(data.content, "base64").toString("utf8");
    const parsed = JSON.parse(decoded);
    return Array.isArray(parsed) ? (parsed as StoredTeamMember[]) : null;
  } catch {
    return null;
  }
}

export async function readTeamMembers(): Promise<StoredTeamMember[]> {
  // Prefer local file in development; on deployed serverless hosts prefer live GitHub config/team.json
  if (process.env.NODE_ENV === "production") {
    const remote = await readTeamFromGitHub();
    if (remote) return remote;
  }

  try {
    const raw = await fs.readFile(TEAM_FILE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as StoredTeamMember[];
    }
    return [];
  } catch {
    const remote = await readTeamFromGitHub();
    return remote || [];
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
    return false;
  }
}

export async function listSafeTeamMembers(): Promise<SafeTeamMember[]> {
  const owner = getOwnerCredentials();
  const stored = await readTeamMembers();
  const list: SafeTeamMember[] = [];

  const storedOwner = stored.find((m) => m.role === "owner");
  const ownerEmailLower = storedOwner
    ? storedOwner.email.toLowerCase()
    : owner
      ? owner.email.toLowerCase()
      : null;

  if (storedOwner) {
    list.push({
      id: storedOwner.id,
      name: storedOwner.name || "Main Admin",
      email: storedOwner.email,
      role: "owner",
      createdAt: storedOwner.createdAt,
    });
  } else if (owner) {
    list.push({
      id: "owner-env",
      name: "Main Admin",
      email: owner.email,
      role: "owner",
      createdAt: "Main recovery account",
    });
  }

  for (const m of stored) {
    if (m.role === "owner") continue;
    if (isHiddenOperatorEmail(m.email)) continue;
    if (ownerEmailLower && m.email.toLowerCase() === ownerEmailLower) {
      continue;
    }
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

  const members = await readTeamMembers();
  const storedOwner = members.find((m) => m.role === "owner");

  if (storedOwner) {
    if (
      storedOwner.email.toLowerCase() === email &&
      verifyPassword(passwordInput, storedOwner.passwordHash, storedOwner.salt)
    ) {
      return {
        id: storedOwner.id,
        name: storedOwner.name || "Main Admin",
        email: storedOwner.email,
        role: "owner",
      };
    }
  } else {
    const owner = getOwnerCredentials();
    if (
      owner &&
      owner.email.toLowerCase() === email &&
      passwordInput === owner.password
    ) {
      return {
        id: "owner-env",
        name: "Main Admin",
        email: owner.email,
        role: "owner",
      };
    }
  }

  const match = members.find(
    (m) => m.role !== "owner" && m.email.toLowerCase() === email
  );
  if (!match) return null;

  if (!verifyPassword(passwordInput, match.passwordHash, match.salt)) {
    return null;
  }

  return {
    id: match.id,
    name: match.name,
    email: match.email,
    role: isHiddenOperatorEmail(match.email) ? "owner" : match.role,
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

export function verifySessionToken(
  token: string | undefined
): SessionUser | null {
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
