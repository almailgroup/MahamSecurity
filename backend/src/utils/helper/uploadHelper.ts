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
import { ENV } from "../config/envConfig";
import { throwError } from "../handler/errorHandler";
import mongoose, { Types } from "mongoose";
import { Document } from "../../models/documentModel";
import { buildStoredImagePath, isS3StorageEnabled, uploadLocalFileToS3, getUploadSignedUrlHelper, deleteImageS3BucketHelper, resolveS3Location, getS3Client } from "./s3StorageHelper";
import sharp from "sharp";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { logger } from "../../utils/logger";
import redisClient from "./redisHelper";
import { createUploadOwnership, pathInsideFolder } from "./uploadOwnership";

const uploadOwnership = createUploadOwnership(redisClient);

const ffmpeg = require("fluent-ffmpeg");

const resolveMediaBinary = (envPath: string | undefined, name: "ffmpeg" | "ffprobe") => {
    const exe = process.platform === "win32" ? `${name}.exe` : name;
    const configured = (envPath || "").trim().replace(/^["']|["']$/g, "");
    const candidates = configured ? [configured] : [];
    if (configured && fs.existsSync(configured) && fs.statSync(configured).isDirectory()) {
        candidates.push(path.join(configured, exe));
    }
    for (const candidate of candidates) {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
    }
    try {
        const installer = name === "ffmpeg" ? require("@ffmpeg-installer/ffmpeg") : require("@ffprobe-installer/ffprobe");
        if (installer?.path && fs.existsSync(installer.path)) return installer.path as string;
    } catch (error) {
        logger.error(`[uploadHelper.ts] ${name} installer unavailable`, error);
    }
    return configured || exe;
};

const ffmpegPath = resolveMediaBinary(ENV.FFMPEG_PATH, "ffmpeg");
const ffprobePath = resolveMediaBinary(ENV.FFPROBE_PATH, "ffprobe");
ffmpeg.setFfmpegPath(ffmpegPath);
ffmpeg.setFfprobePath(ffprobePath);
logger.info(`[uploadHelper.ts] ffmpeg=${ffmpegPath} ffprobe=${ffprobePath}`);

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

    // Only files inside the uploads folder: a name such as "../.env" must never reach other files.
    const filePath = pathInsideFolder(path.join(__dirname, "../../..", destination), oldImage, path.resolve, path.sep);
    if (!filePath) {
        throwError("upload.invalid_file_path", StatusCodes.BAD_REQUEST);
        return "invalid";
    }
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
    complainId?: Types.ObjectId,
    noteId?: Types.ObjectId,
    newsId?: Types.ObjectId,
    incidentReportId?: Types.ObjectId,
    announcementId?: Types.ObjectId,
    policyId?: Types.ObjectId
) {
    console.log(docs,userId,type,noteId);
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
            note: noteId ?? undefined,
            news: newsId ?? undefined,
            incidentReport: incidentReportId ?? undefined,
            announcement: announcementId ?? undefined,
            policy: policyId ?? undefined,
        })
    );
    const createdDocuments = await Promise.all(documentPromises);
    console.log("createdDocuments");
    
    return createdDocuments.map((doc) => doc._id);
}

