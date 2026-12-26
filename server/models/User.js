
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
    {
        clinicId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Clinic",
            required: true
        },

        name: {
            type: String,
            required: true,
            trim: true
        },

        email: {
            type: String,
            required: true,
            lowercase: true,
            trim: true
        },

        password: {
            type: String,
            required: true
        },

        phone: {
            type: String
        },

        role: {
            type: String,
            enum: ["admin", "doctor", "receptionist", "patient"],
            required: true
        },

        isActive: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true
    }
);

// Each email must be unique within its clinic.
userSchema.index({ clinicId: 1, email: 1 }, { unique: true });

const User = mongoose.model("User", userSchema);

module.exports = User;
