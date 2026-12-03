import { NextResponse } from "next/server";
import {
  authenticateUser,
  createSessionToken,
  SESSION_COOKIE_NAME,
} from "@/lib/serverAuth";
import { getServerCmsStatus } from "@/lib/serverGithub";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
    };

    const user = await authenticateUser(body.email || "", body.password || "");
    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const token = createSessionToken(user);
    const response = NextResponse.json({
      authenticated: true,
      user,
      cmsStatus: getServerCmsStatus(),
    });

    // True browser session cookie (no maxAge -> expires when browser closes)
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: "Invalid login request." },
      { status: 400 }
    );
  }
}
