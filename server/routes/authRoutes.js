
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const Clinic = require("../models/Clinic");
const User = require("../models/User");
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRole = require("../middleware/authorizeRole");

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

// Login user
router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        // Check required fields
        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Find user by email
        const user = await User.findOne({
            email: normalizedEmail
        });

        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        // Check account status
        if (!user.isActive) {
            return res.status(403).json({
                message: "Account is inactive"
            });
        }

        // Verify password
        const isPasswordValid = await bcrypt.compare(
            password,
            user.password
        );

        if (!isPasswordValid) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        // Generate JWT token
        const token = jwt.sign(
            {
                userId: user._id,
                clinicId: user.clinicId,
                role: user.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "1d"
            }
        );

        return res.status(200).json({
            message: "Login successful",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                clinicId: user.clinicId
            }
        });

    } catch (error) {
        console.error("Login error:", error);

        return res.status(500).json({
            message: "Login failed"
        });
    }
});

// Get logged-in user's profile
router.get("/profile", authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.user.userId)
            .select("-password");

        if (!user || !user.isActive) {
            return res.status(404).json({
                message: "User not found or inactive"
            });
        }

        return res.status(200).json({
            message: "Profile fetched successfully",
            user
        });

    } catch (error) {
        console.error("Profile error:", error);

        return res.status(500).json({
            message: "Unable to fetch profile"
        });
    }
});



// Admin-only test route
router.get(
    "/admin-test",
    authMiddleware,
    authorizeRole("admin"),
    (req, res) => {
        return res.status(200).json({
            message: "Welcome Admin! You have access to this route."
        });
    }
);





// Admin creates doctor or receptionist accounts
router.post(
    "/register-staff",
    authMiddleware,
    authorizeRole("admin"),
    async (req, res) => {
        try {
            const { name, email, password, phone, role } = req.body;

            // Validate required fields
            if (!name || !email || !password || !role) {
                return res.status(400).json({
                    message: "Name, email, password and role are required"
                });
            }

            // Only doctor and receptionist accounts can be created
            if (!["doctor", "receptionist"].includes(role)) {
                return res.status(400).json({
                    message: "Invalid staff role"
                });
            }

            if (password.length < 8) {
                return res.status(400).json({
                    message: "Password must contain at least 8 characters"
                });
            }

            const normalizedEmail = email.trim().toLowerCase();

            // Check whether this email already exists in this clinic
            const existingUser = await User.findOne({
                clinicId: req.user.clinicId,
                email: normalizedEmail
            });

            if (existingUser) {
                return res.status(409).json({
                    message: "User already exists in this clinic"
                });
            }

            // Hash password
            const hashedPassword = await bcrypt.hash(password, 10);

            // Create staff account
            const newStaff = await User.create({
                clinicId: req.user.clinicId,
                name,
                email: normalizedEmail,
                password: hashedPassword,
                phone,
                role
            });

            return res.status(201).json({
                message: "Staff account created successfully",
                staff: {
                    id: newStaff._id,
                    name: newStaff.name,
                    email: newStaff.email,
                    role: newStaff.role,
                    clinicId: newStaff.clinicId
                }
            });

        } catch (error) {
            console.error("Staff registration error:", error);

            return res.status(500).json({
                message: "Unable to create staff account"
            });
        }
    }
);



// Patient registration
router.post("/register-patient", async (req, res) => {
    try {
        const { name, email, password, phone, clinicEmail } = req.body;

        // Validate required fields
        if (!name || !email || !password || !clinicEmail) {
            return res.status(400).json({
                message: "Name, email, password and clinic email are required"
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                message: "Password must contain at least 8 characters"
            });
        }

        // Find the clinic
        const clinic = await Clinic.findOne({
            email: clinicEmail.trim().toLowerCase()
        });

        if (!clinic) {
            return res.status(404).json({
                message: "Clinic not found"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Check for existing patient in this clinic
        const existingUser = await User.findOne({
            clinicId: clinic._id,
            email: normalizedEmail
        });

        if (existingUser) {
            return res.status(409).json({
                message: "An account with this email already exists in this clinic"
            });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create patient account
        const newPatient = await User.create({
            clinicId: clinic._id,
            name,
            email: normalizedEmail,
            password: hashedPassword,
            phone,
            role: "patient"
        });

        return res.status(201).json({
            message: "Patient registered successfully",
            patient: {
                id: newPatient._id,
                name: newPatient.name,
                email: newPatient.email,
                role: newPatient.role,
                clinicId: newPatient.clinicId
            }
        });

    } catch (error) {
        console.error("Patient registration error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "An account with this email already exists in this clinic"
            });
        }

        return res.status(500).json({
            message: "Patient registration failed"
        });
    }
});
module.exports = router;
