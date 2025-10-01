// const mongoose = require('mongoose');

// // Create announcement
// const createAnnouncement = async (req, res) => {
//     try {
//         const { title, description } = req.body;
//         const tenantId = req.user.tenantId;

//         if (!title || !description) {
//             return res.status(400).json({ 
//                 success: false, 
//                 message: "Title and description are required" 
//             });
//         }

//         const { Announcement } = req.models;

//         const newAnnouncement = new Announcement({
//             tenantId: new mongoose.Types.ObjectId(tenantId),
//             title,
//             description,
//             isActive: true
//         });

//         await newAnnouncement.save();

//         return res.status(201).json({
//             success: true,
//             message: "Announcement created successfully",
//             data: newAnnouncement
//         });
//     } catch (error) {
//         console.error("Error creating announcement:", error);
//         return res.status(500).json({ 
//             success: false, 
//             message: "Failed to create announcement" 
//         });
//     }
// };

// // Get all announcements (Admin view - shows ALL)
// const getAnnouncements = async (req, res) => {
//     try {
//         console.log("getAnnouncements!");
//         const tenantId = req.user.tenantId;
//         const { Announcement } = req.models;

//         const announcements = await Announcement.find({ 
//             tenantId: new mongoose.Types.ObjectId(tenantId) 
//         })
//         .sort({ createdAt: -1 })
//         .select('title description isActive createdAt updatedAt');

//         return res.status(200).json({
//             success: true,
//             data: announcements
//         });
//     } catch (error) {
//         console.error("Error fetching announcements:", error);
//         return res.status(500).json({ 
//             success: false, 
//             message: "Failed to fetch announcements" 
//         });
//     }
// };

// // Update announcement
// const updateAnnouncement = async (req, res) => {
//     try {
//         const { id } = req.params;
//         const { title, description, isActive } = req.body;
//         const tenantId = req.user.tenantId;

//         const { Announcement } = req.models;

//         const updatedAnnouncement = await Announcement.findOneAndUpdate(
//             { 
//                 _id: new mongoose.Types.ObjectId(id), 
//                 tenantId: new mongoose.Types.ObjectId(tenantId) 
//             },
//             { 
//                 ...(title && { title }),
//                 ...(description && { description }),
//                 ...(typeof isActive === 'boolean' && { isActive })
//             },
//             { new: true }
//         );

//         if (!updatedAnnouncement) {
//             return res.status(404).json({ 
//                 success: false, 
//                 message: "Announcement not found" 
//             });
//         }

//         return res.status(200).json({
//             success: true,
//             message: "Announcement updated successfully",
//             data: updatedAnnouncement
//         });
//     } catch (error) {
//         console.error("Error updating announcement:", error);
//         return res.status(500).json({ 
//             success: false, 
//             message: "Failed to update announcement" 
//         });
//     }
// };

// // Delete announcement - PERMANENTLY DELETES
// const deleteAnnouncement = async (req, res) => {
//     try {
//         const { id } = req.params;
//         const tenantId = req.user.tenantId;

//         const { Announcement } = req.models;

//         const deletedAnnouncement = await Announcement.findOneAndDelete({
//             _id: new mongoose.Types.ObjectId(id),
//             tenantId: new mongoose.Types.ObjectId(tenantId)
//         });

//         if (!deletedAnnouncement) {
//             return res.status(404).json({ 
//                 success: false, 
//                 message: "Announcement not found" 
//             });
//         }

//         return res.status(200).json({
//             success: true,
//             message: "Announcement deleted permanently"
//         });
//     } catch (error) {
//         console.error("Error deleting announcement:", error);
//         return res.status(500).json({ 
//             success: false, 
//             message: "Failed to delete announcement" 
//         });
//     }
// };

// module.exports = {
//     createAnnouncement,
//     getAnnouncements,
//     updateAnnouncement,
//     deleteAnnouncement
// };


const mongoose = require('mongoose');
const admin = require('../../index');
const { Expo } = require('expo-server-sdk');
require('dotenv').config();
const expo = new Expo({ accessToken: process.env.EXPO_ACCESS_TOKEN });

