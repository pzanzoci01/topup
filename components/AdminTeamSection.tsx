"use client";

import { useState } from "react";
import { toast } from "@heroui/react";
import {
  CircleCheckFill,
  CircleExclamationFill,
} from "@gravity-ui/icons";
import {
  KeyIcon,
  LockKeyIcon,
  SpinnerGapIcon,
  TrashIcon,
  UserPlusIcon,
  XIcon,
} from "@phosphor-icons/react";
import type { SafeTeamMember, SessionUser, TeamRole } from "@/lib/types";

interface AdminTeamSectionProps {
  sessionUser: SessionUser;
  members: SafeTeamMember[];
  loading: boolean;
  onMembersChange: (members: SafeTeamMember[]) => void;
  onSessionUpdated: () => Promise<void>;
}

function roleLabel(role: TeamRole): string {
  if (role === "owner") return "Main Admin";
  if (role === "admin") return "Admin";
  return "Staff";
}

export function AdminTeamSection({
  sessionUser,
  members,
  loading,
  onMembersChange,
  onSessionUpdated,
}: AdminTeamSectionProps) {
  const isMainAdmin = sessionUser.role === "owner";
  const canManageTeam =
    sessionUser.role === "owner" || sessionUser.role === "admin";

  // 1. Self-service account update (any logged-in user)
  const [selfName, setSelfName] = useState(sessionUser.name);
  const [selfEmail, setSelfEmail] = useState(sessionUser.email);
  const [selfCurrentPassword, setSelfCurrentPassword] = useState("");
  const [selfNewPassword, setSelfNewPassword] = useState("");
  const [selfConfirmPassword, setSelfConfirmPassword] = useState("");
  const [savingSelf, setSavingSelf] = useState(false);
  const [selfFeedback, setSelfFeedback] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);

  // 2. Add new account
  const [teamName, setTeamName] = useState("");
  const [teamEmail, setTeamEmail] = useState("");
  const [teamPassword, setTeamPassword] = useState("");
  const [teamRole, setTeamRole] = useState<TeamRole | "auto">("auto");
  const [submittingTeam, setSubmittingTeam] = useState(false);

  const hasMainAdmin = members.some((m) => m.role === "owner");
  const canCreateMainAdmin = !loading && !hasMainAdmin;
  const effectiveTeamRole: TeamRole =
    teamRole === "auto"
      ? canCreateMainAdmin
        ? "owner"
        : "admin"
      : !canCreateMainAdmin && teamRole === "owner"
        ? "admin"
        : teamRole;
  const [teamFeedback, setTeamFeedback] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);

  // 3. Main Admin forgot-password / email reset modal
  const [resetTarget, setResetTarget] = useState<SafeTeamMember | null>(null);
  const [resetEmail, setResetEmail] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [submittingReset, setSubmittingReset] = useState(false);
  const [resetError, setResetError] = useState("");

  const handleUpdateSelf = async (e: React.FormEvent) => {
    e.preventDefault();
    setSelfFeedback(null);

    if (selfNewPassword && selfNewPassword !== selfConfirmPassword) {
      setSelfFeedback({
        tone: "error",
        text: "New password and confirm password do not match.",
      });
      return;
    }

    setSavingSelf(true);
    try {
      const res = await fetch("/api/team", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update-self",
          name: selfName,
          email: selfEmail,
          currentPassword: selfCurrentPassword,
          newPassword: selfNewPassword || undefined,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        members?: SafeTeamMember[];
        message?: string;
        error?: string;
      } | null;

      if (!res.ok) {
        setSelfFeedback({
          tone: "error",
          text: data?.error || "Could not update your account.",
        });
        return;
      }

      if (data?.members) onMembersChange(data.members);
      await onSessionUpdated();
      setSelfCurrentPassword("");
      setSelfNewPassword("");
      setSelfConfirmPassword("");
      const msg = data?.message || "Your login email and password were updated.";
      setSelfFeedback({ tone: "ok", text: msg });
      toast.success("Account updated", {
        description: msg,
        indicator: <CircleCheckFill className="h-4 w-4 text-[#4cc38a]" />,
      });
    } catch {
      setSelfFeedback({
        tone: "error",
        text: "Network error updating your account.",
      });
    } finally {
      setSavingSelf(false);
    }
  };

  const handleAddTeamMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setTeamFeedback(null);
    setSubmittingTeam(true);
    try {
      const res = await fetch("/api/team", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: teamName,
          email: teamEmail,
          password: teamPassword,
          role: effectiveTeamRole,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        members?: SafeTeamMember[];
        message?: string;
        error?: string;
      } | null;

      if (!res.ok) {
        setTeamFeedback({
          tone: "error",
          text: data?.error || "Could not add account.",
        });
        return;
      }

      onMembersChange(data?.members || []);
      setTeamName("");
      setTeamEmail("");
      setTeamPassword("");
      if (effectiveTeamRole === "owner") {
        setTeamRole("admin");
      }
      const msg = data?.message || "Account added.";
      setTeamFeedback({ tone: "ok", text: msg });
      toast.success("Account added", { description: msg });
    } catch {
      setTeamFeedback({
        tone: "error",
        text: "Network error adding account.",
      });
    } finally {
      setSubmittingTeam(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetError("");
    setSubmittingReset(true);
    try {
      const res = await fetch("/api/team", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "admin-reset",
          targetId: resetTarget.id,
          email: resetEmail,
          newPassword: resetPassword || undefined,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        members?: SafeTeamMember[];
        message?: string;
        error?: string;
      } | null;

      if (!res.ok) {
        setResetError(data?.error || "Could not reset credentials.");
        return;
      }

      if (data?.members) onMembersChange(data.members);
      toast.success("Credentials reset", {
        description:
          data?.message ||
          `Updated login for ${resetTarget.name}. They can sign in and change their password anytime.`,
        indicator: <CircleCheckFill className="h-4 w-4 text-[#4cc38a]" />,
      });
      setResetTarget(null);
      setResetEmail("");
      setResetPassword("");
    } catch {
      setResetError("Network error resetting credentials.");
    } finally {
      setSubmittingReset(false);
    }
  };

  const handleRemoveTeamMember = async (member: SafeTeamMember) => {
    setTeamFeedback(null);
    try {
      const res = await fetch("/api/team", {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: member.id }),
      });
      const data = (await res.json().catch(() => null)) as {
        members?: SafeTeamMember[];
        error?: string;
      } | null;
      if (!res.ok) {
        toast.danger(data?.error || "Could not remove account.", {
          indicator: <CircleExclamationFill className="h-4 w-4 text-[#e5484d]" />,
        });
        return;
      }
      onMembersChange(data?.members || []);
      toast.info(`Removed ${member.name}`);
    } catch {
      toast.danger("Network error removing account.");
    }
  };

  const [promotingId, setPromotingId] = useState<string | null>(null);

  const handlePromoteMainAdmin = async (member: SafeTeamMember) => {
    setPromotingId(member.id);
    try {
      const res = await fetch("/api/team", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "promote-owner",
          targetId: member.id,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        members?: SafeTeamMember[];
        message?: string;
        error?: string;
      } | null;
      if (!res.ok) {
        toast.danger(data?.error || "Could not set Main Admin.", {
          indicator: <CircleExclamationFill className="h-4 w-4 text-[#e5484d]" />,
        });
        return;
      }
      if (data?.members) onMembersChange(data.members);
      if (member.id === sessionUser.id) {
        await onSessionUpdated();
      }
      toast.success("Main Admin set", {
        description: data?.message || `${member.name} is now the Main Admin.`,
        indicator: <CircleCheckFill className="h-4 w-4 text-[#4cc38a]" />,
      });
    } catch {
      toast.danger("Network error setting Main Admin.");
    } finally {
      setPromotingId(null);
    }
  };

  const canPromoteToMainAdmin = (member: SafeTeamMember) =>
    canManageTeam &&
    canCreateMainAdmin &&
    member.role !== "owner" &&
    member.id !== "default-admin";

  const canResetMember = (member: SafeTeamMember) => {
    if (member.role === "owner" || member.id === sessionUser.id) return false;
    if (isMainAdmin) return true;
    return sessionUser.role === "admin" && member.role === "staff";
  };

  const canRemoveMember = (member: SafeTeamMember) => {
    if (member.role === "owner" || member.id === sessionUser.id) return false;
    if (isMainAdmin) return true;
    if (sessionUser.role === "admin") {
      return member.role === "staff" || member.id === "default-admin";
    }
    return false;
  };

  return (
    <div className="space-y-6">
      {/* Row 1: My Account (Change Own Email & Password) + Authorized Accounts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: My Account + Add Account */}
        <div className="lg:col-span-5 space-y-6">
          {/* My Account Security Card */}
          <div className="theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
            <div className="flex items-center gap-2">
              <LockKeyIcon size={17} className="text-[var(--accent-ink)]" />
              <h2 className="text-base font-medium text-[var(--text-primary)]">
                My account ({roleLabel(sessionUser.role)})
              </h2>
            </div>

            <form onSubmit={handleUpdateSelf} className="mt-4 space-y-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs text-[var(--text-secondary)]">
                  Display name
                </label>
                <input
                  type="text"
                  required
                  value={selfName}
                  onChange={(e) => setSelfName(e.target.value)}
                  className="h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs text-[var(--text-secondary)]">
                  Login email
                </label>
                <input
                  type="email"
                  required
                  value={selfEmail}
                  onChange={(e) => setSelfEmail(e.target.value)}
                  className="h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs text-[var(--text-secondary)]">
                  Current password *
                </label>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={selfCurrentPassword}
                  onChange={(e) => setSelfCurrentPassword(e.target.value)}
                  placeholder="Enter your current password"
                  className="h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-[var(--text-secondary)]">
                    New password
                  </label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    minLength={6}
                    value={selfNewPassword}
                    onChange={(e) => setSelfNewPassword(e.target.value)}
                    placeholder="Optional (min 6)"
                    className="h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-[var(--text-secondary)]">
                    Confirm new password
                  </label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    minLength={6}
                    value={selfConfirmPassword}
                    onChange={(e) => setSelfConfirmPassword(e.target.value)}
                    placeholder="Repeat new password"
                    className="h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              </div>

              {selfFeedback && (
                <div
                  className={`theme-control border p-2.5 text-xs ${
                    selfFeedback.tone === "ok"
                      ? "border-[#4cc38a]/30 bg-[#4cc38a]/10 text-[#4cc38a]"
                      : "border-[#e5484d]/30 bg-[#e5484d]/10 text-[#e5484d]"
                  }`}
                >
                  {selfFeedback.text}
                </div>
              )}

              <button
                type="submit"
                disabled={savingSelf}
                className="w-full h-9 inline-flex items-center justify-center gap-2 theme-control bg-[var(--accent)] text-xs font-semibold text-[#070a12] hover:opacity-90 disabled:opacity-60"
              >
                {savingSelf && (
                  <SpinnerGapIcon size={14} className="animate-spin" />
                )}
                Update my email &amp; password
              </button>
            </form>
          </div>

          {/* Add Admin / Staff Card */}
          <div className="theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
            <div className="flex items-center gap-2">
              <UserPlusIcon size={17} className="text-[var(--accent-ink)]" />
              <h2 className="text-base font-medium text-[var(--text-primary)]">
                Add admin or staff
              </h2>
            </div>

            {canManageTeam ? (
              <form onSubmit={handleAddTeamMember} className="mt-4 space-y-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-[var(--text-secondary)]">
                    Full name
                  </label>
                  <input
                    type="text"
                    required
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder="Store Manager"
                    className="h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs text-[var(--text-secondary)]">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={teamEmail}
                    onChange={(e) => setTeamEmail(e.target.value)}
                    placeholder="manager@kmtopupnepal.com"
                    className="h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs text-[var(--text-secondary)]">
                    Initial password (min 6 characters)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={teamPassword}
                    onChange={(e) => setTeamPassword(e.target.value)}
                    placeholder="Temporary password"
                    className="h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs text-[var(--text-secondary)]">
                    Role
                  </label>
                  <select
                    value={effectiveTeamRole}
                    onChange={(e) => setTeamRole(e.target.value as TeamRole)}
                    className="h-9 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    {canCreateMainAdmin && (
                      <option value="owner">
                        Main Admin — Master account (can reset forgotten passwords)
                      </option>
                    )}
                    <option value="admin">
                      Admin — Full store access (recoverable by Main Admin)
                    </option>
                    <option value="staff">
                      Staff — Manage orders &amp; products
                    </option>
                  </select>
                </div>

                {teamFeedback && (
                  <div
                    className={`theme-control border p-2.5 text-xs ${
                      teamFeedback.tone === "ok"
                        ? "border-[#4cc38a]/30 bg-[#4cc38a]/10 text-[#4cc38a]"
                        : "border-[#e5484d]/30 bg-[#e5484d]/10 text-[#e5484d]"
                    }`}
                  >
                    {teamFeedback.text}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submittingTeam}
                  className="w-full h-9 inline-flex items-center justify-center gap-2 theme-control bg-[var(--btn-primary-bg)] text-xs font-medium text-[var(--btn-primary-text)] hover:opacity-90 disabled:opacity-60"
                >
                  {submittingTeam && (
                    <SpinnerGapIcon size={14} className="animate-spin" />
                  )}
                  Add account
                </button>
              </form>
            ) : (
              <div className="mt-4 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3.5 text-xs text-[var(--text-secondary)]">
                Your role is <span className="font-mono">staff</span>. Only the
                Main Admin and Admins can add or remove accounts.
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Authorized Accounts List + Password Reset */}
        <div className="lg:col-span-7 theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-[var(--border-hairline)]">
            <h2 className="text-base font-medium text-[var(--text-primary)]">
              Authorized accounts
            </h2>
            <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
              {members.length} total
            </span>
          </div>

          {!loading && !hasMainAdmin ? (
            <div className="mt-4 theme-control border border-[#e5a93c]/30 bg-[#e5a93c]/10 px-3.5 py-2.5 text-xs text-[#e5a93c]">
              {members.some((m) => m.id === "default-admin")
                ? "No Main Admin set yet. Add a Main Admin account, sign in with it, then remove Default Admin."
                : "No Main Admin set yet. Add a Main Admin account so forgotten Admin passwords can be reset."}
            </div>
          ) : (
            members.some((m) => m.id === "default-admin") && (
              <div className="mt-4 theme-control border border-[#e5a93c]/30 bg-[#e5a93c]/10 px-3.5 py-2.5 text-xs text-[#e5a93c]">
                Default Admin is active. Sign in with your Main Admin account,
                then remove Default Admin.
              </div>
            )
          )}

          {loading ? (
            <div className="py-10 text-center text-xs text-[var(--text-muted)]">
              Loading accounts...
            </div>
          ) : (
            <div className="mt-3 divide-y divide-[var(--border-hairline)]">
              {members.map((member) => {
                const isSelf = member.id === sessionUser.id;
                return (
                  <div
                    key={member.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {member.name}
                        </p>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                            member.role === "owner"
                              ? "bg-[var(--accent)]/20 text-[var(--accent-ink)]"
                              : member.role === "admin"
                                ? "bg-[#4cc38a]/15 text-[#4cc38a]"
                                : "bg-[var(--bg-raised)] text-[var(--text-secondary)]"
                          }`}
                        >
                          {roleLabel(member.role)}
                        </span>
                        {isSelf && (
                          <span className="rounded border border-[var(--border-strong)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                            You
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 font-mono text-xs text-[var(--text-muted)] truncate">
                        {member.email}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {canPromoteToMainAdmin(member) && (
                        <button
                          type="button"
                          disabled={promotingId === member.id}
                          onClick={() => void handlePromoteMainAdmin(member)}
                          className="inline-flex h-8 items-center gap-1.5 theme-control border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-2.5 text-xs font-medium text-[var(--accent-ink)] hover:bg-[var(--accent)]/20 disabled:opacity-60"
                        >
                          {promotingId === member.id && (
                            <SpinnerGapIcon size={12} className="animate-spin" />
                          )}
                          Make Main Admin
                        </button>
                      )}

                      {canResetMember(member) && (
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget(member);
                            setResetEmail(member.email);
                            setResetPassword("");
                            setResetError("");
                          }}
                          className="inline-flex h-8 items-center gap-1.5 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                        >
                          <KeyIcon size={13} className="text-[var(--accent)]" />
                          Reset password
                        </button>
                      )}

                      {canRemoveMember(member) && (
                        <button
                          type="button"
                          onClick={() => void handleRemoveTeamMember(member)}
                          className="inline-flex h-8 items-center gap-1 theme-control border border-[var(--border-hairline)] px-2.5 text-xs text-[var(--text-muted)] hover:border-[#e5484d]/40 hover:text-[#e5484d]"
                        >
                          <TrashIcon size={13} />
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Main Admin Password / Email Reset Modal */}
      {resetTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-member-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submittingReset) {
              setResetTarget(null);
            }
          }}
        >
          <form
            onSubmit={handleConfirmReset}
            className="w-full max-w-md theme-card border border-[var(--border-strong)] bg-[var(--bg-card)] p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="reset-member-title"
                  className="text-base font-medium text-[var(--text-primary)]"
                >
                  Reset login for {resetTarget.name}
                </h3>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Set a temporary password they can change after signing in.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                aria-label="Close reset dialog"
                className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <XIcon size={15} />
              </button>
            </div>

            <div className="space-y-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs text-[var(--text-secondary)]">
                  Login email
                </label>
                <input
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs text-[var(--text-secondary)]">
                  New temporary password (min 6 chars)
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  placeholder="Enter new temporary password"
                  className="h-10 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              {resetError && (
                <p className="text-xs text-[#e5484d]">{resetError}</p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="h-9 theme-control border border-[var(--border-hairline)] px-3.5 text-xs font-medium text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReset}
                className="inline-flex h-9 items-center gap-1.5 theme-control bg-[var(--accent)] px-4 text-xs font-semibold text-[#070a12] hover:opacity-90 disabled:opacity-60"
              >
                {submittingReset && (
                  <SpinnerGapIcon size={13} className="animate-spin" />
                )}
                Reset &amp; save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
