const express = require("express");
const { verifyAdmin } = require("../../middlewares/adminAuth");
const { tenantMiddleware } = require("../../middlewares/tenantMiddleware");
const { 
    createAnnouncement, 
    getAnnouncements, 
    updateAnnouncement, 
    deleteAnnouncement 
} = require("../../controllers/admin/announcementController");

const router = express.Router();

// Admin routes
router.post("/announcements", verifyAdmin, tenantMiddleware, createAnnouncement);
router.post("/get-announcements", verifyAdmin, tenantMiddleware, getAnnouncements);
router.put("/announcements/:id", verifyAdmin, tenantMiddleware, updateAnnouncement);
router.delete("/announcements/:id", verifyAdmin, tenantMiddleware, deleteAnnouncement);

module.exports = router;
