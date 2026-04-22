/**
 * SlotGenerationService
 * Generates available time slots for a given doctor on a given date,
 * constrained by both clinic working hours and doctor schedule.
 */

export interface DayHours {
  open: string;  // "HH:mm"
  close: string; // "HH:mm"
}

export interface ClinicWorkingHours {
  [dayName: string]: DayHours | null; // null = closed
}

export interface DoctorSchedule {
  doctorId: string;
  clinicId: string;
  /** Days the doctor is available, e.g. ["Sunday","Monday"] */
  availableDays: string[];
  /** Start time within clinic hours, e.g. "10:00" */
  startTime: string;
  /** End time within clinic hours, e.g. "14:00" */
  endTime: string;
  /** Session duration in minutes */
  sessionDurationMinutes: number;
  /** Break periods, e.g. [{ start: "12:00", end: "12:30" }] */
  breaks: { start: string; end: string }[];
  /** Date-specific overrides; key = "YYYY-MM-DD", value = null (off) or DayHours */
  dateOverrides: Record<string, DayHours | null>;
}

export interface TimeSlot {
  time: string;       // "HH:mm"
  available: boolean;
  slotId: string;     // unique: "YYYY-MM-DD_HH:mm"
}

const DAY_NAMES = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];

function parseTime(timeStr: string): number {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
}

function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60).toString().padStart(2, "0");
  const m = (minutes % 60).toString().padStart(2, "0");
  return `${h}:${m}`;
}

/**
 * Returns an array of slots for a doctor on a specific date,
 * excluding already-booked slots passed in `bookedTimes`.
 */
export function generateSlots(
  date: Date,
  clinicHours: ClinicWorkingHours,
  schedule: DoctorSchedule,
  bookedTimes: string[] = []
): TimeSlot[] {
  const dayName = DAY_NAMES[date.getDay()];
  const dateKey = date.toISOString().split("T")[0];

  // 1. Check doctor date override
  const override = schedule.dateOverrides?.[dateKey];
  if (override === null) return []; // doctor explicitly off this day

  // 2. Determine effective doctor window
  const doctorDay = override ?? {
    start: schedule.startTime,
    end: schedule.endTime,
  };

  // 3. Check clinic availability
  const clinicDay = clinicHours[dayName];
  if (!clinicDay) return []; // clinic closed

  // 4. Check doctor available days (only if no date override)
  if (!override && !schedule.availableDays.includes(dayName)) return [];

  // 5. Compute the intersection of clinic hours and doctor window
  const effectiveStart = Math.max(
    parseTime(clinicDay.open),
    parseTime((doctorDay as any).start ?? schedule.startTime)
  );
  const effectiveEnd = Math.min(
    parseTime(clinicDay.close),
    parseTime((doctorDay as any).end ?? schedule.endTime)
  );

  if (effectiveStart >= effectiveEnd) return [];

  // 6. Build break set (in minutes from midnight)
  const breakMinutes = new Set<number>();
  for (const br of schedule.breaks ?? []) {
    const brStart = parseTime(br.start);
    const brEnd = parseTime(br.end);
    for (let t = brStart; t < brEnd; t++) {
      breakMinutes.add(t);
    }
  }

  // 7. Generate slots
  const slots: TimeSlot[] = [];
  const duration = schedule.sessionDurationMinutes || 30;

  for (let t = effectiveStart; t + duration <= effectiveEnd; t += duration) {
    const timeStr = formatTime(t);
    const slotId = `${dateKey}_${timeStr}`;

    // Skip if slot overlaps with break
    let overlapsBreak = false;
    for (let bt = t; bt < t + duration; bt++) {
      if (breakMinutes.has(bt)) { overlapsBreak = true; break; }
    }
    if (overlapsBreak) continue;

    // Skip past slots
    const now = new Date();
    const slotDateTime = new Date(date);
    slotDateTime.setHours(Math.floor(t / 60), t % 60, 0, 0);
    if (slotDateTime <= now) continue;

    slots.push({
      time: timeStr,
      available: !bookedTimes.includes(timeStr),
      slotId,
    });
  }

  return slots;
}

/**
 * Returns true if the clinic is open on the given date.
 */
export function isClinicOpenOn(date: Date, clinicHours: ClinicWorkingHours): boolean {
  const dayName = DAY_NAMES[date.getDay()];
  return !!clinicHours[dayName];
}

/**
 * Returns true if the doctor is available on the given date.
 */
export function isDoctorAvailableOn(date: Date, schedule: DoctorSchedule): boolean {
  const dayName = DAY_NAMES[date.getDay()];
  const dateKey = date.toISOString().split("T")[0];
  const override = schedule.dateOverrides?.[dateKey];
  if (override === null) return false;
  if (override) return true;
  return schedule.availableDays.includes(dayName);
}

/**
 * Returns the next N available dates for a doctor (from today).
 */
export function getNextAvailableDates(
  schedule: DoctorSchedule,
  clinicHours: ClinicWorkingHours,
  count: number = 14
): Date[] {
  const dates: Date[] = [];
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  cursor.setDate(cursor.getDate() + 1); // start from tomorrow

  let iterations = 0;
  while (dates.length < count && iterations < 60) {
    iterations++;
    if (isClinicOpenOn(cursor, clinicHours) && isDoctorAvailableOn(cursor, schedule)) {
      dates.push(new Date(cursor));
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  return dates;
}
