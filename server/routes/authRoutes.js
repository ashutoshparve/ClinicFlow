
const express = require("express");
const bcrypt = require("bcryptjs");

const Clinic = require("../models/Clinic");
const User = require("../models/User");

const router = express.Router();

// Register a new clinic and its admin
router.post("/register-clinic", async (req, res) => {
    try {
        const {
            name,
            email,
            phone,
            address,
            password
        } = req.body;

        // Validate required fields
        if (!name || !email || !phone || !address || !password) {
            return res.status(400).json({
                message: "All fields are required"
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                message: "Password must contain at least 8 characters"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Check existing clinic
        const existingClinic = await Clinic.findOne({
            email: normalizedEmail
        });

        if (existingClinic) {
            return res.status(409).json({
                message: "Clinic already registered"
            });
        }

        // Hash admin password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create clinic
        const clinic = await Clinic.create({
            name,
            email: normalizedEmail,
            phone,
            address
        });

        try {
            // Create clinic admin
            await User.create({
                clinicId: clinic._id,
                name,
                email: normalizedEmail,
                password: hashedPassword,
                phone,
                role: "admin"
            });
        } catch (error) {
            // Roll back clinic creation if admin creation fails
            await Clinic.findByIdAndDelete(clinic._id);
            throw error;
        }

        return res.status(201).json({
            message: "Clinic registered successfully",
            clinicId: clinic._id
        });

    } catch (error) {
        console.error("Clinic registration error:", error);

        res.status(500).json({
            message: "Clinic registration failed"
        });
    }
});

module.exports = router;
