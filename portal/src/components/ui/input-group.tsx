import React from "react";

interface ColProps {
   className?: string;
   children: React.ReactNode;
}

export const Col: React.FC<ColProps> = ({ className, children }) => {
   return <div className={`px-2 ${className}`}>{children}</div>;
};

interface InputGroupProps {
   className?: string;
   children: React.ReactNode;
}

export const InputGroup: React.FC<InputGroupProps> = ({ className, children }) => {
   return <div className={`relative flex items-center ${className}`}>{children}</div>;
};

export default { Col, InputGroup };
