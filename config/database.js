const mongoose = require("mongoose");

const connections = {}; // Cache state database connections

const connectToStateDB = async (stateName) => {
    // console.log("Current online connections: ",connections);
    try {
        // Generate a unique DB name based on the state
        const dbName = `tiffin-service-${stateName.toLowerCase().replace(/\s+/g, "-")}`;
        const dbURI = `${process.env.BASE_MONGO_URI}${dbName}`;

        // Check cache first
        if (connections[dbName]) {
            console.log(`🔄 Using cached connection for ${dbName}`);
            return connections[dbName];
        }

        // Lazy load the connection asynchronously
        console.log(`🚀 Connecting to new state DB: ${dbName}`);
        const connection = mongoose.createConnection(dbURI, {
            useNewUrlParser: true,
            useUnifiedTopology: true,
        });

        // Store connection immediately in cache (ensures only one connection attempt)
        connections[dbName] = connection;

        // Wait until connection is ready before returning
        await new Promise((resolve, reject) => {
            connection.once("open", resolve);
            connection.on("error", reject);
        });

        console.log(`✅ New State DB Ready: ${dbName}`);
        return connection;
    } catch (error) {
        console.error("❌ Error connecting to state database:", error);
        throw new Error("Database connection failed");
    }
};

module.exports = { connectToStateDB,connections };
