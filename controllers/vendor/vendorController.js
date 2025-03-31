const axios = require("axios");

// Razorpay API Credentials
const RAZORPAY_KEY_ID = "your_key_id";
const RAZORPAY_KEY_SECRET = "your_key_secret";

// Function to create a fund account
const createFundAccount = async (req, res) => {
    try {
        const { name, email, phone, account_number, ifsc } = req.body;

        // Step 1: Create Contact
        const contactResponse = await axios.post(
            "https://api.razorpay.com/v1/contacts",
            {
                name,
                email,
                contact: phone,
                type: "vendor"
            },
            {
                auth: {
                    username: RAZORPAY_KEY_ID,
                    password: RAZORPAY_KEY_SECRET
                }
            }
        );

        const contactId = contactResponse.data.id;

        // Step 2: Create Fund Account
        const fundAccountResponse = await axios.post(
            "https://api.razorpay.com/v1/fund_accounts",
            {
                contact_id: contactId,
                account_type: "bank_account",
                bank_account: {
                    name,
                    ifsc,
                    account_number
                }
            },
            {
                auth: {
                    username: RAZORPAY_KEY_ID,
                    password: RAZORPAY_KEY_SECRET
                }
            }
        );

        return res.status(200).json({
            success: true,
            message: "Fund account created successfully",
            fund_account_id: fundAccountResponse.data.id
        });

    } catch (error) {
        console.error("Error creating fund account:", error.response?.data || error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to create fund account",
            error: error.response?.data || error.message
        });
    }
};


const createPayout = async (req, res) => {
    try {
        const { fund_account_id, amount } = req.body;

        if (!fund_account_id || !amount) {
            return res.status(400).json({
                success: false,
                message: "Fund account ID and amount are required"
            });
        }

        // Create Payout
        const payoutResponse = await axios.post(
            "https://api.razorpay.com/v1/payouts",
            {
                account_number: "Your RazorpayX Account Number",
                fund_account_id,
                amount: amount * 100, // Convert to paise
                currency: "INR",
                mode: "IMPS",
                purpose: "vendor_payment",
                queue_if_low_balance: true
            },
            {
                auth: {
                    username: RAZORPAY_KEY_ID,
                    password: RAZORPAY_KEY_SECRET
                }
            }
        );

        return res.status(200).json({
            success: true,
            message: "Payout initiated successfully",
            payout_id: payoutResponse.data.id
        });

    } catch (error) {
        console.error("Error making payout:", error.response?.data || error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to make payout",
            error: error.response?.data || error.message
        });
    }
};

module.exports = { createFundAccount,createPayout };
