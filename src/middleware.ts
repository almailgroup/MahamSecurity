import { NextRequest, NextResponse } from "next/server";

const defaultLanguage = "en";
const userSlug = ["admin", "site", "company"];

export function middleware(request: NextRequest) {
   const pathname = request.nextUrl.pathname;
   const cookies = request.cookies;
   console.log({ pathname });
   if (pathname === "/firebase-messaging-sw.js") {
      return NextResponse.next({ headers: {} });
   }
   // Get language from cookie if exists, otherwise use default

   // Check if pathname already has a locale
   const matchResult = pathname.match(/^\/([a-z]{2})\/([^/]+)(\/|$)/);
   const hasLanguageAndUser = matchResult !== null;
   const pathUser = hasLanguageAndUser ? matchResult[2] : null;
   // const preferredLanguage = cookies.get('preferred_language')?.value || defaultLanguage;
   const preferredLanguage = cookies.get(`${pathUser}-i18next`)?.value || defaultLanguage;
   const pathLanguage = hasLanguageAndUser ? matchResult[1] : preferredLanguage;
   const isNotFoundPath = pathname === `/${pathLanguage}/not-found`;
   const authCookieName =
      pathUser == "admin"
         ? "security-admin"
         : pathUser == "site"
            ? "security-site"
            : pathUser == "company"
               ? "security-cmp"
               : "security";
   const cookieData: any = cookies.get(authCookieName);
   const securityPublicPaths = [
      `/${pathLanguage}/privacy-policy`,
      `/${pathLanguage}/terms-conditions`,
      `/${pathLanguage}/end-user-license`,
   ];

   if (securityPublicPaths.includes(pathname)) {
      return NextResponse.next();
   }

   // Prefix-based public paths (dynamic segments like /visitor-pass/:id)
   const securityPublicPrefixes = [
      `/${pathLanguage}/visitor-pass`,
   ];

   if (
      securityPublicPaths.includes(pathname) ||
      securityPublicPrefixes.some(prefix => pathname.startsWith(prefix))
   ) {
      return NextResponse.next();
   }

   const adminCookie: any = cookies.get("security-admin");
   const cmpCookie: any = cookies.get("security-cmp");
   const siteCookie: any = cookies.get("security-site");
   if (!adminCookie && !cmpCookie && !siteCookie && pathname == `/${pathLanguage}`) {
      return NextResponse.redirect(new URL(`/${pathLanguage}/company/auth/login`, request.url));
   }
   if (!pathUser && !cmpCookie && !siteCookie && !adminCookie) {
      return NextResponse.redirect(new URL(`/${pathLanguage}/company`, request.url));
   } else if (!pathUser && cmpCookie) {
      return NextResponse.redirect(new URL(`/${pathLanguage}/company`, request.url));
   } else if (!pathUser && siteCookie) {
      return NextResponse.redirect(new URL(`/${pathLanguage}/site`, request.url));
   } else if (!pathUser && adminCookie) {
      return NextResponse.redirect(new URL(`/${pathLanguage}/admin`, request.url));
   }

   if (pathname == `/${pathLanguage}` && cmpCookie) {
      return NextResponse.redirect(new URL(`/${pathLanguage}/company/dashboard`, request.url));
   } else if (pathname == `/${pathLanguage}` && siteCookie) {
      return NextResponse.redirect(new URL(`/${pathLanguage}/site/dashboard`, request.url));
   } else if (pathname == `/${pathLanguage}` && adminCookie) {
      return NextResponse.redirect(new URL(`/${pathLanguage}/admin/dashboard`, request.url));
   }

   if ((!pathUser || !userSlug.includes(pathUser)) && !isNotFoundPath) {
      return NextResponse.redirect(new URL(`/${pathLanguage}/not-found`, request.url));
   }

   // Build final path if no lng/user in pathname
   const finalPath = hasLanguageAndUser ? pathname : `/${pathLanguage}/${pathUser}${pathname}`;

   // Extract access token from cookie
   let accessToken: string | null = null;
   if (cookieData?.value) {
      try {
         const parsed = JSON.parse(cookieData.value);
         accessToken = parsed.accessToken || null;
      } catch (err) {
         console.error("Invalid security cookie:", err);
      }
   }

   //  Handle language redirect if needed
   if (!hasLanguageAndUser) {
      const url = new URL(`/${pathLanguage}/${pathUser}${pathname}`, request.url);
      return NextResponse.redirect(url);
   }

   // // Set public path not check authentic
   const publicPaths = [
      `/${pathLanguage}/${pathUser}/auth/login`,
      `/${pathLanguage}/${pathUser}/auth/forgot-password`,
      `/${pathLanguage}/${pathUser}/auth/otp-verification`,
      `/${pathLanguage}/${pathUser}/auth/reset-password`,
   ];

   // Unauthenticated redirect
   if (!publicPaths.includes(finalPath) && !accessToken && !isNotFoundPath) {
      const loginUrl = new URL(`/${pathLanguage}/${pathUser}/auth/login`, request.url);
      return NextResponse.redirect(loginUrl);
   }

   // Authenticated redirect from login to dashboard
   if (finalPath === `/${pathLanguage}/${pathUser}/auth/login` && accessToken) {
      return NextResponse.redirect(new URL(`/${pathLanguage}/${pathUser}/dashboard`, request.url));
   }
   const response = NextResponse.next();
   response.headers.set("x-slug", pathUser || "");
   return response;
}


