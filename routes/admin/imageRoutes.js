const express = require("express");
const router = express.Router();
const upload = require("../../middlewares/mutler");
const { uploadMultiple,getAllImages,deleteImage } = require("../../controllers/admin/imageController");
const {verifyAdmin} = require("../../middlewares/adminAuth")
const {auth} = require("../../middlewares/auth")
const {tenantMiddleware} = require("../../middlewares/tenantMiddleware")

router.post("/imageUpload", auth,verifyAdmin,tenantMiddleware,upload.array("images"), uploadMultiple);
// router.get("/getImages", auth, verifyAdmin, tenantMiddleware, getAllImages);
router.get("/imageUpload/getImages", auth, verifyAdmin, tenantMiddleware, getAllImages);
router.delete("/imageUpload/deleteImage", auth, verifyAdmin, tenantMiddleware, deleteImage);

module.exports = router;