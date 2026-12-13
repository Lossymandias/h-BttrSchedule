const db = require('../database/database');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

exports.login = (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({
            message: 'Username and password required'
        });
    }

    const user = db.prepare(`
        SELECT * FROM users
        WHERE username = ? AND active = 1
    `).get(username);

    if (!user || !bcrypt.compareSync(password, user.password)) {
        return res.status(401).json({
            message: 'Invalid credentials'
        });
    }

    const permissions = db.prepare(`
        SELECT
            p.id,
            p.name,
            p.description
        FROM user_permissions up
        JOIN permissions p ON p.id = up.permission_id
        WHERE up.user_id = ?
    `).all(user.id);

    const grants = permissions.map(permission => {

        const projects = db.prepare(`
            SELECT project_id
            FROM user_project_permissions
            WHERE user_id = ?
            AND permission_id = ?
        `).all(user.id, permission.id)
        .map(row => row.project_id);

        const token = jwt.sign({
            userId: user.id,
            username: user.username,
            permission: permission.name,
            projects
        },
        process.env.JWT_SECRET,
        {
            expiresIn: process.env.JWT_EXPIRATION || '8h'
        });

        return {
            permission: permission.name,
            description: permission.description,
            projects,
            token
        };
    });

    res.json({
        user: {
            id: user.id,
            username: user.username,
            email: user.email
        },
        grants
    });
};