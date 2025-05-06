// "use client";
// import React, { useEffect, useState } from "react";
// import permissionProvider from "@/context/PermissionProvider";
// import Home from "@/components/pages/dashboard/dashboard-form";

// export default function DashboardClient() {
//   const { admin, permissions } = permissionProvider();
//   const [hideShow, setHideShow] = useState(true);

//   useEffect(() => {
//     if (admin == 1 && !permissions.includes("dashboard_view")) {
//       setHideShow(false);
//     }
//   }, [admin, permissions]);

//   return <>{hideShow ? <Home /> : null}</>;
// }
