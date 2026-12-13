
const db = require('../database/database');
const { convertSchedule } = require('../services/schedule-calendar.service');

exports.getMeetings = (req, res) => {
    try {
        const projectId = Number(req.params.projectId);

        const scheduleRow = db.prepare(`
            SELECT id, version, schedule_json, created_at
            FROM project_schedules
            WHERE project_id = ?
            ORDER BY version DESC
            LIMIT 1
        `).get(projectId);

        if (!scheduleRow) {
            return res.json({
                scheduleId: null,
                version: null,
                meetings: []
            });
        }

        let schedule;

        try {
            schedule = JSON.parse(scheduleRow.schedule_json);
        } catch {
            return res.status(500).json({
                error: 'The saved schedule contains invalid JSON'
            });
        }

        const entries = convertSchedule(schedule, scheduleRow.id);

        const createdMeetings = db.prepare(`
            SELECT *
            FROM meetings
            WHERE schedule_id = ?
        `).all(scheduleRow.id);

        const createdByEntry = new Map(
            createdMeetings.map(meeting => [
                `${meeting.solver_client_id}:${meeting.solver_meeting_index}`,
                meeting
            ])
        );

        let result = entries.map(entry => {
            const saved = createdByEntry.get(
                `${entry.solver_client_id}:${entry.solver_meeting_index}`
            );

            return {
                ...entry,

                id: saved?.id ?? null,
                has_been_created: Boolean(saved),
                has_happened: Boolean(saved?.has_happened),

                description: saved?.description ?? '',
                location: saved?.location ?? null,

                // Prefer the saved database values when available.
                meeting_type: saved?.meeting_type ?? entry.meeting_type,
                cycle: saved?.cycle ?? entry.cycle
            };
        });

        const { date, client, order } = req.query;

        if (date) {
            result = result.filter(
                entry => entry.meeting_date === date
            );
        }

        if (client) {
            result = result.filter(
                entry => entry.client === client
            );
        }

        if (order === 'client') {
            result.sort((a, b) =>
                a.client.localeCompare(b.client) ||
                a.meeting_date.localeCompare(b.meeting_date) ||
                a.meeting_time.localeCompare(b.meeting_time)
            );
        } else {
            result.sort((a, b) =>
                a.meeting_date.localeCompare(b.meeting_date) ||
                a.meeting_time.localeCompare(b.meeting_time)
            );
        }

        return res.json({
            scheduleId: scheduleRow.id,
            version: scheduleRow.version,
            meetings: result
        });

    } catch (error) {
        console.error('Get meetings error:', error);

        return res.status(500).json({
            error: 'Could not retrieve meetings'
        });
    }
};


exports.getClients = (req, res) => {
    try {
        const scheduleRow = db.prepare(`
            SELECT id, schedule_json
            FROM project_schedules
            WHERE project_id = ?
            ORDER BY version DESC
            LIMIT 1
        `).get(req.params.projectId);

        if (!scheduleRow) {
            return res.json([]);
        }

        const schedule = JSON.parse(scheduleRow.schedule_json);

        return res.json(
            (schedule.clients || []).map(client => client.name)
        );

    } catch (error) {
        console.error('Get clients error:', error);

        return res.status(500).json({
            error: 'Could not retrieve clients'
        });
    }
};


