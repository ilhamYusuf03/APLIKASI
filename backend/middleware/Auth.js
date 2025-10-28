// middleware/auth.js
const jwt = require('jsonwebtoken');
require('dotenv').config();

const authenticateJWT = (req, res, next) => {
    // 1. Ambil Header Authorization
    const authHeader = req.headers.authorization;

    if (authHeader) {
        // Format Header: Bearer <token>
        const token = authHeader.split(' ')[1]; 

        // 2. Verifikasi Token
        jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
            if (err) {
                // Token tidak valid 
                return res.sendStatus(403); // 403 Forbidden
            }
            
            // Token valid. Simpan payload user untuk digunakan di controller
            req.user = user; 
            next(); // Lanjutkan ke fungsi Controller
        });
    } else {
        // Header Authorization tidak ada
        res.sendStatus(401); // 401 Unauthorized
    }
};

module.exports = authenticateJWT;