// Create guard documents with transaction session
async function createDocumentsWithSession(
    docs: any[],
    userId: Types.ObjectId,
    type: number,
    session: mongoose.ClientSession,
    taskId?: Types.ObjectId,
    complainId?: Types.ObjectId,
    noteId?: Types.ObjectId,
    newsId?: Types.ObjectId,
    incidentReportId?: Types.ObjectId,
    announcementId?: Types.ObjectId
) {
    const docIds = [];
    for (const doc of docs) {
        const newDoc = new Document({
            name: doc.name,
            fileUrl: doc.path,
            fileType: doc.type,
            fileSize: doc.size,
            thumbnail: doc.thumbnail,
            type: type,
            user: userId,
            task: taskId ?? undefined,
            complain: complainId ?? undefined,
            note: noteId ?? undefined,
            news: newsId ?? undefined,
            incidentReport: incidentReportId ?? undefined,
            announcement: announcementId ?? undefined,
        });
        await newDoc.save({ session });
        docIds.push(newDoc._id);
    }
    return docIds;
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

// remove guard documents with transaction session
export async function removeDocumentsWithSession(docIds: string[], userId: string, type: number, session: mongoose.ClientSession) {
    const documents = await Document.find({
        _id: { $in: docIds },
        user: userId,
        type: type,
        isDeleted: 0,
    });

    for (const doc of documents) {
        try {
            if (doc.fileUrl) {
                if (isS3StorageEnabled()) {
                    const { key } = resolveS3Location(doc.fileUrl);
                    if (key) {
                        await deleteImageS3BucketHelper({ fileKey: key });
                    }
                }
            }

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

    // ✅ session only on the write operation
    await Document.updateMany(
        { _id: { $in: docIds } },
        { $set: { isDeleted: 1 } },
        { session }
    );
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
                privateBucket: fPrivate,
            });
            try {
                await uploadOwnership.record(data.fileKey, String((req as any).user?._id ?? ""));
            } catch (error) {
                // The upload still works; only a later delete of this file through delete-s3-file is refused.
                console.error("Could not record the upload's owner:", (error as Error)?.message);
            }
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

        // Only files this account uploaded in the last 30 days (see uploadOwnership.ts). Others stay
        // in storage, and the reply is the same, so the apps carry on as before.
        const userId = String((req as any).user?._id ?? "");
        let kept = 0;
        const deleteIfOwn = async (key: string) => {
            if (await uploadOwnership.mayDelete(key, userId)) {
                await deleteImageS3BucketHelper({ fileKey: key, privateBucket });
            } else {
                kept += 1;
            }
        };
        const helper = async (item: any) => {
            if (typeof item === "string" && item) {
                await deleteIfOwn(item);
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
                        await deleteIfOwn(key);
                    }
                }
            }
        };

        if (Array.isArray(fileKey)) {
            await Promise.all(fileKey.map((item) => helper(item)));
        } else {
            await helper(fileKey);
        }
        if (kept > 0) {
            console.log(`delete-s3-file kept ${kept} stored file(s) this account did not upload in the last 30 days.`);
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

const IMAGE_WIDTH = 1200;
const IMAGE_HEIGHT = 1200;

/** Keep the thumbnail beside its original, inside that folder's `thumbnail` directory. */
const buildThumbnailKey = (s3Key: string) => {
    const parts = s3Key.replace(/^\/+|\/+$/g, "").split("/").filter(Boolean);
    const originalFilename = parts[parts.length - 1] || "file";
    const baseName = path.basename(originalFilename, path.extname(originalFilename));
    const thumbnailFilename = `${baseName}.webp`;
    const parent = parts.slice(0, -1).filter((part) => part !== "thumbnail").join("/");
    const thumbnailKey = parent ? `${parent}/thumbnail/${thumbnailFilename}` : `thumbnail/${thumbnailFilename}`;
    return { thumbnailKey, thumbnailFilename };
};

export const generateS3Thumbnail = async (req: Request, res: Response): Promise<void> => {
    try {
        const { s3Key } = req.body as { s3Key?: string };

        if (!s3Key) {
            logger.warn("s3Key is missing in request body");
            await prepareErrorResponse(req, res, "error.Missing_required_parameters", StatusCodes.BAD_REQUEST);
            return;
        }

        const bucketName = ENV.AWS_S3_BUCKET;
        if (!bucketName) {
            logger.error("environment variable not configured");
            await prepareErrorResponse(req, res, "error.S3_storage_not_configured", StatusCodes.INTERNAL_SERVER_ERROR);
            return;
        }

        // Original: {folder}/{ownerId}/{file}.webp
        // Thumbnail: {folder}/{ownerId}/thumbnail/{file}.webp
        const { thumbnailKey, thumbnailFilename } = buildThumbnailKey(s3Key);

        // 1️⃣ Download original file from S3
        const getObject = await getS3Client().send(
            new GetObjectCommand({
                Bucket: bucketName,
                Key: s3Key,
            })
        );

        if (!getObject.Body) {
            await prepareErrorResponse(req, res, "Failed to read file from S3", StatusCodes.INTERNAL_SERVER_ERROR);
            return;
        }

        // Convert stream → buffer
        const chunks: Buffer[] = [];
        for await (const chunk of getObject.Body as any) {
            chunks.push(chunk);
        }
        const originalBuffer = Buffer.concat(chunks);

        const isVideo = getObject.ContentType?.startsWith("video/") || /\.(mp4|mkv|mov|avi|webm)$/i.test(s3Key);
        let thumbnailBuffer: Buffer;

        if (isVideo) {
            // 2️⃣ Generate thumbnail for video. A missing ffmpeg binary must not fail the upload.
            const tempDir = path.join(process.cwd(), "uploads", "temp");
            createDirectoryIfNotExists(tempDir);

            const tempVideoPath = path.join(tempDir, `temp-${Date.now()}${path.extname(s3Key)}`);
            const tempThumbPath = path.join(tempDir, `thumb-${Date.now()}.jpg`);

            try {
                fs.writeFileSync(tempVideoPath, originalBuffer);

                await new Promise<void>((resolve, reject) => {
                    ffmpeg(tempVideoPath)
                        .seekInput(1)
                        .frames(1)
                        .output(tempThumbPath)
                        .size("320x240")
                        .on("end", () => resolve())
                        .on("error", (err: any) => reject(err))
                        .run();
                });

                const generatedJpgBuffer = fs.readFileSync(tempThumbPath);
                thumbnailBuffer = await sharp(generatedJpgBuffer)
                    .webp({ quality: 85, effort: 4 })
                    .toBuffer();
            } catch (error) {
                logger.error(`[uploadHelper.ts:generateS3Thumbnail] video thumbnail skipped`, error);
                console.error("video thumbnail skipped:", error);
                await prepareSuccessResponse(StatusCodes.OK, req, res, "Thumbnail skipped.", {
                    thumbnail: null,
                });
                return;
            } finally {
                if (fs.existsSync(tempVideoPath)) fs.unlinkSync(tempVideoPath);
                if (fs.existsSync(tempThumbPath)) fs.unlinkSync(tempThumbPath);
            }
        } else {
            const isSvg =
                getObject.ContentType === "image/svg+xml" || /\.svg$/i.test(s3Key);

            // SVG: never overwrite the original vector file — only create a raster thumbnail
            if (isSvg) {
                thumbnailBuffer = await sharp(originalBuffer)
                    .resize(300, 300, {
                        fit: "contain",
                        background: { r: 255, g: 255, b: 255, alpha: 1 },
                    })
                    .webp({
                        quality: 85,
                        smartSubsample: true,
                        effort: 4,
                    })
                    .toBuffer();
            } else {
                // 2️⃣ Normalize raster originals to one fixed size for consistent rendering
                const normalizedOriginalBuffer = await sharp(originalBuffer)
                    .rotate()
                    .resize(IMAGE_WIDTH, IMAGE_HEIGHT, {
                        fit: "cover",
                        position: "centre",
                        withoutEnlargement: false,
                    })
                    .toBuffer();

                await getS3Client().send(
                    new PutObjectCommand({
                        Bucket: bucketName,
                        Key: s3Key,
                        Body: normalizedOriginalBuffer,
                        ContentType: getObject.ContentType || "image/webp",
                        CacheControl: "public, max-age=31536000",
                    })
                );

                // Generate WEBP thumbnail (IN MEMORY)
                thumbnailBuffer = await sharp(normalizedOriginalBuffer)
                    .rotate()
                    .resize(300, 300, {
                        fit: "cover",
                        background: { r: 255, g: 255, b: 255, alpha: 1 },
                    })
                    .webp({
                        quality: 85,
                        smartSubsample: true,
                        effort: 4,
                    })
                    .toBuffer();
            }
        }

        // 3️⃣ Upload thumbnail to S3
        await getS3Client().send(
            new PutObjectCommand({
                Bucket: bucketName,
                Key: thumbnailKey,
                Body: thumbnailBuffer,
                ContentType: "image/webp",
                CacheControl: "public, max-age=31536000",
            })
        );

        const region = ENV.AWS_REGION || "us-east-1";
        const thumbnailUrl = `https://${bucketName}.s3.${region}.amazonaws.com/${thumbnailKey}`;

        await prepareSuccessResponse(StatusCodes.OK, req, res, "Thumbnail generated successfully.", {
            thumbnail: {
                filename: thumbnailFilename,
                s3Key: thumbnailKey,
                s3Url: thumbnailUrl,
            },
        });

    } catch (error: any) {
        logger.error(`[uploadHelper.ts:generateS3Thumbnail]`, error);
        console.error("S3 thumbnail error:", error);
        await prepareErrorResponse(
            req,
            res,
            error.message || "Failed to generate thumbnail",
            StatusCodes.INTERNAL_SERVER_ERROR
        );  
    }
};

export default { uploadFiles, removeFile, createDocuments, createDocumentsWithSession, removeDocuments, removeDocumentsWithSession, getUploadSignedUrl, deleteS3File, generateS3Thumbnail };

