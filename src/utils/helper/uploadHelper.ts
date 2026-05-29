import { NextFunction, Request, Response } from "express";
import { writeFileSync } from "fs";
import * as fs from "fs";
import multer from "multer";
import path from "path";
import {
    commonFileStorage,
    createDirectoryIfNotExists,
    fileFilter,
    isRemoveImageFromStorage,
} from "../../utils/common";
import { prepareErrorResponse, prepareSuccessResponse } from "../handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../handler/errorHandler";
import { Types } from "mongoose";
import { Document } from "../../models/documentModel";
import { buildStoredImagePath, isS3StorageEnabled, uploadLocalFileToS3, getUploadSignedUrlHelper, deleteImageS3BucketHelper, resolveS3Location } from "./s3StorageHelper";

const ffmpeg = require("fluent-ffmpeg");
ffmpeg.setFfmpegPath(process.env.FFMPEG_PATH || "/usr/bin/ffmpeg");
ffmpeg.setFfprobePath(process.env.FFPROBE_PATH || "/usr/bin/ffprobe");

export const uploadFiles = async (req: Request, res: Response, next: NextFunction) => {
    const tempDestination = `./uploads`;
    createDirectoryIfNotExists(tempDestination);

    const upload = multer({
        storage: commonFileStorage(tempDestination),
        fileFilter,
        limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
    }).array("upload");

    upload(req, res, async (err: any) => {
        try {
            const { type, oldImage, base64Image } = req.body;

            if (!type) {
                return await prepareErrorResponse(req, res, "error.Missing_upload_type", StatusCodes.BAD_REQUEST);
            }

            const destination = `./uploads/${type}`;
            createDirectoryIfNotExists(destination);

            if (err) {
                if (err.message === "File too large") {
                    return await prepareErrorResponse(req, res, "error.File_size_too_large", StatusCodes.BAD_REQUEST);
                }
                return next(err);
            }

            // Handle base64
            if (base64Image) {
                const matches = base64Image.match(/^data:(.+);base64,(.+)$/);
                if (!matches) {
                    return await prepareErrorResponse(req, res, "error.invalid_base64_image_format", StatusCodes.BAD_REQUEST);
                }

                const [_, mimeType, base64Data] = matches;
                const allowedMimeTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
                if (!allowedMimeTypes.includes(mimeType)) {
                    return await prepareErrorResponse(req, res, "error.Unsupported_image_format", StatusCodes.BAD_REQUEST);
                }

                const buffer = Buffer.from(base64Data, "base64");
                if (buffer.length > 5 * 1024 * 1024) {
                    return await prepareErrorResponse(req, res, "error.File_size_too_large", StatusCodes.BAD_REQUEST);
                }

                const fileName = `image_${Date.now()}.${mimeType.split("/")[1]}`;
                const filePath = path.join(destination, fileName);
                writeFileSync(filePath, buffer);

                const fileDetails = await processFileData(
                    [{ filename: fileName, path: filePath, mimetype: mimeType }],
                    destination,
                    type
                );
                return await prepareSuccessResponse(StatusCodes.OK, req, res, "upload.File_uploaded", { file: fileDetails[0] });
            }

            // Handle file uploads
            const uploadedFiles: Express.Multer.File[] = req.files as Express.Multer.File[];
            if (!uploadedFiles || uploadedFiles.length === 0) {
                return await prepareErrorResponse(req, res, "error.No_files_uploaded", StatusCodes.BAD_REQUEST);
            }

            // Validate file types based on upload type
            if (type === "profile") {
                const allowedProfileTypes = ["image/png", "image/jpg", "image/jpeg", "image/webp"];
                const validFiles = uploadedFiles.filter((file) => allowedProfileTypes.includes(file.mimetype));

                if (validFiles.length !== uploadedFiles.length) {
                    return await prepareErrorResponse(
                        req,
                        res,
                        "error.Only_image_files_allowed_for_profile",
                        StatusCodes.BAD_REQUEST
                    );
                }
            }

            const processedFiles = [];
            for (const file of uploadedFiles) {
                const isVideo = /mp4|mkv|mov|avi/.test(file.mimetype);
                const isDocument = /pdf|doc|docx/.test(file.mimetype);
                const maxSize = isVideo || isDocument ? 30 * 1024 * 1024 : 5 * 1024 * 1024;

                if (file.size > maxSize) {
                    return await prepareErrorResponse(
                        req,
                        res,
                        "error.File_size_exceeds_the_maximum_limit",
                        StatusCodes.BAD_REQUEST
                    );
                }

                const ext = path.extname(file.originalname);
                const fileName = `${path.basename(file.filename, ext)}${ext}`;
                const newPath = path.join(destination, fileName);
                fs.renameSync(file.path, newPath);

                processedFiles.push({ ...file, filename: fileName, path: newPath });
            }

            if (oldImage) await handleOldImage(oldImage, destination);

            const fileDetails = await processFileData(processedFiles, destination, type);

            return await prepareSuccessResponse(StatusCodes.OK, req, res, "upload.File_uploaded", fileDetails);
        } catch (error: any) {
            console.error("Upload failed:", error);
            return await prepareErrorResponse(
                req,
                res,
                error?.message || "error.internal_server_error",
                error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
            );
        }
    });
};

