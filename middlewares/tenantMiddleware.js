const { connectToStateDB } = require("../config/database");

const tenantMiddleware = async (req, res, next) => {
    try {
        const stateName = req.header("stateName");

        if (!stateName) {
            return res.status(400).json({
                success: false,
                message: "State name is required in headers",
            });
        }

        req.dbConnection = await connectToStateDB(stateName);
        next();
    } catch (error) {
        console.error("❌ Error in tenant middleware:", error);
        return res.status(500).json({
            success: false,
            message: "Error connecting to tenant database",
        });
    }
};

module.exports = {tenantMiddleware};
