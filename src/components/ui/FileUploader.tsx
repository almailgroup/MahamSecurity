import { FC, useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { IconUpload } from '../icons/Upload';

interface FileUploaderProps {
    onChange: (files: File[]) => void;
    selectedFile?: string | null; 
}

const FileUploader: FC<FileUploaderProps> = ({ onChange, selectedFile }) => {
    const onDrop = useCallback((acceptedFiles: File[]) => {
        if (acceptedFiles.length > 0) {
            onChange(acceptedFiles);
        }
    }, [onChange]);

    const { getRootProps, getInputProps } = useDropzone({ onDrop });

    return (
        <div {...getRootProps()} className="flex items-center justify-center h-[160px] bg-background border-border border border-dashed rounded-lg">
            <input {...getInputProps()} />
            <div className="flex items-center flex-col justify-center gap-2">
                <div className="">
                    <IconUpload className="w-8 h-8" />
                </div>
                {/* Conditionally show "Select Image" if no file is chosen */}
                <p className="text-xs font-medium">
                    {selectedFile ? "File Supported PNG, JPG" : "Select Image"}
                </p>
            </div>
        </div>
    );
};

export default FileUploader;
