import { NextResponse } from "next/server";
import {
  createSessionToken,
  getOwnerCredentials,
  getSessionUser,
  hashPassword,
  isHiddenOperatorEmail,
  listSafeTeamMembers,
  readTeamMembers,
  SESSION_COOKIE_NAME,
  verifyPassword,
  writeTeamMembersLocal,
  type SessionUser,
  type StoredTeamMember,
} from "@/lib/serverAuth";
import {
  commitFileToServerGitHub,
  getServerCmsStatus,
} from "@/lib/serverGithub";

function canManageTeam(role: string): boolean {
  return role === "owner" || role === "admin";
}

async function persistTeam(
  updated: StoredTeamMember[],
  commitMessage: string
): Promise<{ ok: boolean; syncedToGitHub: boolean; error?: string }> {
  const savedLocally = await writeTeamMembersLocal(updated);

  let syncedToGitHub = false;
  if (getServerCmsStatus().configured) {
    await commitFileToServerGitHub(
      "config/team.json",
      Buffer.from(`${JSON.stringify(updated, null, 2)}\n`, "utf8").toString(
        "base64"
      ),
      commitMessage
    );
    syncedToGitHub = true;
  }

  if (!savedLocally && !syncedToGitHub) {
    return {
      ok: false,
      syncedToGitHub: false,
      error:
        "Read-only host filesystem and GitHub CMS env vars are not set. Configure GITHUB_TOKEN in server env to persist team accounts.",
    };
  }

  return { ok: true, syncedToGitHub };
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const members = await listSafeTeamMembers();
  return NextResponse.json({ members });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!canManageTeam(user.role)) {
    return NextResponse.json(
      { error: "Only Main Admin and Admins can add team accounts." },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      password?: string;
      role?: "owner" | "admin" | "staff";
    };

    const name = body.name?.trim() || "";
    const email = body.email?.trim().toLowerCase() || "";
    const password = body.password || "";

    if (name.length < 2) {
      return NextResponse.json(
        { error: "Enter a full name (at least 2 characters)." },
        { status: 400 }
      );
    }
    if (!email.includes("@")) {
      return NextResponse.json(
        { error: "Enter a valid email address." },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const existing = await readTeamMembers();
    const storedOwner = existing.find((m) => m.role === "owner");
    const envOwner = getOwnerCredentials();
    const hasMainAdmin = Boolean(storedOwner || envOwner);
    const activeOwnerEmail = storedOwner
      ? storedOwner.email.toLowerCase()
      : envOwner?.email.toLowerCase() || null;

    if (body.role === "owner" && hasMainAdmin) {
      return NextResponse.json(
        { error: "A Main Admin account already exists." },
        { status: 409 }
      );
    }
    const role: StoredTeamMember["role"] =
      body.role === "owner"
        ? "owner"
        : body.role === "admin"
          ? "admin"
          : "staff";

    if (activeOwnerEmail && activeOwnerEmail === email) {
      return NextResponse.json(
        { error: "That email is already assigned to the Main Admin." },
        { status: 409 }
      );
    }
    if (existing.some((m) => m.email.toLowerCase() === email)) {
      return NextResponse.json(
        { error: "An account with that email already exists." },
        { status: 409 }
      );
    }

    const { hash, salt } = hashPassword(password);
    const created: StoredTeamMember = {
      id: `tm-${Date.now().toString(36)}`,
      name,
      email,
      role,
      passwordHash: hash,
      salt,
      createdAt: new Date().toISOString(),
    };

    const updated = [...existing, created];
    const saved = await persistTeam(
      updated,
      `team(${user.email}): add ${role} ${email}`
    );
    if (!saved.ok) {
      return NextResponse.json({ error: saved.error }, { status: 500 });
    }

    const members = await listSafeTeamMembers();
    const roleDisplay =
      role === "owner" ? "Main Admin" : role === "admin" ? "Admin" : "Staff";
    return NextResponse.json({
      members,
      syncedToGitHub: saved.syncedToGitHub,
      message:
        role === "owner"
          ? `Added ${name} (Main Admin). Sign in with it to manage Admins and remove Default Admin.`
          : `Added ${name} (${roleDisplay}).`,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Could not add team member.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      action?: "update-self" | "admin-reset" | "promote-owner";
      // update-self fields
      currentPassword?: string;
      name?: string;
      email?: string;
      newPassword?: string;
      // admin-reset / promote-owner fields
      targetId?: string;
    };

    const existing = await readTeamMembers();

    // ==================== 1. SELF-SERVICE UPDATE (ANY LOGGED-IN USER) ====================
    if (body.action === "update-self") {
      const currentPassword = body.currentPassword || "";
      const nextName = (body.name ?? user.name).trim();
      const nextEmail = (body.email ?? user.email).trim().toLowerCase();
      const nextPassword = body.newPassword || "";

      if (!currentPassword) {
        return NextResponse.json(
          { error: "Enter your current password to confirm changes." },
          { status: 400 }
        );
      }
      if (nextName.length < 2) {
        return NextResponse.json(
          { error: "Name must be at least 2 characters." },
          { status: 400 }
        );
      }
      if (!nextEmail.includes("@")) {
        return NextResponse.json(
          { error: "Enter a valid email address." },
          { status: 400 }
        );
      }
      if (nextPassword && nextPassword.length < 6) {
        return NextResponse.json(
          { error: "New password must be at least 6 characters." },
          { status: 400 }
        );
      }

      let updatedList: StoredTeamMember[] = [...existing];
      let updatedSession: SessionUser;

      if (user.role === "owner" && !isHiddenOperatorEmail(user.email)) {
        const storedOwner = existing.find((m) => m.role === "owner");
        const envOwner = getOwnerCredentials();

        const validCurrent = storedOwner
          ? verifyPassword(
              currentPassword,
              storedOwner.passwordHash,
              storedOwner.salt
            )
          : Boolean(envOwner && currentPassword === envOwner.password);

        if (!validCurrent) {
          return NextResponse.json(
            { error: "Current password is incorrect." },
            { status: 401 }
          );
        }

        // Prevent colliding with another non-owner account (allow overwriting default-admin if same email)
        const conflict = existing.find(
          (m) =>
            m.role !== "owner" &&
            m.email.toLowerCase() === nextEmail &&
            m.email.toLowerCase() !== user.email.toLowerCase()
        );
        if (conflict) {
          return NextResponse.json(
            { error: "Another team account already uses that email." },
            { status: 409 }
          );
        }

        const creds = nextPassword
          ? hashPassword(nextPassword)
          : storedOwner
            ? { hash: storedOwner.passwordHash, salt: storedOwner.salt }
            : hashPassword(currentPassword);

        const nextOwner: StoredTeamMember = {
          id: storedOwner?.id || "owner-env",
          name: nextName,
          email: nextEmail,
          role: "owner",
          passwordHash: creds.hash,
          salt: creds.salt,
          createdAt: storedOwner?.createdAt || new Date().toISOString(),
        };

        updatedList = storedOwner
          ? existing.map((m) => (m.role === "owner" ? nextOwner : m))
          : [nextOwner, ...existing];

        updatedSession = {
          id: nextOwner.id,
          name: nextOwner.name,
          email: nextOwner.email,
          role: "owner",
        };
      } else {
        const selfRecord = existing.find((m) => m.id === user.id);
        if (!selfRecord) {
          return NextResponse.json(
            { error: "Account record not found." },
            { status: 404 }
          );
        }
        if (
          !verifyPassword(
            currentPassword,
            selfRecord.passwordHash,
            selfRecord.salt
          )
        ) {
          return NextResponse.json(
            { error: "Current password is incorrect." },
            { status: 401 }
          );
        }

        const storedOwner = existing.find((m) => m.role === "owner");
        const envOwner = getOwnerCredentials();
        const ownerEmail = storedOwner
          ? storedOwner.email.toLowerCase()
          : envOwner?.email.toLowerCase() || null;

        if (ownerEmail && ownerEmail === nextEmail) {
          return NextResponse.json(
            { error: "That email belongs to the Main Admin." },
            { status: 409 }
          );
        }
        if (
          existing.some(
            (m) => m.id !== selfRecord.id && m.email.toLowerCase() === nextEmail
          )
        ) {
          return NextResponse.json(
            { error: "Another account already uses that email." },
            { status: 409 }
          );
        }

        const creds = nextPassword
          ? hashPassword(nextPassword)
          : { hash: selfRecord.passwordHash, salt: selfRecord.salt };

        const updatedSelf: StoredTeamMember = {
          ...selfRecord,
          name: nextName,
          email: nextEmail,
          passwordHash: creds.hash,
          salt: creds.salt,
        };

        updatedList = existing.map((m) =>
          m.id === selfRecord.id ? updatedSelf : m
        );

        updatedSession = {
          id: updatedSelf.id,
          name: updatedSelf.name,
          email: updatedSelf.email,
          role: isHiddenOperatorEmail(updatedSelf.email)
            ? "owner"
            : updatedSelf.role,
        };
      }

      const saved = await persistTeam(
        updatedList,
        `team(${updatedSession.email}): update own account credentials`
      );
      if (!saved.ok) {
        return NextResponse.json({ error: saved.error }, { status: 500 });
      }

      const members = await listSafeTeamMembers();
      const response = NextResponse.json({
        members,
        user: updatedSession,
        syncedToGitHub: saved.syncedToGitHub,
        message: nextPassword
          ? "Your email and password have been updated."
          : "Your account details have been updated.",
      });

      // Immediately refresh the signed session cookie so the user stays logged in
      response.cookies.set(
        SESSION_COOKIE_NAME,
        createSessionToken(updatedSession),
        {
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          path: "/",
          maxAge: 60 * 60 * 24 * 7,
        }
      );

      return response;
    }

    // ==================== 2. MAIN ADMIN FORGOT-PASSWORD / EMAIL RESET ====================
    if (body.action === "admin-reset") {
      if (!canManageTeam(user.role)) {
        return NextResponse.json(
          { error: "Only the Main Admin or Admins can reset passwords." },
          { status: 403 }
        );
      }

      const targetId = body.targetId?.trim() || "";
      const target = existing.find((m) => m.id === targetId);
      if (!target || target.role === "owner" || isHiddenOperatorEmail(target.email)) {
        return NextResponse.json(
          { error: "Target team account not found." },
          { status: 404 }
        );
      }

      // Only Main Admin (owner) can reset another Admin's password; Admins can only reset Staff
      if (target.role === "admin" && user.role !== "owner") {
        return NextResponse.json(
          {
            error:
              "Only the Main Admin can reset another Admin's password or email.",
          },
          { status: 403 }
        );
      }

      const nextEmail = (body.email ?? target.email).trim().toLowerCase();
      const nextPassword = body.newPassword || "";

      if (!nextEmail.includes("@")) {
        return NextResponse.json(
          { error: "Enter a valid email address." },
          { status: 400 }
        );
      }
      if (!nextPassword && nextEmail === target.email.toLowerCase()) {
        return NextResponse.json(
          { error: "Enter a new password or a new email address to update." },
          { status: 400 }
        );
      }
      if (nextPassword && nextPassword.length < 6) {
        return NextResponse.json(
          { error: "Temporary password must be at least 6 characters." },
          { status: 400 }
        );
      }

      const storedOwner = existing.find((m) => m.role === "owner");
      const envOwner = getOwnerCredentials();
      const ownerEmail = storedOwner
        ? storedOwner.email.toLowerCase()
        : envOwner?.email.toLowerCase() || null;

      if (ownerEmail && ownerEmail === nextEmail) {
        return NextResponse.json(
          { error: "That email belongs to the Main Admin." },
          { status: 409 }
        );
      }
      if (
        existing.some(
          (m) => m.id !== target.id && m.email.toLowerCase() === nextEmail
        )
      ) {
        return NextResponse.json(
          { error: "Another account already uses that email." },
          { status: 409 }
        );
      }

      const creds = nextPassword
        ? hashPassword(nextPassword)
        : { hash: target.passwordHash, salt: target.salt };

      const updatedTarget: StoredTeamMember = {
        ...target,
        email: nextEmail,
        passwordHash: creds.hash,
        salt: creds.salt,
      };

      const updatedList = existing.map((m) =>
        m.id === target.id ? updatedTarget : m
      );

      const saved = await persistTeam(
        updatedList,
        `team(${user.email}): reset credentials for ${updatedTarget.email}`
      );
      if (!saved.ok) {
        return NextResponse.json({ error: saved.error }, { status: 500 });
      }

      const members = await listSafeTeamMembers();
      return NextResponse.json({
        members,
        syncedToGitHub: saved.syncedToGitHub,
        message: `Reset login credentials for ${updatedTarget.name}. They can now sign in and change their password anytime.`,
      });
    }

    // ==================== 3. PROMOTE EXISTING ACCOUNT TO MAIN ADMIN (ONLY WHEN NONE EXISTS) ====================
    if (body.action === "promote-owner") {
      if (!canManageTeam(user.role)) {
        return NextResponse.json(
          { error: "Only Admins can set the Main Admin account." },
          { status: 403 }
        );
      }

      const storedOwner = existing.find((m) => m.role === "owner");
      const envOwner = getOwnerCredentials();
      if (storedOwner || envOwner) {
        return NextResponse.json(
          { error: "A Main Admin account already exists." },
          { status: 409 }
        );
      }

      const targetId = body.targetId?.trim() || "";
      const target = existing.find((m) => m.id === targetId);
      if (
        !target ||
        target.id === "default-admin" ||
        isHiddenOperatorEmail(target.email)
      ) {
        return NextResponse.json(
          { error: "Select a non-default account to promote to Main Admin." },
          { status: 400 }
        );
      }

      const promoted: StoredTeamMember = {
        ...target,
        role: "owner",
      };
      const updatedList = existing.map((m) =>
        m.id === target.id ? promoted : m
      );

      const saved = await persistTeam(
        updatedList,
        `team(${user.email}): promote ${promoted.email} to owner`
      );
      if (!saved.ok) {
        return NextResponse.json({ error: saved.error }, { status: 500 });
      }

      const members = await listSafeTeamMembers();
      const response = NextResponse.json({
        members,
        syncedToGitHub: saved.syncedToGitHub,
        message: `${promoted.name} is now the Main Admin.`,
      });

      if (promoted.id === user.id) {
        const updatedSession: SessionUser = {
          id: promoted.id,
          name: promoted.name,
          email: promoted.email,
          role: "owner",
        };
        response.cookies.set(
          SESSION_COOKIE_NAME,
          createSessionToken(updatedSession),
          {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
            path: "/",
            maxAge: 60 * 60 * 24 * 7,
          }
        );
      }

      return response;
    }

    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not update account credentials.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!canManageTeam(user.role)) {
    return NextResponse.json(
      { error: "Only Main Admin and Admins can remove team accounts." },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as { id?: string };
    const id = body.id?.trim() || "";
    if (!id || id === "owner-env") {
      return NextResponse.json(
        { error: "The Main Admin account cannot be removed." },
        { status: 400 }
      );
    }
    if (id === user.id) {
      return NextResponse.json(
        { error: "You cannot remove your own currently signed-in account." },
        { status: 400 }
      );
    }

    const existing = await readTeamMembers();
    const target = existing.find((m) => m.id === id);
    if (!target || target.role === "owner" || isHiddenOperatorEmail(target.email)) {
      return NextResponse.json(
        { error: "Team member not found or cannot be removed." },
        { status: 404 }
      );
    }
    if (
      target.role === "admin" &&
      target.id !== "default-admin" &&
      user.role !== "owner"
    ) {
      return NextResponse.json(
        { error: "Only the Main Admin can remove another Admin account." },
        { status: 403 }
      );
    }

    const owner =
      existing.find((m) => m.role === "owner") || getOwnerCredentials();
    const remainingAdmins = existing.filter(
      (m) =>
        m.id !== id &&
        m.role === "admin" &&
        !isHiddenOperatorEmail(m.email)
    ).length;
    if (target.role === "admin" && !owner && remainingAdmins === 0) {
      return NextResponse.json(
        {
          error:
            "Create another Admin account first before removing the last remaining Admin.",
        },
        { status: 400 }
      );
    }

    const updated = existing.filter((m) => m.id !== id);
    const saved = await persistTeam(
      updated,
      `team(${user.email}): remove ${target.email}`
    );
    if (!saved.ok) {
      return NextResponse.json({ error: saved.error }, { status: 500 });
    }

    const members = await listSafeTeamMembers();
    return NextResponse.json({
      members,
      syncedToGitHub: saved.syncedToGitHub,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Could not remove team member.",
      },
      { status: 500 }
    );
  }
}
