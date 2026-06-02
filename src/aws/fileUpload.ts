"use server"

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";

type GetSignedURLParams = {
    files: Array<{
        fileType: string;
        fileSize: number;
        fileName: string;
        folderName: string;
        privateBucket?: boolean | undefined;
    }>;
};

type DeleteImageURLParams = {
    fileKey: string | any[];
    privateBucket?: boolean | undefined;
};

type DeleteImageResponse = {
    success: true | false;
};

type SignedUrlResponse =
    | {
        success: true;
        data: Array<{
            url: string;
            fileKey: string;
        }>;
    }
    | {
        success: false;
        error: string;
    };

export async function getUploadSignedURL({ files }: GetSignedURLParams): Promise<SignedUrlResponse> {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.getUploadSignedUrl, { files });
        const resData = response.data;
        console.log("getUploadSignedURL response:", resData, "ADMIN_API_URL.getUploadSignedUrl:", ADMIN_API_URL.getUploadSignedUrl);
        if (resData?.status === 2 || resData?.error) {
            return {
                success: false,
                error: resData.error || "Failed to generate upload URL.",
            };
        }
        return {
            success: true,
            data: resData.data, // ALWAYS an array
        };
    } catch (error: any) {
        return {
            success: false,
            error: error.message || "An unexpected error occurred.",
        };
    }
}

export async function deleteImageS3Bucket({ fileKey, privateBucket }: DeleteImageURLParams): Promise<DeleteImageResponse> {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.deleteS3File, { fileKey, privateBucket });
        const resData = response.data;
        return {
            success: !(resData?.status === 2 || resData?.error),
        };
    } catch (error: any) {
        return {
            success: false,
        };
    }
}