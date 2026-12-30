
require("dotenv").config();
const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

console.log("CLINICFLOW UPDATED SERVER.JS IS RUNNING");

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const authRoutes = require("./routes/authRoutes");
const appointmentRoutes = require("./routes/appointmentRoutes");

const app = express();
console.log("RUNNING FILE:", __filename);

app.get("/ping", (req, res) => {
    res.send("PONG - ClinicFlow server is working!");
});

console.log("DIAGNOSTIC ROUTE VERSION 2");

app.get("/api/auth/test", (req, res) => {
    console.log("TEST ROUTE WAS CALLED");
    res.send("Diagnostic route is working!");
});

const PORT = process.env.PORT || 5000;

// Middleware
// Middleware
app.use(cors());
app.use(express.json());


app.use("/api/auth", authRoutes);
app.use("/api/appointments", appointmentRoutes);


// Test route
app.get("/", (req, res) => {
    res.send("ClinicFlow Backend is running!");
});


app.use((req, res) => {
    console.log("REQUEST RECEIVED:", req.method, req.url);

    res.status(404).send("ClinicFlow: Route not found");
});
// Connect MongoDB and start server
async function startServer() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);

        console.log("MongoDB connected successfully!");

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("MongoDB connection failed:", error.message);
        process.exit(1);
    }
}

startServer();