// export function middleware(request: NextRequest) {
//    const pathname = request.nextUrl.pathname;
//    const cookies = request.cookies;
//    console.log({ pathname });
//    if (pathname === "/firebase-messaging-sw.js") {
//       return NextResponse.next({ headers: {} });
//    }
//    // Get language from cookie if exists, otherwise use default

//    // Check if pathname already has a locale
//    const matchResult = pathname.match(/^\/([a-z]{2})\/([^/]+)(\/|$)/);
//    const hasLanguageAndUser = matchResult !== null;
//    const pathUser = hasLanguageAndUser ? matchResult[2] : null;
//    // const preferredLanguage = cookies.get('preferred_language')?.value || defaultLanguage;
//    const preferredLanguage = cookies.get(${pathUser}-i18next)?.value || defaultLanguage;
//    const pathLanguage = hasLanguageAndUser ? matchResult[1] : preferredLanguage;
//    const isNotFoundPath = pathname === /${pathLanguage}/not-found;
//    const authCookieName =
//       pathUser == "admin"
//          ? "security-admin"
//          : pathUser == "site"
//             ? "security-site"
//             : pathUser == "company"
//                ? "security-cmp"
//                : "security";
//    const cookieData: any = cookies.get(authCookieName);
//    const securityPublicPaths = [
//       /${pathLanguage}/privacy-policy,
//       /${pathLanguage}/terms-conditions,
//       /${pathLanguage}/end-user-license,
//    ];

//    // Prefix-based public paths (dynamic segments like /visitor-pass/:id)
//    const securityPublicPrefixes = [
//       /${pathLanguage}/visitor-pass,
//    ];

//    if (
//       securityPublicPaths.includes(pathname) ||
//       securityPublicPrefixes.some(prefix => pathname.startsWith(prefix))
//    ) {
//       return NextResponse.next();
//    }

//    const adminCookie: any = cookies.get("security-admin");
//    const cmpCookie: any = cookies.get("security-cmp");
//    const siteCookie: any = cookies.get("security-site");
//    if (!adminCookie && !cmpCookie && !siteCookie && pathname == /${pathLanguage}) {
//       return NextResponse.redirect(new URL(/${pathLanguage}/company/auth/login, request.url));
//    }
//    if (!pathUser && !cmpCookie && !siteCookie && !adminCookie) {
//       return NextResponse.redirect(new URL(/${pathLanguage}/company, request.url));
//    } else if (!pathUser && cmpCookie) {
//       return NextResponse.redirect(new URL(/${pathLanguage}/company, request.url));
//    } else if (!pathUser && siteCookie) {
//       return NextResponse.redirect(new URL(/${pathLanguage}/site, request.url));
//    } else if (!pathUser && adminCookie) {
//       return NextResponse.redirect(new URL(/${pathLanguage}/admin, request.url));
//    }

//    if (pathname == /${pathLanguage} && cmpCookie) {
//       return NextResponse.redirect(new URL(/${pathLanguage}/company/dashboard, request.url));
//    } else if (pathname == /${pathLanguage} && siteCookie) {
//       return NextResponse.redirect(new URL(/${pathLanguage}/site/dashboard, request.url));
//    } else if (pathname == /${pathLanguage} && adminCookie) {
//       return NextResponse.redirect(new URL(/${pathLanguage}/admin/dashboard, request.url));
//    }

//    if ((!pathUser || !userSlug.includes(pathUser)) && !isNotFoundPath) {
//       return NextResponse.redirect(new URL(/${pathLanguage}/not-found, request.url));
//    }

//    // Build final path if no lng/user in pathname
//    const finalPath = hasLanguageAndUser ? pathname : /${pathLanguage}/${pathUser}${pathname};

//    // Extract access token from cookie
//    let accessToken: string | null = null;
//    if (cookieData?.value) {
//       try {
//          const parsed = JSON.parse(cookieData.value);
//          accessToken = parsed.accessToken || null;
//       } catch (err) {
//          console.error("Invalid security cookie:", err);
//       }
//    }

//    //  Handle language redirect if needed
//    if (!hasLanguageAndUser) {
//       const url = new URL(/${pathLanguage}/${pathUser}${pathname}, request.url);
//       return NextResponse.redirect(url);
//    }

//    // // Set public path not check authentic
//    const publicPaths = [
//       /${pathLanguage}/${pathUser}/auth/login,
//       /${pathLanguage}/${pathUser}/auth/forgot-password,
//       /${pathLanguage}/${pathUser}/auth/otp-verification,
//       /${pathLanguage}/${pathUser}/auth/reset-password,
//    ];

//    // Unauthenticated redirect
//    if (!publicPaths.includes(finalPath) && !accessToken && !isNotFoundPath) {
//       const loginUrl = new URL(/${pathLanguage}/${pathUser}/auth/login, request.url);
//       return NextResponse.redirect(loginUrl);
//    }

//    // Authenticated redirect from login to dashboard
//    if (finalPath === /${pathLanguage}/${pathUser}/auth/login && accessToken) {
//       return NextResponse.redirect(new URL(/${pathLanguage}/${pathUser}/dashboard, request.url));
//    }
//    const response = NextResponse.next();
//    response.headers.set("x-slug", pathUser || "");
//    return response;
// }


export const config = {
   matcher: ["/((?!api|_next/static|_next/image|favicon.ico|public|images|assets).*)"],
};
