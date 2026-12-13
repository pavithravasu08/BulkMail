const path = require("path");

require("dotenv").config({
  path: path.resolve(__dirname, ".env")
});

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const nodemailer = require("nodemailer");
require("dotenv").config();



const Campaign = require("./models/Campaign");

const app = express();

// Middleware
app.use(cors({
  origin: [
    "http://localhost:3000",
    "http://localhost:5173",
    "https://YOUR-FRONTEND.vercel.app"
  ]
}));
app.use(express.json());

// Gmail configuration
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// Test route
app.get("/", (req, res) => {
  res.send("MailMitra Backend is Running!");
});

// API 1: Send bulk email
app.post("/api/campaigns/send", async (req, res) => {
  try {
    const { subject, message, recipients } = req.body;

    // Validate input
    if (
      !subject?.trim() ||
      !message?.trim() ||
      !Array.isArray(recipients) ||
      recipients.length === 0
    ) {
      return res.status(400).json({
        success: false,
        msg: "Please provide subject, message and recipients"
      });
    }

    // Remove duplicate emails
    const uniqueRecipients = [
      ...new Set(recipients.map(email => email.trim().toLowerCase()))
    ];

    // Validate email format
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    const invalidEmails = uniqueRecipients.filter(
      email => !emailPattern.test(email)
    );

    if (invalidEmails.length > 0) {
      return res.status(400).json({
        success: false,
        msg: "Invalid email addresses found",
        invalidEmails
      });
    }

    // Create campaign in MongoDB
    const campaign = await Campaign.create({
      subject,
      message,
      recipients: uniqueRecipients,
      status: "Pending"
    });

    // Send email individually to each recipient
    const results = await Promise.all(
      uniqueRecipients.map(async (email) => {
        try {
          await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: email,
            subject: subject,
            text: message
          });

          return {
            email,
            status: "Success"
          };

        } catch (error) {
          console.error("Email failed:", email, error.message);

          return {
            email,
            status: "Failed",
            error: error.message
          };
        }
      })
    );

    // Calculate campaign status
    const successful = results.filter(
      item => item.status === "Success"
    ).length;

    const failed = results.length - successful;

    let campaignStatus = "Sent";

    if (successful === 0) {
      campaignStatus = "Failed";
    } else if (failed > 0) {
      campaignStatus = "Partial";
    }

    // Update MongoDB record
    campaign.recipientResults = results;
    campaign.status = campaignStatus;

    await campaign.save();

    res.status(200).json({
      success: true,
      msg: "Email campaign processed",
      total: results.length,
      successful,
      failed,
      results
    });

  } catch (error) {
    console.error("Campaign error:", error);

    res.status(500).json({
      success: false,
      msg: "Something went wrong while sending emails"
    });
  }
});

// API 2: Get email history
app.get("/api/campaigns", async (req, res) => {
  try {
    const campaigns = await Campaign.find().sort({
      createdAt: -1
    });

    res.status(200).json(campaigns);

  } catch (error) {
    console.error("History error:", error.message);

    res.status(500).json({
      msg: "Unable to fetch campaign history"
    });
  }
});

// Connect MongoDB and start server
mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB Connected Successfully");

    app.listen(process.env.PORT || 5000, () => {
      console.log("Server Running on Port 5000");
    });
  })
  .catch(error => {
    console.error("MongoDB Connection Error:", error.message);
  });

 