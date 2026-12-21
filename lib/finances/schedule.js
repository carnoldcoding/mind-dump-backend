// Finances — the days a Scheduled transaction still owes (spec R26–R28).
//
// A schedule repeats in one of two ways (week-schedules R1): on `days` of each
// month, or every `everyWeeks` weeks counted from `startDate`. A record with no
// `everyWeeks` is monthly, which is every record made before that spec.
//
// A schedule remembers the last date it was recorded through. Every read asks
// it which scheduled days fall after that date and on or before today, so a
// window that has not been opened since the 1st still gets the 1st's pay, dated
// the 1st. A new schedule starts with lastRecorded set to the day before it was
// created, which is all R28 (nothing back-dated) needs.

const { daysInMonth, parts, format, addDays, dayBefore, daysBetween } = require("./dates");

// Every scheduled date in (lastRecorded, today], oldest first. A day the month
// lacks — the 31st in November — falls on the month's last day (R27); two days
// that clamp onto the same date record it once.
function dueDates(schedule, today) {
    if (schedule.lastRecorded >= today) return [];
    return schedule.everyWeeks ? weeklyDates(schedule, today) : monthlyDates(schedule, today);
}

// The first date on the schedule's count from its start that is after `from`.
function firstWeeklyAfter({ everyWeeks, startDate }, from) {
    if (startDate > from) return startDate;
    const step = everyWeeks * 7;
    return addDays(startDate, (Math.floor(daysBetween(startDate, from) / step) + 1) * step);
}

function weeklyDates(schedule, today) {
    const due = [];
    let date = firstWeeklyAfter(schedule, schedule.lastRecorded);
    while (date <= today) {
        due.push(date);
        date = addDays(date, schedule.everyWeeks * 7);
    }
    return due;
}

function monthlyDates(schedule, today) {
    const from = schedule.lastRecorded;
    const due = [];
    let { y, m } = parts(from);
    const end = parts(today);

    while (y < end.y || (y === end.y && m <= end.m)) {
        const last = daysInMonth(y, m);
        const days = [...new Set(schedule.days.map((d) => Math.min(d, last)))].sort((a, b) => a - b);
        for (const d of days) {
            const date = format(y, m, d);
            if (date > from && date <= today) due.push(date);
        }
        m += 1;
        if (m > 12) { m = 1; y += 1; }
    }
    return due;
}

// The next date it will record. Every month has a date for every scheduled day,
// so 62 days always reach the next one.
function nextDue(schedule) {
    const from = schedule.lastRecorded;
    return schedule.everyWeeks ? firstWeeklyAfter(schedule, from) : monthlyDates(schedule, addDays(from, 62))[0];
}

module.exports = { dueDates, nextDue, dayBefore };
