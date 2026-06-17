import { uploadS3File } from "@/helpers/uploadImageHelper";

const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

export interface IncidentReportFormDocumentItem {
    name: string;
    size?: number;
    type?: string;
    path: string;
    url?: string;
    fileUrl?: string;
    _id?: string;
    file?: File;
    thumbnail?: string | null;
}

export const ALLOWED_INCIDENT_REPORT_DOCUMENT_TYPES = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "application/pdf",
];

export const MAX_INCIDENT_REPORT_DOCUMENTS = 5;
export const MAX_INCIDENT_REPORT_FILE_SIZE = 5 * 1024 * 1024;

export const toRelativeDocumentPath = (value?: string | null): string => {
    if (!value) {
        return "";
    }

    if (value.startsWith("http")) {
        return value.replace(`${BASE_URL}/`, "");
    }

    return value;
};

export const formatIncidentReportEditDocuments = (
    documents: unknown[]
): IncidentReportFormDocumentItem[] => {
    return documents.map((doc: any) => {
        if (typeof doc === "string") {
            const relativePath = toRelativeDocumentPath(doc);
            return {
                path: `${BASE_URL}/${relativePath}`,
                name: doc.split("/").pop() || doc,
                url: relativePath,
            };
        }

        const fileKey = doc.fileUrl || doc.url || doc.path || "";
        const relativePath = toRelativeDocumentPath(fileKey);
        const thumbnailKey = doc.thumbnail ? toRelativeDocumentPath(doc.thumbnail) : null;

        return {
            path: fileKey.startsWith("http") ? fileKey : `${BASE_URL}/${relativePath}`,
            name: doc.name,
            _id: doc._id,
            url: relativePath,
            type: doc.type || doc.fileType,
            size: doc.size || doc.fileSize,
            thumbnail: thumbnailKey
                ? doc.thumbnail?.startsWith("http")
                    ? doc.thumbnail
                    : `${BASE_URL}/${thumbnailKey}`
                : null,
        };
    });
};

export const createIncidentReportDocumentPreviewItems = (files: File[]): IncidentReportFormDocumentItem[] =>
    files.map((file) => ({
        file,
        name: file.name,
        size: file.size,
        type: file.type,
        path: URL.createObjectURL(file),
        thumbnail: null,
    }));

export const buildIncidentReportDocumentPayload = async (
    documents: IncidentReportFormDocumentItem[],
    t: (key: string) => string
): Promise<{ combinedDocuments: Array<Record<string, unknown>>; error?: string }> => {
    const newFiles = documents.filter((item) => item.file && item.file instanceof File);
    const existingFiles = documents.filter(
        (item) => (!item.file || !(item.file instanceof File)) && item._id
    );
    const filesToUpload = newFiles.map((item) => item.file as File);

    let uploadedFileObjects: Array<Record<string, unknown>> = [];

    if (filesToUpload.length > 0) {
        try {
            const uploadedFiles = await uploadS3File(filesToUpload, "document");
            const uploadedArray = Array.isArray(uploadedFiles) ? uploadedFiles : [uploadedFiles];

            uploadedFileObjects = uploadedArray.map((uploaded: { path: string; thumbnail?: string | null }, index) => ({
                name: filesToUpload[index].name,
                size: filesToUpload[index].size,
                type: filesToUpload[index].type,
                path: uploaded.path,
                thumbnail: uploaded.thumbnail || null,
            }));
        } catch (uploadError: any) {
            return {
                combinedDocuments: [],
                error: uploadError.message || t("common.failed_to_upload"),
            };
        }
    }

    const formattedExistingFiles = existingFiles.map((file) => ({
        name: file.name,
        size: file.size,
        type: file.type,
        path: toRelativeDocumentPath(file.url || file.fileUrl || file.path),
        thumbnail: file.thumbnail ? toRelativeDocumentPath(file.thumbnail) : null,
        _id: file._id,
    }));

    return {
        combinedDocuments: [...formattedExistingFiles, ...uploadedFileObjects],
    };
};
