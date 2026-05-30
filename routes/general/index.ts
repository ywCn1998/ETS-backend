import express from "express";

// ---------------- controllers
import { uploadFile } from "../../controller/api/upload/fileUploaderController";

// ---------------- utils
import filetofield from "../../utilities/filetofield";
import uploadSingleFile from "../../utilities/uploadSingleFile";





const router = express.Router();

// ------- upload image
router.post("/uploadimage",
    uploadSingleFile.single('image')
    , filetofield
    , uploadFile);




export default router;