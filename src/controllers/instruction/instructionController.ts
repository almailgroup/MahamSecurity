import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { Instruction } from "../../models/instructionModel";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";

export const createInstruction = async (req: Request, res: Response) => {
  try {
    const { title, description } = req.body;
    const instruction = await Instruction.create({ title, description });
    
    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "instruction.Instruction_created",
      instruction
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export default {
  createInstruction,
};
