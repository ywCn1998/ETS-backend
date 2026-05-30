import type { NextFunction, Request, Response } from "express";
import { StatusCodes } from "http-status-codes";

interface IResponse {
  error?: string[];
  data?: any;
  status: number;
}

export const ApiResponse = (data: IResponse, response: Response) => {
  return response.status(data.status).send(data);
};

export const ApiErrorResponse = (data: Omit<IResponse, "status">, response: Response) => {
  return response.status(400).send(data);
};
