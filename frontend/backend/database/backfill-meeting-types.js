const db = require('./database');
const { convertSchedule } = require('../services/schedule-calendar.service');

const schedules = db.prepare(`
    SELECT id, project_id, schedule_json
    FROM project_schedules
`).all();

const updateMeeting = db.prepare(`
    UPDATE meetings
    SET meeting_type = ?, cycle = ?
    WHERE id = ?
`);

let updated = 0;
let skipped = 0;

const backfill = db.transaction(() => {
    for (const scheduleRow of schedules) {
        let schedule;

        try {
            schedule = JSON.parse(scheduleRow.schedule_json);
        } catch {
            console.error(`Invalid schedule JSON: ${scheduleRow.id}`);
            continue;
        }

        const entries = convertSchedule(schedule, scheduleRow.id);

        const meetings = db.prepare(`
            SELECT id, solver_client_id, solver_meeting_index
            FROM meetings
            WHERE schedule_id = ?
        `).all(scheduleRow.id);

        const entryMap = new Map(
            entries.map(entry => [
                `${entry.solver_client_id}:${entry.solver_meeting_index}`,
                entry
            ])
        );

        for (const saved of meetings) {
            const entry = entryMap.get(
                `${saved.solver_client_id}:${saved.solver_meeting_index}`
            );

            if (
                !entry ||
                !entry.meeting_type ||
                !Number.isInteger(Number(entry.cycle))
            ) {
                skipped++;
                console.warn(`Could not recover meeting ${saved.id}`);
                continue;
            }

            updateMeeting.run(
                entry.meeting_type,
                Number(entry.cycle),
                saved.id
            );

            updated++;
        }
    }
});

try {
    backfill();

    console.log('Backfill completed.');
    console.log('Updated meetings:', updated);
    console.log('Skipped meetings:', skipped);
} catch (error) {
    console.error('Backfill failed:', error);
    process.exitCode = 1;
}
