
const db = require('../database/database');

// Get all active projects the logged-in user can access.
exports.getProjects = (req, res) => {
    const userId = req.user?.userId;

    if (!userId) {
        return res.status(401).json({
            message: 'Could not identify the user'
        });
    }

    try {
        const projects = db.prepare(`
            SELECT DISTINCT
                p.id,
                p.name,
                p.description,
                p.client,
                p.reference,
                p.active
            FROM projects p
            INNER JOIN user_project_permissions upp
                ON upp.project_id = p.id
            WHERE upp.user_id = ?
              AND p.active = 1
            ORDER BY p.name COLLATE NOCASE
        `).all(userId);

        return res.json(projects);

    } catch (error) {
        console.error('Get projects error:', error);

        return res.status(500).json({
            message: 'Could not retrieve projects'
        });
    }
};


// Get one project, provided the logged-in user has access.
exports.getProject = (req, res) => {
    const userId = req.user?.userId;
    const projectId = Number(req.params.id);

    if (!userId) {
        return res.status(401).json({
            message: 'Could not identify the user'
        });
    }

    if (!Number.isInteger(projectId) || projectId <= 0) {
        return res.status(400).json({
            message: 'Invalid project ID'
        });
    }

    try {
        const project = db.prepare(`
            SELECT DISTINCT
                p.id,
                p.name,
                p.description,
                p.client,
                p.reference,
                p.active
            FROM projects p
            INNER JOIN user_project_permissions upp
                ON upp.project_id = p.id
            WHERE p.id = ?
              AND upp.user_id = ?
              AND p.active = 1
            LIMIT 1
        `).get(projectId, userId);

        if (!project) {
            return res.status(404).json({
                message: 'Project not found or access denied'
            });
        }

        return res.json(project);

    } catch (error) {
        console.error('Get project error:', error);

        return res.status(500).json({
            message: 'Could not retrieve project'
        });
    }
};


// Create a new project and assign access to all permissions
// granted to its administrator creator.
exports.createProject = (req, res) => {
    const userId = req.user?.userId;

    if (!userId) {
        return res.status(401).json({
            message: 'Could not identify the administrator'
        });
    }

    const name = String(req.body.name || '').trim();
    const description = String(req.body.description || '').trim();
    const client = String(req.body.client || '').trim();
    const reference = String(req.body.reference || '').trim();

    if (!name) {
        return res.status(400).json({
            message: 'Project name is required'
        });
    }

    if (name.length > 150) {
        return res.status(400).json({
            message: 'Project name must be 150 characters or fewer'
        });
    }

    try {
        const create = db.transaction(() => {
            const adminPermission = db.prepare(`
                SELECT id
                FROM permissions
                WHERE name = 'admin'
            `).get();

            if (!adminPermission) {
                throw new Error('Admin permission does not exist');
            }

            const result = db.prepare(`
                INSERT INTO projects (
                    name,
                    description,
                    client,
                    reference,
                    active
                )
                VALUES (?, ?, ?, ?, 1)
            `).run(
                name,
                description || null,
                client || null,
                reference || null
            );

            const projectId = Number(result.lastInsertRowid);

            const permissions = db.prepare(`
                SELECT DISTINCT permission_id
                FROM user_permissions
                WHERE user_id = ?

                UNION

                SELECT id AS permission_id
                FROM permissions
                WHERE name = 'admin'
            `).all(userId);

            const insertAccess = db.prepare(`
                INSERT OR IGNORE INTO user_project_permissions (
                    user_id,
                    permission_id,
                    project_id
                )
                VALUES (?, ?, ?)
            `);

            for (const permission of permissions) {
                insertAccess.run(
                    userId,
                    permission.permission_id,
                    projectId
                );
            }

            return db.prepare(`
                SELECT *
                FROM projects
                WHERE id = ?
            `).get(projectId);
        });

        const project = create();

        return res.status(201).json({
            message: 'Project created successfully',
            project
        });

    } catch (error) {
        console.error('Create project error:', error);

        return res.status(500).json({
            message: 'Could not create project'
        });
    }
};



exports.updateProject = (req, res) => {
    const projectId = Number(req.params.id);

    if (!Number.isInteger(projectId) || projectId <= 0) {
        return res.status(400).json({
            message: 'Invalid project ID'
        });
    }

    const name = String(req.body.name || '').trim();
    const description = String(req.body.description || '').trim();
    const client = String(req.body.client || '').trim();
    const reference = String(req.body.reference || '').trim();
    const active = req.body.active === false || req.body.active === 0
        ? 0
        : 1;

    if (!name) {
        return res.status(400).json({
            message: 'Project name is required'
        });
    }

    if (name.length > 150) {
        return res.status(400).json({
            message: 'Project name must be 150 characters or fewer'
        });
    }

    try {
        const result = db.prepare(`
            UPDATE projects
            SET
                name = ?,
                description = ?,
                client = ?,
                reference = ?,
                active = ?
            WHERE id = ?
        `).run(
            name,
            description || null,
            client || null,
            reference || null,
            active,
            projectId
        );

        if (result.changes === 0) {
            return res.status(404).json({
                message: 'Project not found'
            });
        }

        const project = db.prepare(`
            SELECT *
            FROM projects
            WHERE id = ?
        `).get(projectId);

        return res.json({
            message: 'Project updated successfully',
            project
        });

    } catch (error) {
        console.error('Update project error:', error);

        return res.status(500).json({
            message: 'Could not update project'
        });
    }
};