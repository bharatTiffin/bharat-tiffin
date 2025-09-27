// const { createClient } = require("redis");
// require("dotenv").config();

// const redisClient = createClient({
//     url: "redis://127.0.0.1:6379", // Local host run
//     // url: process.env.REDIS_URL  // Railway run
// });

// redisClient.on("error", (err) => console.error("Redis Client Error", err));

// redisClient.connect() // Ensure connection is established
//     .then(() => console.log("✅ Redis Connected"))
//     .catch((err) => console.error("Redis Connection Error:", err));

// module.exports = redisClient;

