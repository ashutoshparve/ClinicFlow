const authorizeRole = (...allowedRoles) => {
    return (req, res, next) => {

        // Check whether user has an allowed role
        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                message: "Access denied. You don't have permission."
            });
        }

        // Allow user to continue
        next();
    };
};

module.exports = authorizeRole;