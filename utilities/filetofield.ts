
import type { Request, RequestHandler, Response, NextFunction } from "express";


const filetoField: RequestHandler = (req: Request, res: Response, next: NextFunction) => {
    // @ts-ignore
    if (!req.files) {
        req.body.images = undefined;
    }
    else {

    }
    next();
}




export default filetoField; 