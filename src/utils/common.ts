import { Request, Response } from "express";


// ERROR HANDLER MIDDLEWARE:
const throwError = (message: string, statusCode?: number,data?:any) => {
    if (!statusCode) statusCode = 500
    const error = new Error(message);
    (error as any).statusCode = statusCode;
    (error as any).data = data;

    throw error;
};

function throwAdminError(errorObject: object, statusCode: number, res: Response) {
    return res.status(statusCode).json({ error: errorObject });
}

const use = (fn: any) => (req: Request, res: Response, next: any) => {
    Promise.resolve(fn(req, res, next)).catch(next)
}

const generateCustomCode = (length: number = 6): string => {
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

export function generateRandomNumber(length:number) {
      
        const min = Math.pow(10, length - 1);
        const max = Math.pow(10, length) - 1; 
        
        return Math.floor(min + Math.random() * (max - min + 1));
      }


export {  throwError, use, generateCustomCode, throwAdminError };