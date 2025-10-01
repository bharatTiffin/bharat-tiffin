const mongoose = require('mongoose');
// const AnnouncementSchema = require('../../models/stateSpecific/Announcement');

// Get all active announcements (Customer view)
const getCustomerAnnouncements = async (req, res) => {
    try {
        const tenantId = req.user.tenantId;
        const { Announcement } = req.models; // Use tenant-specific Delivery and User models
        // const Announcement = req.dbConnection.model("Announcement", AnnouncementSchema);

        const announcements = await Announcement.find({ 
            tenantId: new mongoose.Types.ObjectId(tenantId),
        })
        .sort({ createdAt: -1 })
        .select('title description createdAt')
        .lean();

        // Format dates for customer
        const formattedAnnouncements = announcements.map(announcement => ({
            id: announcement._id,
            title: announcement.title,
            description: announcement.description,
            date: new Date(announcement.createdAt).toLocaleDateString('en-GB', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric'
            }) // Format: 01-10-2025
        }));

        return res.status(200).json({
            success: true,
            data: formattedAnnouncements
        });
    } catch (error) {
        console.error("Error fetching customer announcements:", error);
        return res.status(500).json({ 
            success: false, 
            message: "Failed to fetch announcements" 
        });
    }
};

module.exports = {
    getCustomerAnnouncements
};
