
const mongoose = require("mongoose");

const campaignSchema = new mongoose.Schema(
  {
    subject: {
      type: String,
      required: true
    },

    message: {
      type: String,
      required: true
    },

    recipients: {
      type: [String],
      required: true
    },

    recipientResults: [
      {
        email: String,
        status: {
          type: String,
          enum: ["Success", "Failed"]
        },
        error: String
      }
    ],

    status: {
      type: String,
      enum: ["Pending", "Sent", "Partial", "Failed"],
      default: "Pending"
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Campaign", campaignSchema);
