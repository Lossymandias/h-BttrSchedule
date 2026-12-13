const jwt = require('jsonwebtoken');

function authenticateToken(req, res, next) {
    const header = req.headers.authorization;

    if (!header || !header.startsWith('Bearer ')) {
        return res.status(401).json({
            message: 'Authentication required'
        });
    }

    const token = header.split(' ')[1];

    try {
        req.user = jwt.verify(
            token,
            process.env.JWT_SECRET
        );
console.log('Authenticated JWT payload:', req.user);
        next();

    } catch (error) {
        return res.status(401).json({
            message: 'Invalid or expired token'
        });
    }
}

function requirePermission(permission) {
    return (req, res, next) => {
        if (req.user.permission !== permission &&
            req.user.permission !== 'admin') {

            return res.status(403).json({
                message: 'Insufficient permissions'
            });
        }

        next();
    };
}

function requireProjectAccess(req, res, next) {
    const projectId = Number(
        req.params.projectId || req.params.id
    );

    if (req.user.permission === 'admin') {
        return next();
    }

    if (!req.user.projects.includes(projectId)) {
        return res.status(403).json({
            message: 'No access to this project'
        });
    }

    next();
}

module.exports = {
    authenticateToken,
    requirePermission,
    requireProjectAccess
};