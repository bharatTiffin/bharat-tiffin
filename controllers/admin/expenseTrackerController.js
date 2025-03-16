const mongoose = require("mongoose");

// Add a new bill  --testing done working
const addBill = async (req, res) => {
    const { Bill } = req.models;
    try {
        const { itemName, price } = req.body;
        let { tenantId } = req.user; // Extract tenantId from user

        console.log("🔍 Received Tenant ID:", tenantId, "Type:", typeof tenantId);

        if (!mongoose.Types.ObjectId.isValid(tenantId)) {
            return res.status(400).json({ message: "Invalid Tenant ID format" });
        }
        const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);

        if (!itemName || !price) {
            return res.status(400).json({ message: "Item name and price are required." });
        }

        const newBill = new Bill({
            tenantId: objectIdTenantId,
            itemName,
            price,
        });

        await newBill.save();

        res.status(201).json({ message: "Bill added successfully", bill: newBill });
    } catch (error) {
        res.status(500).json({ message: "Server Error", error: error.message });
    }
};

// Delete a bill  --testing left
const deleteBill = async (req, res) => {
    const { Bill } = req.models;
    try {
        const { id } = req.params;
        let { tenantId } = req.user;

        if (!mongoose.Types.ObjectId.isValid(tenantId)) {
            return res.status(400).json({ message: "Invalid Tenant ID format" });
        }
        const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);

        const deletedBill = await Bill.findOneAndDelete({ _id: id, tenantId: objectIdTenantId });

        if (!deletedBill) {
            return res.status(404).json({ message: "Bill not found" });
        }

        res.status(200).json({ message: "Bill deleted successfully", deletedBill });
    } catch (error) {
        res.status(500).json({ message: "Server Error", error: error.message });
    }
};

// Get monthly expenses  --testing left
const getMonthlyExpenses = async (req, res) => {
    const { Bill } = req.models;
    try {
        const { month, year } = req.params;
        let { tenantId } = req.user;

        if (!mongoose.Types.ObjectId.isValid(tenantId)) {
            return res.status(400).json({ message: "Invalid Tenant ID format" });
        }
        const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);

        const parsedMonth = parseInt(month);
        const parsedYear = parseInt(year);

        if (!parsedMonth || parsedMonth < 1 || parsedMonth > 12) {
            return res.status(400).json({ message: "Invalid month. Please provide a value between 1 and 12." });
        }

        if (!parsedYear || parsedYear < 2000 || parsedYear > new Date().getFullYear()) {
            return res.status(400).json({ message: "Invalid year. Please provide a valid year." });
        }

        const bills = await Bill.find({
            tenantId: objectIdTenantId,
            date: {
                $gte: new Date(parsedYear, parsedMonth - 1, 1),
                $lt: new Date(parsedYear, parsedMonth, 1),
            },
        });

        const totalExpense = bills.reduce((sum, bill) => sum + bill.price, 0);

        res.status(200).json({ year: parsedYear, month: parsedMonth, expenses: bills, totalExpense });
    } catch (error) {
        res.status(500).json({ message: "Server Error", error: error.message });
    }
};

// Get total expenses  --testing left
const getTotalExpenses = async (req, res) => {
    const { Bill } = req.models;
    try {
        let { tenantId } = req.user;

        if (!mongoose.Types.ObjectId.isValid(tenantId)) {
            return res.status(400).json({ message: "Invalid Tenant ID format" });
        }
        const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);

        const bills = await Bill.find({ tenantId: objectIdTenantId });

        const totalExpense = bills.reduce((sum, bill) => sum + bill.price, 0);

        res.status(200).json({ totalExpense });
    } catch (error) {
        res.status(500).json({ message: "Server Error", error: error.message });
    }
};

module.exports = { addBill, deleteBill, getMonthlyExpenses, getTotalExpenses };
