const DEFAULT_STREAK_TIME_ZONE = 'Asia/Bangkok';
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export const getStreakTimeZone = (): string => (
    process.env.APP_TIMEZONE || DEFAULT_STREAK_TIME_ZONE
);

/**
 * Returns the calendar date used by the streak system, not a rolling 24-hour window.
 * The default timezone is Asia/Bangkok so the day changes at midnight in Vietnam.
 */
export const getStudyDateKey = (date: Date = new Date()): string => {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: getStreakTimeZone(),
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).formatToParts(date);

    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
};

export const normalizeStudyDate = (value: unknown): string | null => {
    if (typeof value === 'string') {
        const match = value.match(/^\d{4}-\d{2}-\d{2}/);
        return match?.[0] || null;
    }

    if (value instanceof Date && !Number.isNaN(value.getTime())) {
        return value.toISOString().slice(0, 10);
    }

    return null;
};

export const getCalendarDayDifference = (fromDate: string, toDate: string): number => {
    const fromTime = Date.parse(`${fromDate}T00:00:00Z`);
    const toTime = Date.parse(`${toDate}T00:00:00Z`);

    if (!Number.isFinite(fromTime) || !Number.isFinite(toTime)) return 999;
    return Math.round((toTime - fromTime) / MILLISECONDS_PER_DAY);
};
