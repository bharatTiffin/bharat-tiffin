const { createClient } = require("redis");
require("dotenv").config();

const redisClient = createClient({
    url: "redis://127.0.0.1:6379", // Adjust as per your setup
    url: process.env.REDIS_URL
});

redisClient.on("error", (err) => console.error("Redis Client Error", err));

redisClient.connect() // Ensure connection is established
    .then(() => console.log("✅ Redis Connected"))
    .catch((err) => console.error("Redis Connection Error:", err));

module.exports = redisClient;
