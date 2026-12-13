
const db = require('../database/database');
const { solveSchedule } = require('../services/solver.service');

async function generateSchedule(req, res) {
    const projectId = Number(req.params.projectId);
    const userId = req.user?.userId;
    const problem = req.body;

    if (!userId) {
        return res.status(401).json({
            error: 'User ID missing from authentication token'
        });
    }

    if (!Number.isInteger(projectId) || projectId <= 0) {
        return res.status(400).json({
            error: 'Invalid project ID'
        });
    }

    if (
        !problem ||
        typeof problem !== 'object' ||
        Array.isArray(problem)
    ) {
        return res.status(400).json({
            error: 'The request body must be a JSON object'
        });
    }

    try {
        // Send the input to the solver.
        const solverResponse = await solveSchedule(problem);

        if (
            !solverResponse ||
            !Object.prototype.hasOwnProperty.call(
                solverResponse,
                'result'
            )
        ) {
            return res.status(502).json({
                error: 'The solver response does not contain a result'
            });
        }

        const schedule = solverResponse.result;

        if (schedule === null || schedule === undefined) {
            return res.status(502).json({
                error: 'The solver returned an empty schedule'
            });
        }

        // Save the schedule as the next project version.
        const saveSchedule = db.transaction(() => {
            const versionRow = db.prepare(`
                SELECT COALESCE(MAX(version), 0) + 1 AS nextVersion
                FROM project_schedules
                WHERE project_id = ?
            `).get(projectId);

            const version = versionRow.nextVersion;

            const insert = db.prepare(`
                INSERT INTO project_schedules (
                    project_id,
                    version,
                    schedule_json,
                    input_json,
                    solver_hash,
                    created_by
                )
                VALUES (?, ?, ?, ?, ?, ?)
            `);

            const result = insert.run(
                projectId,
                version,
                JSON.stringify(schedule),
                JSON.stringify(problem),
                solverResponse.hash || null,
                userId
            );

            return {
                id: result.lastInsertRowid,
                version
            };
        });

        const saved = saveSchedule();

        return res.status(201).json({
            message: 'Schedule generated and saved successfully',
            scheduleId: saved.id,
            version: saved.version,
            status: schedule.status || solverResponse.status || 'unknown',
            result: schedule
        });

    } catch (error) {
        console.error('Schedule generation error:', error);

        return res.status(502).json({
            error: 'Could not generate the schedule',
            details: error.message
        });
    }
}

module.exports = {
    generateSchedule
};