// Helper function to send notifications to all users
const sendNotificationToAllUsers = async (tenantId, title, description, User) => {
    try {
        // Get all users with the same tenantId who have push tokens
        const users = await User.find({
            tenantId: new mongoose.Types.ObjectId(tenantId),
            fcmToken: { $exists: true, $ne: null, $ne: '' }
        }).select('_id name fcmToken');

        console.log(`Found ${users.length} users with push tokens for tenant ${tenantId}`);

        if (users.length === 0) {
            console.log('No users with push tokens found');
            return;
        }

        // Separate Expo and FCM tokens
        const expoTokens = [];
        const fcmTokens = [];

        users.forEach(user => {
            const pushToken = user.fcmToken;
            if (pushToken.startsWith('ExponentPushToken')) {
                if (Expo.isExpoPushToken(pushToken)) {
                    expoTokens.push({ token: pushToken, userId: user._id, name: user.name });
                } else {
                    console.warn(`Invalid Expo token for user ${user.name}`);
                }
            } else {
                fcmTokens.push({ token: pushToken, userId: user._id, name: user.name });
            }
        });

        console.log(`Expo tokens: ${expoTokens.length}, FCM tokens: ${fcmTokens.length}`);

        // Send Expo notifications
        if (expoTokens.length > 0) {
            const expoMessages = expoTokens.map(({ token, userId }) => ({
                to: token,
                sound: 'default',
                title: '📢 New Announcement',
                body: title,
                data: { 
                    userId: userId.toString(), 
                    tenantId: tenantId.toString(),
                    type: 'announcement',
                    announcementTitle: title,
                    announcementDescription: description
                }
            }));

            try {
                // Send in chunks to avoid rate limits
                const chunks = expo.chunkPushNotifications(expoMessages);
                for (const chunk of chunks) {
                    try {
                        const tickets = await expo.sendPushNotificationsAsync(chunk);
                        console.log('Expo notifications sent:', tickets.length);
                    } catch (error) {
                        console.error('Error sending Expo chunk:', error);
                        // Continue with next chunk even if one fails
                    }
                }
            } catch (error) {
                console.error('Expo notification error:', error);
            }
        }

        // Send FCM notifications
        if (fcmTokens.length > 0) {
            for (const { token, userId, name } of fcmTokens) {
                const fcmMessage = {
                    notification: {
                        title: '📢 New Announcement',
                        body: title
                    },
                    data: { 
                        userId: userId.toString(), 
                        tenantId: tenantId.toString(),
                        type: 'announcement',
                        announcementTitle: title,
                        announcementDescription: description
                    },
                    token: token
                };

                try {
                    const fcmResponse = await admin.messaging().send(fcmMessage);
                    console.log(`FCM notification sent to ${name}:`, fcmResponse);
                } catch (fcmError) {
                    console.error(`FCM notification error for ${name}:`, fcmError);
                    // Continue with next user even if one fails
                }
            }
        }

        console.log('All notifications sent successfully');
    } catch (error) {
        console.error('Error in sendNotificationToAllUsers:', error);
        // Don't throw error, just log it so the announcement creation/update still succeeds
    }
};

// Create announcement
const createAnnouncement = async (req, res) => {
    try {
        const { title, description } = req.body;
        const tenantId = req.user.tenantId;

        if (!title || !description) {
            return res.status(400).json({ 
                success: false, 
                message: "Title and description are required" 
            });
        }

        const { Announcement, User } = req.models;

        const newAnnouncement = new Announcement({
            tenantId: new mongoose.Types.ObjectId(tenantId),
            title,
            description,
            isActive: true
        });

        await newAnnouncement.save();

        // Send notifications to all users (non-blocking)
        sendNotificationToAllUsers(tenantId, title, description, User)
            .catch(err => console.error('Notification error:', err));

        return res.status(201).json({
            success: true,
            message: "Announcement created successfully",
            data: newAnnouncement
        });
    } catch (error) {
        console.error("Error creating announcement:", error);
        return res.status(500).json({ 
            success: false, 
            message: "Failed to create announcement" 
        });
    }
};

// Get all announcements (Admin view - shows ALL)
const getAnnouncements = async (req, res) => {
    try {
        console.log("getAnnouncements!");
        const tenantId = req.user.tenantId;
        const { Announcement } = req.models;

        const announcements = await Announcement.find({ 
            tenantId: new mongoose.Types.ObjectId(tenantId) 
        })
        .sort({ createdAt: -1 })
        .select('title description isActive createdAt updatedAt');

        return res.status(200).json({
            success: true,
            data: announcements
        });
    } catch (error) {
        console.error("Error fetching announcements:", error);
        return res.status(500).json({ 
            success: false, 
            message: "Failed to fetch announcements" 
        });
    }
};

// Update announcement
const updateAnnouncement = async (req, res) => {
    try {
        const { id } = req.params;
        const { title, description, isActive } = req.body;
        const tenantId = req.user.tenantId;

        const { Announcement, User } = req.models;

        const updatedAnnouncement = await Announcement.findOneAndUpdate(
            { 
                _id: new mongoose.Types.ObjectId(id), 
                tenantId: new mongoose.Types.ObjectId(tenantId) 
            },
            { 
                ...(title && { title }),
                ...(description && { description }),
                ...(typeof isActive === 'boolean' && { isActive })
            },
            { new: true }
        );

        if (!updatedAnnouncement) {
            return res.status(404).json({ 
                success: false, 
                message: "Announcement not found" 
            });
        }

        // Send notifications to all users about the update (non-blocking)
        const notificationTitle = title || updatedAnnouncement.title;
        const notificationDescription = description || updatedAnnouncement.description;
        
        sendNotificationToAllUsers(tenantId, notificationTitle, notificationDescription, User)
            .catch(err => console.error('Notification error:', err));

        return res.status(200).json({
            success: true,
            message: "Announcement updated successfully",
            data: updatedAnnouncement
        });
    } catch (error) {
        console.error("Error updating announcement:", error);
        return res.status(500).json({ 
            success: false, 
            message: "Failed to update announcement" 
        });
    }
};

// Delete announcement - PERMANENTLY DELETES
const deleteAnnouncement = async (req, res) => {
    try {
        const { id } = req.params;
        const tenantId = req.user.tenantId;

        const { Announcement } = req.models;

        const deletedAnnouncement = await Announcement.findOneAndDelete({
            _id: new mongoose.Types.ObjectId(id),
            tenantId: new mongoose.Types.ObjectId(tenantId)
        });

        if (!deletedAnnouncement) {
            return res.status(404).json({ 
                success: false, 
                message: "Announcement not found" 
            });
        }

        return res.status(200).json({
            success: true,
            message: "Announcement deleted permanently"
        });
    } catch (error) {
        console.error("Error deleting announcement:", error);
        return res.status(500).json({ 
            success: false, 
            message: "Failed to delete announcement" 
        });
    }
};

module.exports = {
    createAnnouncement,
    getAnnouncements,
    updateAnnouncement,
    deleteAnnouncement
};
