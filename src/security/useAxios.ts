import axios, { AxiosError, AxiosInstance, AxiosRequestConfig, AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { RequestCookie } from "next/dist/compiled/@edge-runtime/cookies";
import { cookies, headers } from "next/headers";
import { deleteCookies } from "@/actions/common";
import { AUTH_API_URL } from "./axios";
import Security from "./security";
import { redirect } from "next/navigation";
const BASE_URL_NODE = process.env.NEXT_PUBLIC_API_BASE_URL;

export const createAxiosPrivate = (): AxiosInstance => {
   const pathUser = headers().get("x-slug");
   const authCookieName =
      pathUser == "admin"
         ? "security-admin"
         : pathUser == "site"
            ? "security-site"
            : pathUser == "company"
               ? "security-cmp"
               : "security";
   let accessTokenData: string | undefined;
   let refreshTokenData: string | undefined;
   // Prefer URL language (x-lng) so schedule/date labels match the UI language toggle.
   const preferredLanguage =
      headers().get("x-lng") ||
      (pathUser
         ? cookies().get(`${pathUser}-i18next`)?.value || "en"
         : cookies().get(`i18next`)?.value || "en");
   const isCookieExist: boolean = cookies().has(authCookieName);
   if (isCookieExist) {
      const cookiesData: RequestCookie | any = cookies().get(authCookieName);
      const { accessToken, refreshToken }: { accessToken: string; refreshToken: string } = JSON.parse(
         cookiesData.value
      );
      accessTokenData = accessToken;
      refreshTokenData = refreshToken;
   }

   const refreshSessionToken = async (): Promise<string | null> => {
      try {
         const response = await axios.get(AUTH_API_URL.refreshToken, {
            headers: {
               Authorization: `Bearer ${refreshTokenData}`,
               env: "test",
               lang: preferredLanguage,
            },
         });
         const decryptedData = new Security().decrypt(response.data);
         cookies().set(
            authCookieName,
            JSON.stringify({
               accessToken: decryptedData?.data?.accessToken,
               refreshToken: decryptedData?.data?.refreshToken,
            }),
            {
               secure: true,
               sameSite: "strict",
               path: "/",
               expires: new Date(Date.now() + Number(process.env.NEXT_PUBLIC_COOKIE_EXPIRE_TIME_HR) * 60 * 60 * 1000),
            }
         );
         return decryptedData?.data;
      } catch (error) {
         await deleteCookies(pathUser ?? "");
         // window.location.href = `../auth/login`;
         redirect(`/auth/login`);
         return null;
      }
   };

   const axiosPrivate = axios.create({
      baseURL: BASE_URL_NODE,
      headers: {
         "Content-Type": "application/json",
         env: "test",
         lang: preferredLanguage,
      },
      withCredentials: true,
      timeout: 60_000,
   });

   axiosPrivate.interceptors.request.use(
      (config): InternalAxiosRequestConfig => {
         if (isCookieExist && accessTokenData) {
            config.headers.Authorization = `Bearer ${accessTokenData}`;
         }
         if (
            config.headers["env"] !== "test" &&
            config.method !== "get" &&
            config.data &&
            !config.data._encrypted &&
            config.headers["Content-Type"] !== "multipart/form-data"
         ) {
            const encryptedData = new Security().encrypt(config.data);
            config.data = { ...encryptedData, _encrypted: true };
         }
         return config as InternalAxiosRequestConfig;
      },
      (error: AxiosError): Promise<never> => {
         return Promise.reject(error);
      }
   );

   axiosPrivate.interceptors.response.use(
      (response: AxiosResponse): AxiosResponse => {
         if (response.data?.mac) {
            const decryptedData = new Security().decrypt(response.data);
            response.data = decryptedData;
         }
         const statusCode = response.status;
         return response;
      },
      async (error: AxiosError): Promise<never> => {
         const prevRequest = error.config as AxiosRequestConfig & {
            retry?: boolean;
         };
         if (error.response) {
            const status = error.response.status;
            if (status == 406) {
               return Promise.reject(error);
            }
            if (status === 401 && !prevRequest.retry) {
               prevRequest.retry = true;
               const tokenData: any = await refreshSessionToken();
               if (tokenData?.accessToken) {
                  prevRequest.headers = prevRequest.headers || {};
                  prevRequest.headers.Authorization = `Bearer ${tokenData?.accessToken}`;
                  return axiosPrivate(prevRequest);
               } else {
                  return Promise.reject(error);
               }
            } else {
               return Promise.reject(error);
            }
         }
         return Promise.reject(error);
      }
   );
   return axiosPrivate;
};
