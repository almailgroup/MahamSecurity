import React from "react";
import CommonErrorPage from "./Common/CommonErrorPage";

const Error404Container = () => {
  return (
    <CommonErrorPage 
      error="404" 
      message="Page Not found"
    />
  );
};

export default Error404Container;