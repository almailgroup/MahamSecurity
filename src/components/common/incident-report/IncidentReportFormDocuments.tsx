"use client";

import { useState } from "react";
import Image from "next/image";
import { Download, Loader2, X } from "lucide-react";
import IconPdf from "@/components/icons/IconPdf";

const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

export interface IncidentReportFormDocument {
    name: string;
    path: string;
    _id?: string;
    url?: string;
    fileUrl?: string;
    type?: string;
    file?: File;
}

interface IncidentReportFormDocumentsProps {
    documents: IncidentReportFormDocument[];
    onRemove: (index: number) => void;
    t: (key: string) => string;
}

const isPDF = (file: IncidentReportFormDocument) => {
    const fileName = file?.name || file?.path || "";
    return file?.type === "application/pdf" || fileName.toLowerCase().endsWith(".pdf");
};

const IncidentReportFormDocuments = ({ documents, onRemove, t }: IncidentReportFormDocumentsProps) => {
    const [downloadingIndex, setDownloadingIndex] = useState<number | null>(null);

    const handleDownload = async (file: IncidentReportFormDocument, index: number) => {
        setDownloadingIndex(index);

        try {
            if (file.file instanceof File) {
                const objectUrl = URL.createObjectURL(file.file);
                const link = document.createElement("a");
                link.href = objectUrl;
                link.download = file.name;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                URL.revokeObjectURL(objectUrl);
                return;
            }

            const fileKey = file.url || file.fileUrl;
            const fullUrl = file.path?.startsWith("http")
                ? file.path
                : fileKey
                  ? `${BASE_URL}/${fileKey}`
                  : file.path;

            if (!fullUrl) return;

            const response = await fetch(fullUrl);
            if (!response.ok) {
                throw new Error("Download failed");
            }

            const blob = await response.blob();
            const objectUrl = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = objectUrl;
            link.download = file.name;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(objectUrl);
        } catch {
            const fileKey = file.url || file.fileUrl;
            const fallbackUrl = file.path?.startsWith("http")
                ? file.path
                : fileKey
                  ? `${BASE_URL}/${fileKey}`
                  : file.path;

            if (fallbackUrl) {
                window.open(fallbackUrl, "_blank", "noopener,noreferrer");
            }
        } finally {
            setDownloadingIndex(null);
        }
    };

    if (!documents.length) return null;

    return (
        <div className="flex flex-wrap p-2 gap-2">
            {documents.map((file, idx) => {
                const isDownloading = downloadingIndex === idx;

                return (
                    <div
                        key={`${file._id || file.name}-${idx}`}
                        className="relative w-24 h-24 border border-input rounded overflow-hidden"
                    >
                        {isPDF(file) ? (
                            <button
                                type="button"
                                className="w-full h-full flex items-center justify-center"
                                onClick={() => handleDownload(file, idx)}
                            >
                                <IconPdf />
                            </button>
                        ) : (
                            <Image
                                src={file.path}
                                alt={`preview-${idx}`}
                                className="object-cover"
                                fill
                                unoptimized
                            />
                        )}

                        <button
                            type="button"
                            onClick={() => handleDownload(file, idx)}
                            disabled={isDownloading}
                            className="absolute bottom-1 left-1 bg-white rounded-full p-1 shadow"
                            title={t("common.download")}
                        >
                            {isDownloading ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                            ) : (
                                <Download className="w-3.5 h-3.5 text-primary" />
                            )}
                        </button>

                        <button
                            type="button"
                            onClick={() => onRemove(idx)}
                            className="absolute top-1 right-1 bg-white rounded-full p-1 shadow"
                        >
                            <X className="w-4 h-4 text-red-600" />
                        </button>
                    </div>
                );
            })}
        </div>
    );
};

export default IncidentReportFormDocuments;
