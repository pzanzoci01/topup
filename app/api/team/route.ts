import { NextResponse } from "next/server";
import {
  getOwnerCredentials,
  getSessionUser,
  hashPassword,
  listSafeTeamMembers,
  readTeamMembers,
  writeTeamMembersLocal,
  type StoredTeamMember,
} from "@/lib/serverAuth";
import {
  commitFileToServerGitHub,
  getServerCmsStatus,
} from "@/lib/serverGithub";

function canManageTeam(role: string): boolean {
  return role === "owner" || role === "admin";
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
      { error: "Only owners and admins can add team accounts." },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      password?: string;
      role?: "admin" | "staff";
    };

    const name = body.name?.trim() || "";
    const email = body.email?.trim().toLowerCase() || "";
    const password = body.password || "";
    const role = body.role === "admin" ? "admin" : "staff";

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

    const owner = getOwnerCredentials();
    if (owner && owner.email.toLowerCase() === email) {
      return NextResponse.json(
        { error: "That email is already assigned to the store owner." },
        { status: 409 }
      );
    }

    const existing = await readTeamMembers();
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
    const savedLocally = await writeTeamMembersLocal(updated);

    let syncedToGitHub = false;
    if (getServerCmsStatus().configured) {
      await commitFileToServerGitHub(
        "config/team.json",
        Buffer.from(`${JSON.stringify(updated, null, 2)}\n`, "utf8").toString(
          "base64"
        ),
        `team(${user.email}): add ${role} ${email}`
      );
      syncedToGitHub = true;
    }

    if (!savedLocally && !syncedToGitHub) {
      return NextResponse.json(
        {
          error:
            "Read-only host filesystem and GitHub CMS env vars are not set. Configure GITHUB_TOKEN in server env to persist new team members.",
        },
        { status: 500 }
      );
    }

    const members = await listSafeTeamMembers();
    return NextResponse.json({
      members,
      syncedToGitHub,
      message: syncedToGitHub
        ? `Added ${name} (${role}) and synced config/team.json to GitHub.`
        : `Added ${name} (${role}) locally.`,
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

export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!canManageTeam(user.role)) {
    return NextResponse.json(
      { error: "Only owners and admins can remove team accounts." },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as { id?: string };
    const id = body.id?.trim() || "";
    if (!id || id === "owner-env") {
      return NextResponse.json(
        { error: "The primary store owner cannot be removed." },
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
    if (!target) {
      return NextResponse.json(
        { error: "Team member not found." },
        { status: 404 }
      );
    }

    const owner = getOwnerCredentials();
    const remainingAdmins = existing.filter(
      (m) => m.id !== id && m.role === "admin"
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
    const savedLocally = await writeTeamMembersLocal(updated);

    let syncedToGitHub = false;
    if (getServerCmsStatus().configured) {
      await commitFileToServerGitHub(
        "config/team.json",
        Buffer.from(`${JSON.stringify(updated, null, 2)}\n`, "utf8").toString(
          "base64"
        ),
        `team(${user.email}): remove ${target.email}`
      );
      syncedToGitHub = true;
    }

    if (!savedLocally && !syncedToGitHub) {
      return NextResponse.json(
        {
          error:
            "Could not persist team removal. Configure GITHUB_TOKEN with Contents: Read and write in server environment variables.",
        },
        { status: 500 }
      );
    }

    const members = await listSafeTeamMembers();
    return NextResponse.json({ members, syncedToGitHub });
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
