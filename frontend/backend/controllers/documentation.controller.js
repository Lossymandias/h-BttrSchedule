const db = require('../database/database');
const fs = require('fs');
const path = require('path');

const DOCUMENTATION_ROOT = path.resolve(
    __dirname,
    '..',
    'documentation'
);

function getDocumentationFile(projectId, meetingId) {
    const meeting = db.prepare(`
        SELECT id, project_id, meeting_type, cycle
        FROM meetings
        WHERE id = ? AND project_id = ?
    `).get(projectId ? meetingId : meetingId, projectId);

    if (!meeting) {
        return { error: 'Meeting not found.', status: 404 };
    }

    const meetingType = String(meeting.meeting_type || '').trim();
    const cycle = Number(meeting.cycle);

    if (!/^[a-zA-Z0-9_-]+$/.test(meetingType)) {
        return {
            error: 'This meeting has no valid session type.',
            status: 404
        };
    }

    if (!Number.isInteger(cycle) || cycle < 0) {
        return {
            error: 'This meeting has no valid cycle.',
            status: 404
        };
    }

    // Solver cycles are zero-based: 0 = cycle-1.pdf, 1 = cycle-2.pdf.
    const documentCycle = cycle + 1;

    const filePath = path.resolve(
        DOCUMENTATION_ROOT,
        meetingType,
        `cycle-${documentCycle}.pdf`
    );

    // Ensure the resolved file remains inside the documentation folder.
    if (!filePath.startsWith(DOCUMENTATION_ROOT + path.sep)) {
        return {
            error: 'Invalid documentation path.',
            status: 400
        };
    }

    return {
        meeting,
        filePath,
        fileName: `${meetingType}-cycle-${documentCycle}.pdf`,
        meetingType,
        documentCycle
    };
}

exports.getMeetingDocumentation = (req, res) => {
    try {
        const projectId = Number(req.params.projectId);
        const meetingId = Number(req.params.meetingId);

        if (
            !Number.isInteger(projectId) ||
            !Number.isInteger(meetingId) ||
            projectId <= 0 ||
            meetingId <= 0
        ) {
            return res.status(400).json({
                message: 'Invalid project or meeting ID.'
            });
        }

        const result = getDocumentationFile(projectId, meetingId);

        if (result.error) {
            return res.status(result.status).json({
                message: result.error
            });
        }

        if (!fs.existsSync(result.filePath)) {
            return res.json({
                available: false,
                message: 'No documentation available for this session.',
                meetingType: result.meetingType,
                cycle: result.documentCycle
            });
        }

        return res.json({
            available: true,
            meetingType: result.meetingType,
            cycle: result.documentCycle,
            fileName: result.fileName
        });
    } catch (error) {
        console.error('Documentation lookup error:', error);

        return res.status(500).json({
            message: 'Unable to look up meeting documentation.'
        });
    }
};

exports.downloadMeetingDocumentation = (req, res) => {
    try {
        const projectId = Number(req.params.projectId);
        const meetingId = Number(req.params.meetingId);

        if (
            !Number.isInteger(projectId) ||
            !Number.isInteger(meetingId) ||
            projectId <= 0 ||
            meetingId <= 0
        ) {
            return res.status(400).json({
                message: 'Invalid project or meeting ID.'
            });
        }

        const result = getDocumentationFile(projectId, meetingId);

        if (result.error) {
            return res.status(result.status).json({
                message: result.error
            });
        }

        if (!fs.existsSync(result.filePath)) {
            return res.status(404).json({
                message: 'Documentation PDF not found.'
            });
        }

        return res.download(
            result.filePath,
            result.fileName,
            (error) => {
                if (error) {
                    console.error('PDF download error:', error);

                    if (!res.headersSent) {
                        res.status(500).json({
                            message: 'Unable to download documentation.'
                        });
                    }
                }
            }
        );
    } catch (error) {
        console.error('Documentation download error:', error);

        return res.status(500).json({
            message: 'Unable to download documentation.'
        });
    }
};