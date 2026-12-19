import { NextResponse, type NextRequest } from "next/server";

const PORTAL_ROLE_MAP: Record<string, string[]> = {
  "/admin": ["ADMIN"],
  "/instructor": ["INSTRUCTOR", "ADMIN"],
  "/staff": ["STAFF", "ADMIN"],
  "/learner": ["LEARNER"],
  "/parent": ["PARENT"],
};

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const roleCookie = request.cookies.get("fg_role")?.value;

  for (const [prefix, allowedRoles] of Object.entries(PORTAL_ROLE_MAP)) {
    if (pathname.startsWith(prefix)) {
      if (!roleCookie) {
        // Allow local preview until auth login is wired, or redirect to /login in production:
        // return NextResponse.redirect(new URL("/login", request.url));
        return NextResponse.next();
      }
      if (!allowedRoles.includes(roleCookie)) {
        return NextResponse.redirect(new URL("/login", request.url));
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/instructor/:path*",
    "/staff/:path*",
    "/learner/:path*",
    "/parent/:path*",
  ],
};
