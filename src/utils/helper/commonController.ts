import { NextFunction, Request, Response } from "express";
import { writeFileSync } from "fs";
import multer from "multer";
import path from "path";
import { commonFileStorage, createDirectoryIfNotExists, fileFilter, isRemoveImageFromStorage, throwError } from "../../utils/common";
import { AppString } from "../../utils/common/AppString";
import { prepareErrorResponse, prepareSuccessResponse } from "../handler/responseHandler";
import { StatusCodes } from "http-status-codes";
const ffmpeg = require("fluent-ffmpeg");
ffmpeg.setFfmpegPath(process.env.FFMPEG_PATH);
ffmpeg.setFfprobePath(process.env.FFMPROB_PATH);

// UPLOAD IMAGE API:
const uploadFile = async (req: Request, res: Response, next: NextFunction) => {
    const { type } = req.query;

    try {
        let destination = `./uploads/${type}`;
        createDirectoryIfNotExists(destination);

        const fileSizeLimit =
            type === "support" ? 100 * 1024 * 1024 : 5 * 1024 * 1024; // 100 MB for support, 5 MB otherwise
        const fileSizeInMB = (fileSizeLimit / (1024 * 1024)).toFixed(2);

        const image_ = multer({
            storage: commonFileStorage(destination),
            fileFilter: fileFilter,
            limits: { fileSize: fileSizeLimit },
        }).single("image");

        // Check if the request contains a base64 image
        if (req.body.base64Image) {
            const { base64Image, oldImage } = req.body;

            if (oldImage) await handleOldImage(oldImage, destination);

            // Extract and validate base64 data
            const matches = base64Image.match(/^data:(.+);base64,(.+)$/);
            // if (!matches) {
            //     return res
            //         .status(400)
            //         .json(prepareErrorResponse("Invalid base64 image format"));
            // }

            const [_, mimeType, base64Data] = matches;
            const allowedMimeTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"]; // Extend as needed
            if (!allowedMimeTypes.includes(mimeType)) {
                // return res
                //     .status(400)
                //     .json(prepareErrorResponse("Unsupported image format"));
            }

            const buffer = Buffer.from(base64Data, "base64");
            if (buffer.length > fileSizeLimit) {
                // return res.status(400).json(
                //     prepareErrorResponse(
                //         `File size is too large, please upload under ${fileSizeInMB} MB`
                //     )
                // );
            }

            // Save the base64 image to the destination directory
            const fileName = `image_${Date.now()}.${mimeType.split("/")[1]}`;
            const filePath = path.join(destination, fileName);

            writeFileSync(filePath, buffer);

            const fileDetails = await processFileData(
                [{ filename: fileName, path: filePath }],
                destination,
                type as string
            );

            return res.json(
                await prepareSuccessResponse(
                    StatusCodes.OK,
                    req,
                    res,
                    AppString.uploaded("File"),
                    { file: fileDetails[0] }
                )
            );
        }

        image_(req, res, async (err: any) => {
            const { oldImage } = req.body;
            if (oldImage) await handleOldImage(oldImage, destination);
            // if (err) {
            //     if (err.message == "File too large")
            //         res.json(
            //             prepareErrorResponse(
            //                 `File size is too large please upload under ${fileSizeInMB} MB`
            //             )
            //         );
            //     res.json(prepareErrorResponse(err.message));
            // }
            // if (!req.file) {
            //     res
            //         .status(409)
            //         .json(prepareErrorResponse(AppString.failed("No files uploaded")));
            // }

            const file = req.file as Express.Multer.File;
            const fileDetails = await processFileData(
                [file],
                destination,
                type as string
            );
            return res.json(
                await prepareSuccessResponse(
                    StatusCodes.OK,
                    req,
                    res,
                    AppString.uploaded("File"),
                    { file: fileDetails[0] },
                )
            );
        });
    } catch (error) {
        next(error);
    }
};

