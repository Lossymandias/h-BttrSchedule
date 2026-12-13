const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function addDays(date, amount) {
    const result = new Date(date);
    result.setDate(result.getDate() + amount);
    return result;
}

function formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

function allowedWeekdays(days) {
    const source = Array.isArray(days) && days.length
        ? days
        : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

    return [...new Set(source.map(value => {
        if (typeof value === 'number') {
            return ((value % 7) + 7) % 7;
        }

        return WEEKDAYS.findIndex(
            day => day.toLowerCase() === String(value).slice(0, 3).toLowerCase()
        );
    }).filter(day => day >= 0))].sort((a, b) => a - b);
}

function dateOf(dayNumber, startDate, days) {
    const [year, month, day] = startDate.split('-').map(Number);

    let date = new Date(year, month - 1, day);
    const allowed = allowedWeekdays(days);

    const weekday = date => (date.getDay() + 6) % 7;

    while (!allowed.includes(weekday(date))) {
        date = addDays(date, 1);
    }

    for (let i = 0; i < dayNumber; i++) {
        do {
            date = addDays(date, 1);
        } while (!allowed.includes(weekday(date)));
    }

    return date;
}

function getMeetingInterval(meeting) {
    if (Array.isArray(meeting.quanta) && meeting.quanta.length) {
        const quanta = meeting.quanta;

        // Two values represent an inclusive range in the supplied calendar format.
        if (
            quanta.length === 2 &&
            quanta[1] >= quanta[0] &&
            !meeting.quantaList
        ) {
            return {
                start: quanta[0],
                length: quanta[1] - quanta[0] + 1
            };
        }

        return {
            start: Math.min(...quanta),
            length: quanta.length
        };
    }

    return {
        start: meeting.start,
        length: meeting.length || 1
    };
}

function formatTime(totalMinutes) {
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function convertSchedule(schedule, scheduleId) {
    const startParts = schedule.start.split(':').map(Number);
    const startMinutes = startParts[0] * 60 + startParts[1];
    const quantum = schedule.quantumMinutes || 10;

    const entries = [];

    (schedule.clients || []).forEach(client => {
        (client.meetings || []).forEach((meeting, meetingIndex) => {
            const interval = getMeetingInterval(meeting);

            const start = startMinutes + interval.start * quantum;
            const end = start + interval.length * quantum;

            const date = dateOf(
                meeting.day,
                schedule.startDate,
                schedule.days
            );

            const resources = (meeting.resources || [])
                .map((value, index) => {
                    if (value < 0) return null;

                    const type = schedule.resourceTypes?.[index] || `R${index}`;
                    return `${type} ${value}`;
                })
                .filter(Boolean);

            entries.push({
                schedule_id: scheduleId,
                solver_client_id: client.id,
                solver_meeting_index: meetingIndex,

                client: client.name,
                title: meeting.type || 'Meeting',
                meeting_type: meeting.type || 'Meeting',
                cycle: meeting.cycle ?? 0,

                meeting_date: formatDate(date),
                meeting_time: formatTime(start),
                end_time: formatTime(end),

                resources,
                day: meeting.day
            });
        });
    });

    return entries;
}

module.exports = {
    convertSchedule
};