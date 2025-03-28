// const State = require("../../models/superAdmin/State");
const mongoose = require("mongoose");
// const { connectToStateDB, connections } = require("../../config/database");
require("dotenv").config();

// const BASE_MONGO_URI = process.env.BASE_MONGO_URI;
// console.log("BASE_MONGO_URI:", BASE_MONGO_URI);


const razorpaykeyId = async (req, res) => {
    res.json({ key: process.env.RAZORPAY_KEY_ID }) // Send only the Key ID
};


module.exports = { razorpaykeyId};