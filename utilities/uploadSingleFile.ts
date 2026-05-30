import multer from 'multer';
import fs from 'fs';
import { mkdirp } from 'mkdirp';

const getDir = () => {
    let year = new Date().getFullYear();
    let month = new Date().getMonth();
    let day = new Date().getDay();
    return `./public/uploads/${year}/${month}/${day}`
}

var storage = multer.diskStorage({
    destination: function (req, file, cb) {

        let dir = getDir();
        mkdirp(dir).then(err => {
            if (err) console.log(err)
            cb(null, dir)
        })

    },
    filename: function (req, file, cb) {
        let filePath = getDir() + '/' + file.originalname.replace(/\s+/g, '-');
        if (!fs.existsSync(filePath))
            cb(null, file.originalname.replace(/\s+/g, '-'))
        else
            cb(null, Date.now() + '-' + file.originalname.replace(/\s+/g, '-'));
    }
})

var uploadImage = multer({
    storage: storage,
    limits: {
        // 5 meg
        fileSize: 1024 * 1024 * 5
    }
})


export default uploadImage;