exports.createScheduledMeeting = (req, res) => {
    const projectId = Number(req.params.projectId);
    const scheduleId = Number(req.params.scheduleId);
    const { clientId, meetingIndex } = req.params;

    const index = Number(meetingIndex);

    if (
        !Number.isInteger(projectId) ||
        !Number.isInteger(scheduleId) ||
        !Number.isInteger(index) ||
        projectId <= 0 ||
        scheduleId <= 0 ||
        index < 0
    ) {
        return res.status(400).json({
            error: 'Invalid project, schedule or meeting ID'
        });
    }

    try {
        const scheduleRow = db.prepare(`
            SELECT id, schedule_json
            FROM project_schedules
            WHERE id = ?
            AND project_id = ?
        `).get(scheduleId, projectId);

        if (!scheduleRow) {
            return res.status(404).json({
                error: 'Schedule not found'
            });
        }

        const schedule = JSON.parse(scheduleRow.schedule_json);

        const client = (schedule.clients || []).find(
            item => item.id === clientId
        );

        if (
            !client ||
            !client.meetings ||
            !client.meetings[index]
        ) {
            return res.status(404).json({
                error: 'Scheduled meeting not found'
            });
        }

        const entry = convertSchedule(schedule, scheduleId).find(
            item =>
                item.solver_client_id === clientId &&
                item.solver_meeting_index === index
        );

        if (!entry) {
            return res.status(400).json({
                error: 'Could not convert scheduled meeting'
            });
        }

        // Make sure the converted entry contains valid documentation fields.
        const meetingType = String(entry.meeting_type || '').trim();
        const cycle = Number(entry.cycle);

        if (
            !/^[a-zA-Z0-9_-]+$/.test(meetingType) ||
            !Number.isInteger(cycle) ||
            cycle < 0
        ) {
            return res.status(400).json({
                error: 'Scheduled meeting has an invalid type or cycle'
            });
        }

        const create = db.transaction(() => {
            const existing = db.prepare(`
                SELECT *
                FROM meetings
                WHERE schedule_id = ?
                AND solver_client_id = ?
                AND solver_meeting_index = ?
            `).get(scheduleId, clientId, index);

            if (existing) {
                return {
                    created: false,
                    meeting: existing
                };
            }

            const resources = Array.isArray(entry.resources)
                ? entry.resources
                : [];

            const description = [
                `Generated from schedule #${scheduleId}.`,
                `Type: ${meetingType}.`,
                `Cycle: ${cycle}.`,
                `Resources: ${resources.join(', ') || 'None'}.`
            ].join(' ');

            const result = db.prepare(`
                INSERT INTO meetings (
                    project_id,
                    client,
                    title,
                    description,
                    meeting_date,
                    meeting_time,
                    location,
                    has_happened,
                    schedule_id,
                    solver_client_id,
                    solver_meeting_index,
                    meeting_type,
                    cycle
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
            `).run(
                projectId,
                entry.client,
                entry.title,
                description,
                entry.meeting_date,
                entry.meeting_time,
                null,
                scheduleId,
                clientId,
                index,
                meetingType,
                cycle
            );

            const meeting = db.prepare(`
                SELECT *
                FROM meetings
                WHERE id = ?
            `).get(result.lastInsertRowid);

            return {
                created: true,
                meeting
            };
        });

        const result = create();

        return res.status(result.created ? 201 : 200).json({
            message: result.created
                ? 'Meeting created successfully'
                : 'This scheduled meeting was already created',
            ...result
        });

    } catch (error) {
        console.error('Create scheduled meeting error:', error);

        return res.status(500).json({
            error: 'Could not create meeting'
        });
    }
};


// Existing database meeting detail.
exports.getMeeting = (req, res) => {
    try {
        const meeting = db.prepare(`
            SELECT *
            FROM meetings
            WHERE id = ?
            AND project_id = ?
        `).get(req.params.id, req.params.projectId);

        if (!meeting) {
            return res.status(404).json({
                message: 'Meeting not found'
            });
        }

        return res.json(meeting);

    } catch (error) {
        console.error('Get meeting error:', error);

        return res.status(500).json({
            message: 'Could not retrieve meeting'
        });
    }
};


// Update an existing database meeting.
exports.updateMeeting = (req, res) => {
    try {
        const existing = db.prepare(`
            SELECT *
            FROM meetings
            WHERE id = ?
            AND project_id = ?
        `).get(req.params.id, req.params.projectId);

        if (!existing) {
            return res.status(404).json({
                message: 'Meeting not found'
            });
        }

        const {
            client,
            title,
            description,
            meeting_date,
            meeting_time,
            location,
            has_happened
        } = req.body;

        // Preserve the saved values if the client doesn't send these fields.
        const meetingType =
            req.body.meeting_type !== undefined
                ? String(req.body.meeting_type).trim()
                : existing.meeting_type;

        const cycle =
            req.body.cycle !== undefined
                ? Number(req.body.cycle)
                : existing.cycle;

        if (
            meetingType !== null &&
            meetingType !== undefined &&
            meetingType !== '' &&
            !/^[a-zA-Z0-9_-]+$/.test(meetingType)
        ) {
            return res.status(400).json({
                message: 'Invalid meeting type'
            });
        }

        if (
            cycle !== null &&
            cycle !== undefined &&
            (!Number.isInteger(cycle) || cycle < 0)
        ) {
            return res.status(400).json({
                message: 'Invalid meeting cycle'
            });
        }

        const result = db.prepare(`
            UPDATE meetings
            SET
                client = ?,
                title = ?,
                description = ?,
                meeting_date = ?,
                meeting_time = ?,
                location = ?,
                has_happened = ?,
                meeting_type = ?,
                cycle = ?
            WHERE id = ?
            AND project_id = ?
        `).run(
            client ?? existing.client,
            title ?? existing.title,
            description ?? existing.description,
            meeting_date ?? existing.meeting_date,
            meeting_time ?? existing.meeting_time,
            location ?? existing.location,
            has_happened === undefined
                ? existing.has_happened
                : (has_happened ? 1 : 0),
            meetingType,
            cycle,
            req.params.id,
            req.params.projectId
        );

        if (!result.changes) {
            return res.status(404).json({
                message: 'Meeting not found'
            });
        }

        return res.json({
            message: 'Meeting updated successfully'
        });

    } catch (error) {
        console.error('Update meeting error:', error);

        return res.status(500).json({
            message: 'Could not update meeting'
        });
    }
};
