import React, { useState, useEffect } from "react";
import CopyInput from '@/components/ui/CopyInput';
import { Google2faDataprops } from './GoogleAuthentication';
import { Loader } from "lucide-react";
import Image from "next/image"

interface StepSecondProps {
  google2faData: Google2faDataprops;
}

const StepSecond = ({ google2faData }: StepSecondProps) => {
  const [pageLoading, setPageLoading] = useState(true);
  const [imageLoading, setImageLoading] = useState(true);
  const [imageLoaded, setImageLoaded] = useState(false);

  // Handle initial page load
  useEffect(() => {
    const timer = setTimeout(() => {
      setPageLoading(false);
    }, 100); // Add a small delay to ensure smooth transition

    return () => clearTimeout(timer);
  }, []);

  // Reset states when google2faData changes
  useEffect(() => {
    setImageLoading(true);
    setImageLoaded(false);
  }, [google2faData]);

  const handleImageLoad = () => {
    setImageLoading(false);
    setImageLoaded(true);
  };

  const handleImageError = () => {
    setImageLoading(false);
    setImageLoaded(false);
  };

  // Show loader if either page is loading or image is loading
  const showLoader = pageLoading || (imageLoading && !imageLoaded);

  return (
    <div className="flex flex-col items-center gap-4 max-w-[320px] mx-auto text-center px-4">
      <p className="md:text-base text-sm font-400 text-muted">
        Scan this QR code in the Google Authenticator App
      </p>

      <div className="relative md:max-w-[280px] max-w-[200px] aspect-square flex justify-center items-center">
        {/* Loader */}
        {showLoader && (
          <div className="absolute inset-0 flex items-center justify-center">
            <Loader className="w-6 h-6 animate-spin text-muted" />
          </div>
        )}
        {/* Image */}
        <Image
          width={180}
          height={180}
          src={google2faData?.data_url}
          onLoad={handleImageLoad}
          onError={handleImageError}
          className={`transition-opacity duration-300 ${showLoader ? "opacity-0" : "opacity-100"}`}
          alt="QR Code"
        />
      </div>

      <p className="md:text-base text-sm font-400 text-muted pb-5">
        If you are unable to scan the QR code, please enter this code manually into the app.
      </p>
      <CopyInput google2faData={google2faData} />
    </div>
  );
};

export default StepSecond;