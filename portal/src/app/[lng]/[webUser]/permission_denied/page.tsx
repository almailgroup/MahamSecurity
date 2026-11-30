"use client";

import PermissionDenied from "@/components/common/PermissionDenied";
import React from "react";

const page = () => {
  return (
    <div className="flex items-center justify-center h-screen w-full">
      <PermissionDenied />
    </div>
  );
};

export default page;
