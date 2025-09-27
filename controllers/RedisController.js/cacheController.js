// const client = require('../../config/redisClient');

// // Store data in Redis
// const setData = async (req, res) => {
//     try {
//         await client.set("greeting", "Hello from Redis!");
//         res.send("Data saved in Redis!");
//     } catch (error) {
//         res.status(500).send(error.message);
//     }
// };

// // Get data from Redis
// const getData = async (req, res) => {
//     try {
//         const data = await client.get("greeting");
//         res.send(data || "No data found in Redis.");
//     } catch (error) {
//         res.status(500).send(error.message);
//     }
// };

// module.exports = { setData, getData };
