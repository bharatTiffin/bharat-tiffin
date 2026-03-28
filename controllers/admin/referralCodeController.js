const mongoose = require('mongoose');
const Tenant = require('../../models/superAdmin/Tenants');

const referralCode = async (req, res) => {
    try {
        const { referralCode: codeFromBody } = req.body;
        const tenantId = req.user.tenantId;

        if (!codeFromBody || typeof codeFromBody !== 'string') {
            return res.status(400).json({ 
                success: false, 
                message: "Referral code is required" 
            });
        }

        const normalizedCode = codeFromBody.trim().toUpperCase();
        if (normalizedCode.length < 3) {
            return res.status(400).json({ 
                success: false, 
                message: "Referral code must be at least 3 characters" 
            });
        }

        const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);
        const tenant = await Tenant.findOne({ tenantId: objectIdTenantId });
        if (!tenant) {
            return res.status(404).json({ 
                success: false, 
                message: "Tenant not found" 
            });
        }

        // Ensure this referral code is not already used by another tenant (case-insensitive)
        const existingTenantWithCode = await Tenant.findOne({
            referralCode: { $regex: new RegExp(`^${normalizedCode.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
            tenantId: { $ne: objectIdTenantId },
        });
        if (existingTenantWithCode) {
            return res.status(409).json({ 
                success: false, 
                message: "This referral code is already used by another tenant. Please choose a different code." 
            });
        }

        tenant.referralCode = normalizedCode;
        await tenant.save();

        return res.status(201).json({
            success: true,
            message: "Referral code updated successfully",
            referralCode: tenant.referralCode,
        });
    } catch (error) {
        console.error("Error updating referral code:", error);
        return res.status(500).json({ 
            success: false, 
            message: "Failed to update referral code" 
        });
    }
};

const getReferralCode = async (req, res) => {
    try {
        console.log("Fetching referral code for tenant...");
        const tenantId = req.user?.tenantId;
        if (!tenantId) {
            return res.status(400).json({
                success: false,
                message: "Tenant ID is missing. Please log in again.",
            });
        }
        if (!mongoose.Types.ObjectId.isValid(tenantId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid tenant ID.",
            });
        }
        const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);
        const tenant = await Tenant.findOne({ tenantId: objectIdTenantId });
        if (!tenant) {
            return res.status(404).json({
                success: false,
                message: "Tenant not found",
            });
        }
        return res.status(200).json({
            success: true,
            referralCode: tenant.referralCode ?? "",
            tenantName: tenant.tenantName ?? "",
        });
    } catch (error) {
        console.error("Error fetching referral code:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch referral code",
        });
    }
};
module.exports = { referralCode, getReferralCode };