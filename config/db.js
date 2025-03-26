const mongoose = require("mongoose");
require("dotenv").config();

// Super Admin DB Connection
const superAdminDB = mongoose.createConnection(
    `${process.env.BASE_MONGO_URI}superadmin-db`
);

// Export connections
module.exports = { superAdminDB };
