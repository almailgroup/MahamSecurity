import { FC, useCallback } from "react";
import { FileRejection, useDropzone } from "react-dropzone";
import { IconUpload } from "../icons/Upload";
import { useParams } from "next/navigation";
import { useTranslation } from "@/i18n/client";

interface FileUploaderProps {
   onChange: (files: File[]) => void | any;
   onReject?: (fileRejections: FileRejection[]) => void;
   selectedFiles?: (File | { file: File } | { _id?: string; path?: string; name?: string })[];
   multiple?: boolean;
   accept?: string | any;
   maxFiles?: number;
   maxSize?: number;
   disabled?: boolean;
   className?: string;
   selectFileText?: string; // Text when no files are selected
   selectedFileText?: string; // Text when files are selected (singular)
   selectedFilesText?: string; // Text when multiple files are selected
   fileTypeText?: string; // Text about supported file types
}

const FileUploader: FC<FileUploaderProps> = ({
   onChange,
   onReject,
   selectedFiles = [],
   multiple = false,
   accept,
   maxFiles,
   maxSize,
   disabled = false,
   className = "",
   selectFileText = multiple ? "Select files" : "Select file",
   selectedFileText = "File selected",
   selectedFilesText = "files selected",
   fileTypeText = "File supported: PNG, JPG",
}) => {
   const params = useParams() as { lng: string; webUser: string };
   const { lng } = params;
   const { t } = useTranslation(lng, "validations");

   const onDrop = useCallback(
      (acceptedFiles: File[]) => {
         if (!disabled && acceptedFiles.length > 0) {
            onChange(acceptedFiles);
         }
      },
      [onChange, disabled]
   );

   const onDropRejected = useCallback(
      (fileRejections: FileRejection[]) => {
         if (!disabled && fileRejections.length > 0) {
            onReject?.(fileRejections);
         }
      },
      [onReject, disabled]
   );

   const { getRootProps, getInputProps } = useDropzone({
      onDrop,
      onDropRejected,
      multiple,
      accept,
      maxFiles,
      maxSize,
      disabled,
   });

   const getFileCount = () =>
      selectedFiles.filter((file) => {
         if (file instanceof File) return true;
         if (file && typeof file === "object" && "file" in file && file.file instanceof File) return true;
         if (file && typeof file === "object" && ("_id" in file || "path" in file)) return true;
         return false;
      }).length;

   const getHelperText = () => {
      if (disabled) return "Upload disabled";

      const fileCount = getFileCount();

      if (fileCount > 0) {
         const countLabel = fileCount === 1 ? `1 ${selectedFilesText}` : `${fileCount} ${selectedFilesText}`;
         return multiple ? countLabel : countLabel;
      }

      return selectFileText;
   };

   return (
      <div
         {...getRootProps()}
         className={`
                flex items-center justify-center h-[120px] 
                bg-transparent border-input border rounded-lg 
                focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-input transition-colors
                ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}
                ${className}
            `}
      >
         <input {...getInputProps()} />
         <div className="flex items-center flex-col justify-center gap-2">
            <div className="">
               <IconUpload className={`w-8 h-8 ${disabled ? "text-gray-400" : ""}`} />
            </div>
            <p className="text-xs font-medium text-center">{getHelperText()}</p>
            {!disabled && (
               <>
                  {multiple && maxFiles && (
                     <p className="text-xs text-gray-500">
                        {t("file.max")} {maxFiles} {t("file.file")}
                        {maxFiles !== 1 ? "s" : ""}
                     </p>
                  )}
                  {fileTypeText && <p className="text-xs text-gray-500">{fileTypeText}</p>}
               </>
            )}
         </div>
      </div>
   );
};

export default FileUploader;
