import axios from "axios";

const API = axios.create({
    baseURL: "https://clinicflow-backend-ejjh.onrender.com/api",
    headers: {
        "Content-Type": "application/json"
    }
});

export default API;