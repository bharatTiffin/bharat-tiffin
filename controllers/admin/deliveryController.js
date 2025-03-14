
const mongoose = require('mongoose');
const UserSchema = require("../../models/stateSpecific/User");
const CreditSchema = require("../../models/stateSpecific/Credit");
const MealPlanSchema = require("../../models/stateSpecific/MealPlan");
const DeliverySchema = require("../../models/stateSpecific/Delivery");

const admin = require("firebase-admin");

const getDeliveryUsers = async (req, res) => {
    try {
        const User = req.dbConnection.model("User", UserSchema);
        // Fetch users with role 'delivery'
        const deliveryUsers = await User.find({ role: 'delivery' });

        console.log("customers:",deliveryUsers)
        // Send the response with the fetched users
        res.status(200).json({
            success: true,
            message: 'Delivery users retrieved successfully',
            data: deliveryUsers,
        });
    } catch (error) {
        // Handle any errors during the operation
        console.error('Error fetching delivery users:', error);
        res.status(500).json({
            success: false,
            message: 'An error occurred while fetching delivery users',
        });
    }
};


const getTiffinSystemCustomers = async (req, res) => {
    try {
        const User = req.dbConnection.model("User", UserSchema);
        const Credit = req.dbConnection.model("Credit", CreditSchema);
        const MealPlan = req.dbConnection.model("MealPlan", MealPlanSchema);

        // Step 1: Get all users with role "customer"
        const customers = await User.find({ role: "guest" }).select("_id");

        if (customers.length === 0) {
            return res.status(404).json({
                success: false,
                message: "No customers found",
            });
        }

        // Step 2: Extract customer IDs
        const customerIds = customers.map((customer) => customer._id);

        // Step 3: Find credits of customers who have a valid "Tiffin System" meal plan
        const credits = await Credit.find({
            user: { $in: customerIds },
            mealPlanExpiryDate: { $gte: new Date() }, // Ensure plan is still valid
        }).populate({
            path: "mealPlan",
            match: { type: "Tiffin System" }, // Only include meal plans with type 'Tiffin System'
        });

        // Step 4: Filter customers who have valid credits for Tiffin System
        const validCredits = credits.filter(
            (credit) => credit.mealPlan && credit.availableCredits >= 1
        );

        if (validCredits.length === 0) {
            return res.status(404).json({
                success: false,
                message: "No customers found with a valid Tiffin System meal plan",
            });
        }

        // Step 5: Retrieve complete customer details with remaining credits
        const result = await Promise.all(
            validCredits.map(async (credit) => {
                const user = await User.findById(credit.user); // Get user details
                return {
                    ...user.toObject(), // Convert Mongoose document to plain object
                    remainingCredits: credit.availableCredits, // Include remaining credits
                    mealPlanExpiryDate: credit.mealPlanExpiryDate, // Include expiry date
                };
            })
        );
        return res.status(200).json({
            success: true,
            message: "Customers retrieved successfully",
            customers: result,
        });
    } catch (error) {
        console.error("Error fetching customers:", error);
        return res.status(500).json({
            success: false,
            message: "Server error, please try again later",
        });
    }
};


