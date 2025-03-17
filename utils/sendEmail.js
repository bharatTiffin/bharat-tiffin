// // require('dotenv').config({ path: '../config.env' });
// const nodemailer = require('nodemailer');

// const sendEmail = (options) => {

//     return new Promise((resolve, reject) => {
//         // 1) Create a transporter
//         const transporter = nodemailer.createTransport({
//             service: "gmail",
//             auth: {
//                 user: "xis3john25@gmail.com",
//                 pass: "xsya hohq jjys apuw"
//             }
//         });
//         // 2) Define the email options
//         const mailOptions = {
//             from: "xis3john25@gmail.com",
//             to: options.to,
//             subject: options.subject,
//             html: options.html
//         };

//         // 3) Actually send the email
//         transporter.sendMail(mailOptions, function (err, info) {
//             if (err) {
//                 reject(err); // Reject the Promise if there's an error
//             } else {
//                 resolve({ status: "success" }); // Resolve the Promise if email is sent successfully
//             }
//         });
//     });
// }
// module.exports = sendEmail;


const nodemailer = require("nodemailer");
require("dotenv").config();

const sendEmail = async (options) => {
    try {
        const transporter = nodemailer.createTransport({
            service: "gmail",
            auth: {
                user: "xis3john25@gmail.com",
                pass: "xsya hohq jjys apuw",
            },
        });

        // const mailOptions = {
        //     from: process.env.EMAIL_USER,
        //     to: options.to,
        //     subject: options.subject,
        //     html: options.html,
        // };
        console.log("options", options);
        const mailOptions = {
            from: "xis3john25@gmail.com",
            to: options.to,
            subject: options.subject,
            text: `Hi user,\n\nClick this link to reset your password: ${options.resetURL}\n\nIf you didn't request this, ignore this email.\n\nBest regards,\nYour App Team`,
            html: `
                <p>Hi User,</p>
                <p>Click this link to reset your password:</p>
                <a href="${options.resetURL}">Reset Password</a>
                <p>If you didn't request this, ignore this email.</p>
                <p>Best regards,</p>
                <p>Bharat Tiffin App Team</p>
            `
        };
        

        await transporter.sendMail(mailOptions);
        return { status: "success" };

    } catch (error) {
        console.error("Email sending failed:", error);
        throw new Error("Email sending failed.");
    }
};

module.exports = sendEmail;
