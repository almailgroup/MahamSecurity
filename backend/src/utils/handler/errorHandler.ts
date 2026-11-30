import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

const prepareErrorResponse = (error: string, data?: any) => ({ error, data });

const uncaughtExceptionHandler = (error: any, origin: any) => {
    console.log("----- Uncaught exception -----");
    console.log(error);
    console.log("----- Exception origin -----");
    console.log(origin);
};

const unhandledRejectionHandler = (reason: any, promise: any) => {
    console.log("----- Unhandled Rejection at -----");
    console.log(promise);
    console.log("----- Reason -----");
    console.log(reason);
};

let zodValidationErrorHandler = (error: any, res: Response) => {
    return res.status(422).json({
        error: error.errors.reduce((acc: Record<string, string>, err: any) => {
            const path = err.path.join(".");
            acc[path] = err.message;
            return acc;
        }, {}),
    });
};

const commonErrorHandlers = (error: any, res: Response) => {
    console.error("Error:", error);
    const status = error?.statusCode || 409;
    return res.status(status).json(prepareErrorResponse(error.message));
};

const errorHandler = (error: any, req: Request, res: Response, next: NextFunction) => {
    // Handle Zod validation errors
    if (error instanceof ZodError) return zodValidationErrorHandler(error, res);
    // Thrown errors
    if (error instanceof Error) return commonErrorHandlers(error, res);
};

export const throwError = (message: string, statusCode?: number, data?: any) => {
    if (!statusCode) statusCode = 500;
    const error = new Error(message);
    (error as any).statusCode = statusCode;
    (error as any).data = data;

    throw error;
};

export const use = (fn: any) => (req: Request, res: Response, next: any) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

export default { uncaughtExceptionHandler, unhandledRejectionHandler, errorHandler };
