const mongoose = require("mongoose");
const Tenant = require("../../models/superAdmin/Tenants");

/**
 * GET /user/tenants/:stateName
 * Returns tenants for Explore tab. If user has a valid referral (referralTenantId + referralState
 * matching stateName and tenant's referralCode still matches), returns only that tenant.
 * If referral no longer valid (provider changed code) or no referral, returns all tenants for state.
 */
const getTenantsForUser = async (req, res) => {
  try {
    const { stateName } = req.params;
    if (!stateName) {
      return res.status(400).json({ success: false, message: "State name is required" });
    }

    let referralTenantId = req.user.referralTenantId || null;
    if (referralTenantId && !(referralTenantId instanceof mongoose.Types.ObjectId)) {
      try {
        referralTenantId = new mongoose.Types.ObjectId(referralTenantId);
      } catch (e) {
        referralTenantId = null;
      }
    }
    const referralState = req.user.referralState || null;
    const referralCode = req.user.referralCode || null;

    // If user has referral for this state, check if tenant still has same code
    if (referralTenantId && referralState && referralState === stateName && referralCode) {
      const tenant = await Tenant.findOne({ tenantId: referralTenantId })
        .select("-ownerPassword -resetPasswordToken -resetPasswordExpire");
      if (tenant) {
        const codeMatch = tenant.referralCode && String(tenant.referralCode).toLowerCase() === String(referralCode).toLowerCase();
        if (codeMatch) {
          return res.status(200).json({ success: true, data: [tenant] });
        }
      }
      // Referral no longer valid (code changed or tenant not found) → fall through to all tenants
    }

    // No referral or invalid referral: return all tenants for state
    const tenants = await Tenant.find({ stateName })
      .select("-ownerPassword -resetPasswordToken -resetPasswordExpire")
      .sort({ createdAt: -1 });

    if (tenants.length === 0) {
      return res.status(404).json({ success: false, message: "No tenants found for this state" });
    }
    return res.status(200).json({ success: true, data: tenants });
  } catch (error) {
    console.error("❌ getTenantsForUser error:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch tenants" });
  }
};

module.exports = { getTenantsForUser };