// Modified function to work as an API endpoint handler
export const removeFile = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { filepath } = req.body;

        if (!filepath) {
            return await prepareErrorResponse(req, res, "error.Missing_required_parameters", StatusCodes.BAD_REQUEST);
        }

        const destination = `./uploads`;
        const result = await handleOldImage(filepath, destination);

        if (result === "deleted") {
            return await prepareSuccessResponse(StatusCodes.OK, req, res, "upload.File_removed_successfully");
        } else if (result === "not_found") {
            return await prepareSuccessResponse(StatusCodes.OK, req, res, "upload.Already_removed_successfully");
        } else {
            return await prepareErrorResponse(req, res, "error.File_deletion_failed", StatusCodes.INTERNAL_SERVER_ERROR);
        }
    } catch (error: any) {
        console.error("File removal failed:", error);
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

async function processFileData(files: any[], destination: string, type: string) {
    return Promise.all(
        files.map(async (file: any) => {
            const isVideo = /^video\/(mp4|mkv|mov|avi|webm)$/.test(file.mimetype);
            let thumbnail = null;

            if (isVideo) {
                thumbnail = await generateThumbnail(file, destination, type);
            }

            const storedPath = `${type}/${file.filename}`;

            if (isS3StorageEnabled()) {
                const localPath = file.path || path.join(destination, file.filename);
                await uploadLocalFileToS3(localPath, storedPath, file.mimetype);
            }

            return {
                name: file.originalname,
                size: file.size,
                type: file.mimetype,
                path: buildStoredImagePath(storedPath),
                thumbnail,
            };
        })
    );
}

async function generateThumbnail(file: any, destination: string, type: string) {
    try {
        const thumbnailDir = path.join(destination, "thumbnails");
        createDirectoryIfNotExists(thumbnailDir);

        const thumbnailFileName = `${path.parse(file.filename).name}_thumbnail.jpg`;
        const inputPath = path.join(destination, file.filename);
        const outputPath = path.join(thumbnailDir, thumbnailFileName);

        await new Promise<void>((resolve, reject) => {
            ffmpeg(inputPath)
                .seekInput(1)
                .frames(1)
                .output(outputPath)
                .size("320x240")
                .on("start", (cmd: any) => console.log("FFmpeg cmd:", cmd))
                .on("end", () => {
                    console.log("Thumbnail created:", outputPath);
                    resolve();
                })
                .on("error", (err: any) => {
                    console.error("FFmpeg error:", err);
                    reject(err);
                })
                .run();
        });

        return `${type}/thumbnails/${thumbnailFileName}`;
    } catch {
        return null;
    }
}

async function handleOldImage(oldImage: string, destination: string): Promise<string> {
    // Check if oldImage is a valid string
    if (!oldImage || typeof oldImage !== "string") {
        throwError("upload.invalid_file_path", StatusCodes.BAD_REQUEST);
        return "invalid";
    }

    const filePath = path.join(__dirname, `../../../${destination}/${oldImage}`);
    const isRemoved = isRemoveImageFromStorage(oldImage, filePath);

    if (isRemoved) {
        return "deleted";
    } else {
        console.log(`File ${oldImage} not found or could not be removed`);
        return "not_found";
    }
}

// Create guard documents
async function createDocuments(
    docs: any[],
    userId: Types.ObjectId,
    type: number,
    taskId?: Types.ObjectId,
    complainId?: Types.ObjectId
) {
    // console.log(docs,userId,type);
    const documentPromises = docs.map((doc) =>
        Document.create({
            name: doc.name,
            fileUrl: doc.path,
            fileType: doc.type,
            fileSize: doc.size,
            thumbnail: doc.thumbnail,
            type: type,
            user: userId,
            task: taskId ?? undefined,
            complain: complainId ?? undefined,
        })
    );
    const createdDocuments = await Promise.all(documentPromises);
    return createdDocuments.map((doc) => doc._id);
}

// Remove guard documents and delete files from S3/local storage
export async function removeDocuments(docIds: string[], userId: string, type: number) {
    const documents = await Document.find({
        _id: { $in: docIds },
        user: userId,
        type: type,
        isDeleted: 0,
    });

    for (const doc of documents) {
        try {
            // Delete main file
            if (doc.fileUrl) {
                if (isS3StorageEnabled()) {
                    const { key } = resolveS3Location(doc.fileUrl);
                    if (key) {
                        await deleteImageS3BucketHelper({ fileKey: key });
                    }
                }
                // else {
                //     const filePath = path.join(process.cwd(), "uploads", doc.fileUrl);
                //     if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
                // }
            }

            // Delete thumbnail if it exists
            if (doc.thumbnail) {
                if (isS3StorageEnabled()) {
                    const { key } = resolveS3Location(doc.thumbnail);
                    if (key) {
                        await deleteImageS3BucketHelper({ fileKey: key });
                    }
                } else {
                    const thumbPath = path.join(process.cwd(), "uploads", doc.thumbnail);
                    if (fs.existsSync(thumbPath)) fs.unlinkSync(thumbPath);
                }
            }
        } catch (err) {
            console.error(`Failed to delete S3/local file for document ${doc._id}:`, err);
        }
    }

    await Document.updateMany({ _id: { $in: docIds } }, { $set: { isDeleted: 1 } });
}

export const getUploadSignedUrl = async (req: Request, res: Response) => {
    try {
        const { files } = req.body;

        if (!files || !Array.isArray(files)) {
            return await prepareErrorResponse(req, res, "error.Missing_required_parameters", StatusCodes.BAD_REQUEST);
        }

        const results = [];
        for (const file of files) {
            const { fileType: fType, fileSize: fSize, fileName: fName, folderName: fFolder, privateBucket: fPrivate } = file;
            if (!fType || !fName) {
                return await prepareErrorResponse(req, res, "error.Missing_required_parameters", StatusCodes.BAD_REQUEST);
            }
            const data = await getUploadSignedUrlHelper({
                fileType: fType,
                fileSize: fSize,
                fileName: fName,
                folderName: fFolder,
                privateBucket: fPrivate
            });
            results.push(data);
        }
        return await prepareSuccessResponse(StatusCodes.OK, req, res, undefined, results);
    } catch (error: any) {
        console.error("Failed to generate signed URL:", error);
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export const deleteS3File = async (req: Request, res: Response) => {
    try {
        const { fileKey, privateBucket } = req.body;
        if (!fileKey) {
            return await prepareErrorResponse(req, res, "error.Missing_required_parameters", StatusCodes.BAD_REQUEST);
        }

        const helper = async (item: any) => {
            if (typeof item === "string" && item) {
                await deleteImageS3BucketHelper({ fileKey: item, privateBucket });
            } else if (typeof item === "object" && item !== null) {
                const keysToDelete = [
                    item.thumbnail,
                    item.video,
                    item.path,
                    item.fileUrl,
                    item.fileKey
                ];
                for (const key of keysToDelete) {
                    if (key && typeof key === "string") {
                        await deleteImageS3BucketHelper({ fileKey: key, privateBucket });
                    }
                }
            }
        };

        if (Array.isArray(fileKey)) {
            await Promise.all(fileKey.map((item) => helper(item)));
        } else {
            await helper(fileKey);
        }

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "upload.File_removed_successfully");
    } catch (error: any) {
        console.error("Failed to delete S3 file:", error);
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
};

export default { uploadFiles, removeFile, createDocuments, removeDocuments, getUploadSignedUrl, deleteS3File };

