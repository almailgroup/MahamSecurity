import React from "react";
import CommonErrorPage from "./Common/CommonErrorPage";

const Error403Container = () => {
  return (
    <CommonErrorPage 
      error="403" 
      message="You do not have the required permissions to access this module."
    />
  );
};

export default Error403Container;