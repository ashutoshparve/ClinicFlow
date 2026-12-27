const express = require("express");
const Appointment = require("../models/Appointment");
const User = require("../models/User");
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRole = require("../middleware/authorizeRole");

const router = express.Router();

// Patient books an appointment
router.post(
    "/",
    authMiddleware,
    authorizeRole("patient"),
    async (req, res) => {
        try {
            const { doctorId, appointmentDate, reason } = req.body;

            // Validate required fields
            if (!doctorId || !appointmentDate) {
                return res.status(400).json({
                    message: "Doctor ID and appointment date are required"
                });
            }

            // Validate appointment date
            const parsedDate = new Date(appointmentDate);

            if (isNaN(parsedDate.getTime()) || parsedDate <= new Date()) {
                return res.status(400).json({
                    message: "Please provide a valid future appointment date"
                });
            }

            // Find doctor within the patient's clinic
            const doctor = await User.findOne({
                _id: doctorId,
                clinicId: req.user.clinicId,
                role: "doctor",
                isActive: true
            });

            if (!doctor) {
                return res.status(404).json({
                    message: "Doctor not found in your clinic"
                });
            }

            // Create appointment
            const appointment = await Appointment.create({
                clinicId: req.user.clinicId,
                patientId: req.user.userId,
                doctorId,
                appointmentDate: parsedDate,
                reason
            });

            return res.status(201).json({
                message: "Appointment booked successfully",
                appointment
            });

        } catch (error) {
            if (error.code === 11000) {
                return res.status(409).json({
                    message: "This doctor already has an appointment at this time"
                });
            }

            console.error("Appointment booking error:", error);

            return res.status(500).json({
                message: "Appointment booking failed"
            });
        }
    }
);

// Patient views their appointments
router.get(
    "/my-appointments",
    authMiddleware,
    authorizeRole("patient"),
    async (req, res) => {
        try {
            const appointments = await Appointment.find({
                patientId: req.user.userId,
                clinicId: req.user.clinicId
            })
                .populate("doctorId", "name email")
                .sort({ appointmentDate: 1 });

            return res.status(200).json({
                message: "Appointments fetched successfully",
                appointments
            });

        } catch (error) {
            console.error("Fetch appointments error:", error);

            return res.status(500).json({
                message: "Failed to fetch appointments"
            });
        }
    }
);



// Patient cancels their appointment
router.patch(
    "/:appointmentId/cancel",
    authMiddleware,
    authorizeRole("patient"),
    async (req, res) => {
        try {
            const appointment = await Appointment.findOne({
                _id: req.params.appointmentId,
                patientId: req.user.userId,
                clinicId: req.user.clinicId
            });

            if (!appointment) {
                return res.status(404).json({
                    message: "Appointment not found"
                });
            }

            if (appointment.status !== "booked") {
                return res.status(400).json({
                    message: "Only booked appointments can be cancelled"
                });
            }

            appointment.status = "cancelled";
            await appointment.save();

            return res.status(200).json({
                message: "Appointment cancelled successfully",
                appointment
            });

        } catch (error) {
            console.error("Cancel appointment error:", error);

            return res.status(500).json({
                message: "Failed to cancel appointment"
            });
        }
    }
);


// Doctor views their upcoming appointments
router.get(
    "/doctor-queue",
    authMiddleware,
    authorizeRole("doctor"),
    async (req, res) => {
        try {
            const appointments = await Appointment.find({
                doctorId: req.user.userId,
                clinicId: req.user.clinicId,
                status: "booked",
                appointmentDate: { $gte: new Date() }
            })
                .populate("patientId", "name email phone")
                .sort({ appointmentDate: 1 });

            return res.status(200).json({
                message: "Doctor's appointment queue fetched successfully",
                appointments
            });

        } catch (error) {
            console.error("Doctor queue error:", error);

            return res.status(500).json({
                message: "Failed to fetch doctor's appointment queue"
            });
        }
    }
);




// Receptionist views all appointments in their clinic
router.get(
    "/receptionist-queue",
    authMiddleware,
    authorizeRole("receptionist"),
    async (req, res) => {
        try {
            const appointments = await Appointment.find({
                clinicId: req.user.clinicId
            })
                .populate("patientId", "name email phone")
                .populate("doctorId", "name email")
                .sort({ appointmentDate: 1 });

            return res.status(200).json({
                message: "Receptionist appointment queue fetched successfully",
                appointments
            });

        } catch (error) {
            console.error("Receptionist queue error:", error);

            return res.status(500).json({
                message: "Failed to fetch receptionist appointment queue"
            });
        }
    }
);



// Doctor and receptionist update appointment status
router.patch(
    "/:appointmentId/status",
    authMiddleware,
    authorizeRole("doctor", "receptionist"),
    async (req, res) => {
        try {
            const { status } = req.body;

            // Validate requested status
            if (!["completed", "cancelled"].includes(status)) {
                return res.status(400).json({
                    message: "Status must be completed or cancelled"
                });
            }

            // Find appointment in the user's clinic
            const appointment = await Appointment.findOne({
                _id: req.params.appointmentId,
                clinicId: req.user.clinicId
            });

            if (!appointment) {
                return res.status(404).json({
                    message: "Appointment not found"
                });
            }

            // Only booked appointments can be updated
            if (appointment.status !== "booked") {
                return res.status(400).json({
                    message: "Only booked appointments can be updated"
                });
            }

            // Update appointment status
            appointment.status = status;
            await appointment.save();

            return res.status(200).json({
                message: "Appointment status updated successfully",
                appointment
            });

        } catch (error) {
            console.error("Update appointment status error:", error);

            if (error.name === "CastError") {
                return res.status(400).json({
                    message: "Invalid appointment ID"
                });
            }

            return res.status(500).json({
                message: "Failed to update appointment status"
            });
        }
    }
);

// Doctor saves or updates consultation notes
router.patch(
    "/:appointmentId/consultation-notes",
    authMiddleware,
    authorizeRole("doctor"),
    async (req, res) => {
        try {
            const { consultationNotes } = req.body;

            // Validate notes
            if (
                typeof consultationNotes !== "string" ||
                !consultationNotes.trim()
            ) {
                return res.status(400).json({
                    message: "Consultation notes are required"
                });
            }

            // Find appointment assigned to this doctor
            const appointment = await Appointment.findOne({
                _id: req.params.appointmentId,
                doctorId: req.user.userId,
                clinicId: req.user.clinicId
            });

            if (!appointment) {
                return res.status(404).json({
                    message: "Appointment not found or not assigned to you"
                });
            }

            // Notes can only be saved after consultation is completed
            if (appointment.status !== "completed") {
                return res.status(400).json({
                    message: "Complete the appointment before saving consultation notes"
                });
            }

            // Save or update notes
            appointment.consultationNotes = consultationNotes.trim();

            await appointment.save();

            return res.status(200).json({
                message: "Consultation notes saved successfully",
                consultationNotes: appointment.consultationNotes
            });

        } catch (error) {
            console.error("Consultation notes error:", error);

            if (error.name === "CastError") {
                return res.status(400).json({
                    message: "Invalid appointment ID"
                });
            }

            return res.status(500).json({
                message: "Failed to save consultation notes"
            });
        }
    }
);
module.exports = router;