// UPLOAD MULTI IMAGE API:
export const uploadMultipleFile = async (req: Request, res: Response) => {
    const { type } = req.query;

    let destination = `./uploads/${type}`;
    createDirectoryIfNotExists(destination);
    const image_ = multer({
        storage: commonFileStorage(destination),
        fileFilter: fileFilter,
        limits: { fileSize: 100 * 1024 * 1024 },
    }).array("files", 10);

    image_(req, res, async (err: any) => {

        try {
            handleFileUploadErrors(
                req,
                res,
                err,
                req.file as Express.Multer.File,
                "100"
            );
            const files: any = Array.isArray(req.files)
                ? req.files
                : Object.values(req.files).flat();
            // Check file sizes
            for (const file of files) {
                const isVideo = /mp4|mkv|mov|avi/.test(file.mimetype);
                const isDocument = /pdf|doc|docx/.test(file.mimetype);
                const maxSizeInBytes = isVideo || isDocument ? 30 * 1024 * 1024 : 5 * 1024 * 1024; // 30 MB for videos/Document, 5 MB for images
                if (file.size > maxSizeInBytes) {
                    // return res.status(400).json(
                    //     prepareErrorResponse(
                    //         `File size exceeds the maximum limit, please upload ${isVideo ? "videos under 30 MB" : "images under 5 MB"}`
                    //     )
                    // );
                }
            }
            const fileDetails = await processFileData(
                files,
                destination,
                type as string
            );

            return res.json(
                await prepareSuccessResponse(
                    StatusCodes.OK,
                    req,
                    res,
                    AppString.uploaded("Files"),
                    { fileDetails },

                )
            );
        } catch (error: any) {
            console.log(error)
            // return res
            //     .status(error?.statusCode)
            //     .json(prepareErrorResponse(error.message));
        }
    });
};

async function generateThumbnail(file: any, destination: string, type: string) {
    try {
        const thumbnailDir = `${destination}/thumbnails`;
        createDirectoryIfNotExists(thumbnailDir);

        const thumbnailFileName = `${path.parse(file.filename).name}_thumbnail.jpg`;
        await new Promise<void>((resolve, reject) => {
            ffmpeg(`${destination}/${file.filename}`)
                .screenshots({
                    count: 1,
                    folder: thumbnailDir,
                    filename: thumbnailFileName,
                    size: "320x240",
                })
                .on("end", resolve)
                .on("error", reject);
        });

        return `${type}/thumbnails/${thumbnailFileName}`;
    } catch (err) {
        console.error({ err });
        return false;
    }
}

async function processFileData(
    files: any[],
    destination: string,
    type: string
) {
    return Promise.all(
        files.map(async (file: any) => {
            const isVideo = /mp4|mkv|mov|avi/.test(file.mimetype);
            let thumbnail = null;

            if (isVideo) {
                thumbnail = await generateThumbnail(file, destination, type);
            }

            return {
                name: file.originalname,
                size: file.size,
                type: file.mimetype,
                path: `${type}/${file.filename}`,
                thumbnail,
            };
        })
    );
}

async function handleOldImage(
    oldImage: string,
    destination: string
): Promise<void> {
    const filePath = path.join(__dirname, `../../../${destination}/${oldImage}`);
    const isRemoved = isRemoveImageFromStorage(oldImage, filePath);

    if (!isRemoved) {
        throw throwError(AppString.something_went_wrong("Uploading Image"));
    }
}

function handleFileUploadErrors(
    req: Request,
    res: Response,
    err: any,
    file: Express.Multer.File | undefined,
    fileSizeInMB: string
) {
    if (err) {
        if (err.message == "File too large") throwError(`File size is too large please upload under ${fileSizeInMB} MB`, 409);
        throwError(err.message, 409)
    }

    if (!req.files || !Array.isArray(req.files) || req.files.length === 0) {
        // return res
        //     .status(409)
        //     .json(prepareErrorResponse(AppString.failed("No files uploaded")));
    }
}

export default { uploadFile, uploadMultipleFile }