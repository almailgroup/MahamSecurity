// "use client";
// import { authStore } from "@/context/AuthProvider";
// import { useEffect } from "react";
// import { axiosPrivate } from "./axios";
// import { usePathname, useRouter } from "next/navigation";
// import Security from "./Security";
// import { log } from "console";

// const useAxiosPrivate = () => {
//   const path = usePathname();
//   const { isAuthenticated, removeAdminData, accessToken, refreshToken } =
//     authStore();
//     console.log("accessTokenaccessToken",accessToken);
    
//   const route = useRouter();
//   useEffect(() => {
//     const requestIntercept = axiosPrivate.interceptors.request.use(
//       (config) => {
//         if (isAuthenticated) {
//           config.headers["Authorization"] = `Bearer ${accessToken}`;
//         }
//         // if (config.method !== "get" && config.data && !config.data._encrypted && config.headers["Content-Type"] !== "multipart/form-data") {
//         //   config.data = new Security().encrypt(config.data);
//         //   config.data._encrypted = true;
//         // }
//         console.log("configconfig",config);
        
//         return config;
//       },
//       (error) => Promise.reject(error)
//     );

//     const responseIntercept = axiosPrivate.interceptors.response.use(
//       (response) => response,
//       // function (response) {
//       //   if (response?.data?.mac !== undefined) {
//       //     response.data = new Security().decrypt(response.data);
//       //   }
//       //   return response;
//       // },
//       async (error) => {
//         const prevRequest = error?.config;
//         if (error?.response?.status === 403 && path !== "/dashboard") {
//           route.push("/permission_denied")
//         } else if (error?.response?.status === 401) {
//           removeAdminData();
//           window.location.reload();
//         }
//         return Promise.reject(error);
//       }
//     );

//     return () => {
//       axiosPrivate.interceptors.request.eject(requestIntercept);
//       axiosPrivate.interceptors.response.eject(responseIntercept);
//     };
//   }, [accessToken, refreshToken, isAuthenticated, path]);

//   return axiosPrivate;
// };

// export default useAxiosPrivate;
"use client";
import { authStore } from "@/context/AuthProvider";
import { useEffect } from "react";
import { axiosPrivate } from "./axios";
import { usePathname, useRouter } from "next/navigation";

const useAxiosPrivate = () => {
  const path = usePathname();
  const { isAuthenticated, removeAdminData, accessToken } = authStore();
  const route = useRouter();
  useEffect(() => {
    const requestIntercept = axiosPrivate.interceptors.request.use(
      (config) => {
        if (isAuthenticated && accessToken) {
          config.headers["Authorization"] = `Bearer ${accessToken}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    const responseIntercept = axiosPrivate.interceptors.response.use(
      (response) => response,
      async (error) => {
        const prevRequest = error?.config;

        if (error?.response?.status === 401) {
          removeAdminData();
          window.location.reload();
        } else if (error?.response?.status === 403 && path !== "/dashboard") {
          route.push("/permission_denied");
        }

        return Promise.reject(error);
      }
    );

    return () => {
      axiosPrivate.interceptors.request.eject(requestIntercept);
      axiosPrivate.interceptors.response.eject(responseIntercept);
    };
  }, [accessToken, isAuthenticated, path]);

  return axiosPrivate;
};

export default useAxiosPrivate;