const assignDelivery = async (req, res) => {
    console.log("Assign delivery hit");

    try {
        const User = req.dbConnection.model("User", UserSchema);
        const Delivery = req.dbConnection.model("Delivery", DeliverySchema);

        // Extract customer assignments from request body
        const customerAssignments = req.body; // Array of objects {customerId, deliveryPersonId, status, date}
        const {tenantId} =req.user;


        if (!customerAssignments || customerAssignments.length === 0) {
            return res.status(400).json({ message: 'No customer assignments provided' });
        }

        const savedDeliveries = [];
        const deliveryNotifications = {};

        for (const assignment of customerAssignments) {
            const { customerId, deliveryPersonId, status = 'Pending', date } = assignment;

            // Check if customer exists
            const customer = await User.findById(customerId);
            if (!customer) {
                return res.status(404).json({ message: `Customer with ID ${customerId} not found` });
            }

            // Check if delivery person exists
            const deliveryPerson = await User.findById(deliveryPersonId);
            if (!deliveryPerson) {
                return res.status(404).json({ message: `Delivery person with ID ${deliveryPersonId} not found` });
            }

            // Create new delivery document
            const newDelivery = new Delivery({
                customer: customerId,
                deliveryPerson: deliveryPersonId,
                status,
                date,
                tenantId,
            });

            // Save to database
            const savedDelivery = await newDelivery.save();
            savedDeliveries.push(savedDelivery);

            // Group FCM tokens for notifications
            if (deliveryPerson.fcmToken) {
                if (!deliveryNotifications[deliveryPersonId]) {
                    deliveryNotifications[deliveryPersonId] = {
                        fcmToken: deliveryPerson.fcmToken,
                        assignments: [],
                    };
                }
                deliveryNotifications[deliveryPersonId].assignments.push({
                    customerName: customer.name,
                    date,
                });
            }
        }

        // Send notifications to delivery persons
        // const notificationPromises = Object.values(deliveryNotifications).map(async ({ fcmToken, assignments }) => {
        //     const message = {
        //         notification: {
        //             title: 'New Delivery Assignments',
        //             body: `You have ${assignments.length} new delivery assignments.`,
        //         },
        //         token: fcmToken,
        //     };

        //     try {
        //         const response = await admin.messaging().send(message);
        //         console.log('Notification sent successfully:', response);
        //     } catch (error) {
        //         console.error('Error sending notification:', error);
        //     }
        // });

        // await Promise.all(notificationPromises);

        // Respond with saved deliveries
        res.status(201).json({
            message: 'Deliveries assigned successfully and notifications sent.',
            deliveries: savedDeliveries,
        });

    } catch (err) {
        console.error('Error in assignDelivery:', err);
        res.status(500).json({ message: 'Server error' });
    }
};


const getAllDeliveries = async (req, res) => {
    try {
        const Delivery = req.dbConnection.model("Delivery", DeliverySchema);
        const User = req.dbConnection.model("User", UserSchema);

        console.log("Fetching all deliveries...");

        // Fetch all deliveries and populate customer and delivery person details
        const deliveries = await Delivery.find()
            .populate('customer', 'name email') 
            .populate('deliveryPerson', 'name email')
            .exec();

        if (!deliveries.length) {
            return res.status(404).json({
                success: false,
                message: "No deliveries found.",
            });
        }

        // Organize deliveries by delivery person
        const deliveryPersonList = deliveries.reduce((acc, delivery) => {
            const { deliveryPerson, customer, status, collectionStatus, date, feedback } = delivery;

            if (!deliveryPerson || !customer) {
                return acc; // Skip if there's missing data
            }

            if (!acc[deliveryPerson._id]) {
                acc[deliveryPerson._id] = {
                    deliveryPerson: {
                        _id: deliveryPerson._id,
                        name: deliveryPerson.name,
                        email: deliveryPerson.email
                    },
                    deliveries: []
                };
            }

            acc[deliveryPerson._id].deliveries.push({
                customer: {
                    _id: customer._id,
                    name: customer.name,
                    email: customer.email
                },
                status,
                collectionStatus,
                date,
                feedback: feedback || 'No Feedback',
            });

            return acc;
        }, {});

        // Convert the object to an array for structured response
        const structuredResponse = Object.values(deliveryPersonList);

        res.status(200).json({
            success: true,
            message: 'Deliveries fetched successfully',
            deliveryPersons: structuredResponse,
        });

    } catch (error) {
        console.error("Error fetching deliveries:", error);
        res.status(500).json({
            success: false,
            message: 'Server error, please try again later.',
        });
    }
};





module.exports = { getDeliveryUsers,getTiffinSystemCustomers, assignDelivery, getAllDeliveries};
