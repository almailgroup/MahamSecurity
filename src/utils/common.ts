import { Request, Response } from "express";
import multer, { FileFilterCallback } from "multer";
import path from "path";
import md5 from 'md5'
import { existsSync, mkdirSync, unlink } from "fs";

type DestinationCallback = (error: Error | null, destination: string) => void;
type FileNameCallback = (error: Error | null, filename: string) => void;

export const commonFileStorage = (destination: any) =>
    multer.diskStorage({
        destination: (
            request: Request,
            file: any,
            callback: DestinationCallback
        ): void => {
            callback(null, destination);
        },

        filename: (req: Request, file: any, callback: FileNameCallback): void => {
            callback(
                null,
                md5(file.originalname) +
                "-" +
                Date.now() +
                path.extname(file.originalname)
            );
        },
    });

export const fileFilter = (
    request: Request,
    file: any,
    callback: FileFilterCallback
): void => {
    const allowedMimeTypes = [
        "image/png",
        "image/jpg",
        "image/jpeg",
        "image/webp",
        "image/svg+xml",
        "application/pdf",
        "application/msword", // .doc
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document", // .docx
        'application/vnd.ms-excel', // XLS
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // XLSX
        'application/vnd.ms-powerpoint', // PPT
        'application/vnd.openxmlformats-officedocument.presentationml.presentation', // PPTX
        'application/rtf', // RTF
        'text/plain', // TXT
        'text/csv', // CSV
        "video/mp4",
        "video/webm",
        "video/x-msvideo", // .avi
        "video/quicktime", // .mov
        "video/x-matroska" // .mkv
    ];

    if (allowedMimeTypes.includes(file.mimetype)) {
        callback(null, true);
    } else {
        callback(new Error("Only specific file types are allowed!"));
    }
};

// FUNCTION FOR CREATE DIRECTORY:
const createDirectoryIfNotExists = (directoryPath: any) => {
    if (!existsSync(directoryPath)) {
        mkdirSync(directoryPath, { recursive: true })
    }
}

const use = (fn: any) => (req: Request, res: Response, next: any) => {
    Promise.resolve(fn(req, res, next)).catch(next)
}

const generateCustomCode = (length: number = 6): string => {

    // Logic to generate custom code //
    /**
        * randomPart1 -> 3 characters (since Math.floor(6 / 2) = 3)
        * randomPart2 -> 3 characters (6 - 3 = 3)
        * day -> 2 characters
        * month -> 2 characters
        * total length = 10
        * Example: ABC12XYZ03
     */

    const now = new Date();
    const month = (now.getMonth() + 1).toString().padStart(2, '0');
    const day = now.getDate().toString().padStart(2, '0');
    const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let randomPart1 = '';
    let randomPart2 = '';

    const halfLength = Math.floor(length / 2);
    for (let i = 0; i < halfLength; i++) {
        const randomIndex = Math.floor(Math.random() * charset.length);
        randomPart1 += charset[randomIndex];
    }

    for (let i = 0; i < length - halfLength; i++) {
        const randomIndex = Math.floor(Math.random() * charset.length);
        randomPart2 += charset[randomIndex];
    }

    return `${randomPart1}${day}${randomPart2}${month}`;
};

export function generateRandomNumber(length: number) {

    const min = Math.pow(10, length - 1);
    const max = Math.pow(10, length) - 1;

    return Math.floor(min + Math.random() * (max - min + 1));
}


function isRemoveImageFromStorage(imagePath: string, destination: string) {
    try {
        if (existsSync(destination)) {
            unlink(destination, (err) => {
                if (err) {
                    console.error(`Error deleting file ${imagePath}: ${err}`);
                    return false;
                } else {
                    console.log("Image deleted successfully.");
                    return true;
                }
            });
            return true;
        } else {
            console.log(`Old file ${imagePath} does not exist.`);
            return false;
        }
    } catch (error) {
        console.error(`Error in isRemoveImageFromStorage: ${error}`);
        return false;
    }
}

export { createDirectoryIfNotExists, use, generateCustomCode, isRemoveImageFromStorage };