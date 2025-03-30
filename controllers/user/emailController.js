const nodemailer = require("nodemailer");
require("dotenv").config();

const sendEmail = async (req, res) => {
    try {
        console.log("Send Email API hit!");
        const { name, email, message } = req.body;

        if (!name || !email || !message) {
            return res.status(400).json({ error: "All fields are required!" });
        }

        console.log("Received Email Data:");
        console.log("Name:", name);
        console.log("Email:", email);
        console.log("Message:", message);

        // ✅ Create a transporter
        const transporter = nodemailer.createTransport({
            service: "gmail",
            auth: {
                user: process.env.MAIL_USER, // Your Gmail email (use environment variable)
                pass: process.env.MAIL_PASS, // Your Gmail password or App Password
            },
        });

        // ✅ Define email options
        const mailOptions = {
            from: email, 
            to: "bharattiffin.help@gmail.com",  
            subject: `New Contact Form Submission from ${name}`,
            html: `
                <h3>New Contact Form Submission</h3>
                <p><strong>Name:</strong> ${name}</p>
                <p><strong>Email:</strong> ${email}</p>
                <p><strong>Message:</strong></p>
                <p>${message}</p>
            `,
        };

        // ✅ Send the email
        await transporter.sendMail(mailOptions);

        return res.status(200).json({ success: "Email sent successfully!" });

    } catch (error) {
        console.error("Email sending failed:", error);
        return res.status(500).json({ error: "Email sending failed." });
    }
};

// ✅ Correct export using CommonJS
module.exports = { sendEmail };
