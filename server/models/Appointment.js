const mongoose = require("mongoose");

const appointmentSchema = new mongoose.Schema(
    {
        clinicId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Clinic",
            required: true
        },

        patientId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        doctorId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        appointmentDate: {
            type: Date,
            required: true
        },

        reason: {
            type: String,
            trim: true
        },
                consultationNotes: {
            type: String,
            trim: true,
            default: ""
        },

        consultationSummary: {
            type: String,
            trim: true,
            default: ""
        },

        status: {
            type: String,
            enum: ["booked", "cancelled", "completed"],
            default: "booked"
        }
    },
    {
        timestamps: true
    }
);

// Prevent two active bookings for the same doctor and time slot.
appointmentSchema.index(
    {
        clinicId: 1,
        doctorId: 1,
        appointmentDate: 1
    },
    {
        unique: true,
        partialFilterExpression: {
            status: "booked"
        }
    }
);

const Appointment = mongoose.model("Appointment", appointmentSchema);

module.exports = Appointment;