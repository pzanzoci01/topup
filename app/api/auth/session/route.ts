import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/serverAuth";
import { getServerCmsStatus } from "@/lib/serverGithub";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({
      authenticated: false,
      user: null,
      cmsStatus: null,
    });
  }

  return NextResponse.json({
    authenticated: true,
    user,
    cmsStatus: getServerCmsStatus(),
  });
}
