import React from 'react';
import Link from "next/link";

interface CommonErrorPageProps {
  error: string;
  message?: string;
  src?: string;
}

const CommonErrorPage: React.FC<CommonErrorPageProps> = ({
  error,
  message
}) => {
  // Create an emoji based on the error type
  const getEmoji = () => {
    return (
      <div className="w-20 h-20 mb-8 rounded-full bg-red-100 flex items-center justify-center">
        <span className="text-red-500 text-4xl">
          {error === "404" ? "😕" : "😔"}
        </span>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full text-center">
        {/* Emoji Container */}
        <div className="flex justify-center">
          {getEmoji()}
        </div>

        {/* Error Number */}
        <h1 className="text-red-500 text-[150px] font-bold leading-tight">
          {error}
        </h1>

        {/* Error Message */}
        <p className="text-gray-600 text-lg mb-8 max-w-sm mx-auto">
          {message}
        </p>

        {/* Back Button */}
        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center px-8 py-3 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors duration-200 text-base font-medium"
        >
          GO Back
        </Link>
      </div>
    </div>
  );
};

export default CommonErrorPage;