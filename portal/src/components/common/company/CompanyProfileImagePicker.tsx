"use client";

import { memo, useRef, useState } from "react";
import { Camera, Loader, X } from "lucide-react";
import { validateGuardProfileImageFile } from "@/components/common/guard/guardProfileImageValidation";

type Props = {
   existingImageUrl?: string | null;
   t: (key: string) => string;
   onFileChange: (file: File | null, meta: { removed: boolean }) => void;
   onBeforeFileDialogOpen?: () => void;
};

/** Downscale for the 128px circle so large photos don't wait on full-resolution decode. */
async function buildRoundPreviewUrl(file: File): Promise<string> {
   try {
      if (typeof createImageBitmap === "function") {
         const bitmap = await createImageBitmap(file, {
            resizeWidth: 256,
            resizeQuality: "low",
         } as ImageBitmapOptions);

         const canvas = document.createElement("canvas");
         canvas.width = bitmap.width;
         canvas.height = bitmap.height;
         const ctx = canvas.getContext("2d", { alpha: false });
         if (!ctx) {
            bitmap.close();
            return URL.createObjectURL(file);
         }

         ctx.drawImage(bitmap, 0, 0);
         bitmap.close();

         const blob = await new Promise<Blob | null>((resolve) => {
            canvas.toBlob(resolve, "image/jpeg", 0.7);
         });

         if (blob) {
            return URL.createObjectURL(blob);
         }
      }
   } catch {
      // fall through
   }

   return URL.createObjectURL(file);
}

const CompanyProfileImagePicker = memo(function CompanyProfileImagePicker({
   existingImageUrl,
   t,
   onFileChange,
   onBeforeFileDialogOpen,
}: Props) {
   const [profileImagePreview, setProfileImagePreview] = useState<string | null>(existingImageUrl ?? null);
   const [isPreparingPreview, setIsPreparingPreview] = useState(false);
   const [profileImageError, setProfileImageError] = useState("");
   const localBlobUrlRef = useRef<string | null>(null);
   const previewRequestIdRef = useRef(0);

   const revokeLocalBlob = () => {
      if (localBlobUrlRef.current) {
         URL.revokeObjectURL(localBlobUrlRef.current);
         localBlobUrlRef.current = null;
      }
   };

   const handleProfileImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      onBeforeFileDialogOpen?.();
      const file = e.target.files?.[0];
      if (!file) {
         return;
      }

      const validationError = validateGuardProfileImageFile(file, t);
      if (validationError) {
         setProfileImageError(validationError);
         onFileChange(null, { removed: false });
         e.target.value = "";
         return;
      }

      // Keep original file for S3 upload on submit
      onFileChange(file, { removed: false });
      setProfileImageError("");
      setIsPreparingPreview(true);

      const requestId = ++previewRequestIdRef.current;

      void (async () => {
         const previewUrl = await buildRoundPreviewUrl(file);
         if (previewRequestIdRef.current !== requestId) {
            URL.revokeObjectURL(previewUrl);
            return;
         }

         revokeLocalBlob();
         localBlobUrlRef.current = previewUrl;
         setProfileImagePreview(previewUrl);
         setIsPreparingPreview(false);
      })();
   };

   const handleClearProfileImage = () => {
      previewRequestIdRef.current += 1;
      setIsPreparingPreview(false);
      revokeLocalBlob();
      setProfileImagePreview(null);
      setProfileImageError("");
      onFileChange(null, { removed: true });
      const fileInput = document.getElementById("company-profile-upload") as HTMLInputElement | null;
      if (fileInput) fileInput.value = "";
   };

   return (
      <>
         <div className="flex justify-center mb-2">
            <div className="w-32 h-32 relative">
               <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center border-2 border-gray-200 bg-gray-100">
                  {isPreparingPreview ? (
                     <Loader className="w-8 h-8 text-gray-400 animate-spin" />
                  ) : profileImagePreview ? (
                     // eslint-disable-next-line @next/next/no-img-element
                     <img
                        src={profileImagePreview}
                        alt={t("company_module.profile_image")}
                        className="w-full h-full object-cover object-center"
                     />
                  ) : (
                     <div className="flex items-center justify-center text-gray-400 w-full h-full">
                        <Camera className="w-8 h-8" />
                     </div>
                  )}
               </div>
               <div>
                  <label
                     htmlFor="company-profile-upload"
                     className="absolute cursor-pointer -bottom-0 end-1.5 w-8 h-8 rounded-full border-border bg-primary flex items-center justify-center border shadow-sm"
                     onClick={() => onBeforeFileDialogOpen?.()}
                  >
                     <Camera className="text-white w-4" />
                  </label>
                  <input
                     className="hidden"
                     type="file"
                     id="company-profile-upload"
                     accept="image/*"
                     onChange={handleProfileImageChange}
                  />
                  {(profileImagePreview || isPreparingPreview) && (
                     <button
                        type="button"
                        onClick={handleClearProfileImage}
                        className="absolute -top-0 -start-0 w-8 h-8 rounded-full bg-red-500 text-white flex items-center justify-center hover:bg-red-600 shadow-sm border border-white"
                     >
                        <X className="w-4 h-4" />
                     </button>
                  )}
               </div>
            </div>
         </div>
         {profileImageError ? (
            <p className="mt-2 text-red-500 text-sm text-center">{profileImageError}</p>
         ) : null}
      </>
   );
});

export default CompanyProfileImagePicker;
