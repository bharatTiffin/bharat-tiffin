const mongoose = require("mongoose");
require("dotenv").config();

// Super Admin DB Connection
const superAdminDB = mongoose.createConnection(
    `${process.env.BASE_MONGO_URI}superadmin-db`,
    {
        useNewUrlParser: true,
        useUnifiedTopology: true,
    }
);

// Export connections
module.exports = { superAdminDB };
