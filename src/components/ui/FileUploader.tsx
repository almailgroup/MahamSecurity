import { FC, useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { IconUpload } from '../icons/Upload';

interface FileUploaderProps {
    onChange: (files: File[]) => void;
    selectedFiles?: (File | { file: File })[];   // Changed to plural to handle multiple files
    multiple?: boolean;             // New prop to enable multiple file selection
    accept?: string | any;                // Optional prop to specify accepted file types
    maxFiles?: number;              // Optional prop to limit number of files
}

const FileUploader: FC<FileUploaderProps> = ({
    onChange,
    selectedFiles,
    multiple = false,
    accept,
    maxFiles
}) => {
    const onDrop = useCallback((acceptedFiles: File[]) => {
        if (acceptedFiles.length > 0) {
            onChange(acceptedFiles);
        }
    }, [onChange]);

    const { getRootProps, getInputProps } = useDropzone({
        onDrop,
        multiple,
        accept,
        maxFiles
    });

    // Helper text based on whether files are selected
    const getHelperText = () => {
        if (selectedFiles && selectedFiles.length > 0) {
            if (multiple) {
                return `${selectedFiles.length} file selected`;
            }
            return "File Supported PNG, JPG";
        }
        return multiple ? "Select files" : "Select Image";
    };

    return (
        <div {...getRootProps()} className="flex items-center justify-center h-[160px] bg-background border-border border border-dashed rounded-lg cursor-pointer hover:bg-gray-50 transition-colors">
            <input {...getInputProps()} />
            <div className="flex items-center flex-col justify-center gap-2">
                <div className="">
                    <IconUpload className="w-8 h-8" />
                </div>
                <p className="text-xs font-medium text-center">
                    {getHelperText()}
                </p>
                {multiple && maxFiles && (
                    <p className="text-xs text-gray-500">
                        Max {maxFiles} file
                    </p>
                )}
            </div>
        </div>
    );
};

export default FileUploader;