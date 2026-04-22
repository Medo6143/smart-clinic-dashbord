import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

interface CalendarViewProps {
  appointments: Array<{ date: Date | string; status: string }>;
  doctorId?: string;
}

export function CalendarView({ appointments, doctorId }: CalendarViewProps) {
  const { i18n } = useTranslation();
  const isRtl = i18n.language === "ar";
  const navigate = useNavigate();
  
  const [currentDate, setCurrentDate] = useState(new Date());
  
  // Get bookings count per day
  const bookingsByDay = useMemo(() => {
    const counts: Record<string, number> = {};
    appointments.forEach((apt) => {
      const dateObj = typeof apt.date === "string" ? new Date(apt.date) : apt.date;
      const dateStr = dateObj.toISOString().split("T")[0];
      counts[dateStr] = (counts[dateStr] || 0) + 1;
    });
    return counts;
  }, [appointments]);

  // Calendar generation
  const { days, monthName, year } = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startDay = firstDay.getDay(); // 0 = Sunday
    const totalDays = lastDay.getDate();
    
    const days: Array<{ day: number | null; dateStr: string; isCurrentMonth: boolean }> = [];
    
    // Previous month days
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startDay - 1; i >= 0; i--) {
      const d = prevMonthLastDay - i;
      const dateStr = new Date(year, month - 1, d).toISOString().split("T")[0];
      days.push({ day: d, dateStr, isCurrentMonth: false });
    }
    
    // Current month days
    for (let d = 1; d <= totalDays; d++) {
      const dateStr = new Date(year, month, d).toISOString().split("T")[0];
      days.push({ day: d, dateStr, isCurrentMonth: true });
    }
    
    // Next month days
    const remainingDays = 42 - days.length;
    for (let d = 1; d <= remainingDays; d++) {
      const dateStr = new Date(year, month + 1, d).toISOString().split("T")[0];
      days.push({ day: d, dateStr, isCurrentMonth: false });
    }
    
    const monthName = new Intl.DateTimeFormat(isRtl ? "ar-EG" : "en-US", { month: "long" }).format(currentDate);
    
    return { days, monthName, year };
  }, [currentDate, isRtl]);

  const navigateToDay = (dateStr: string) => {
    navigate(`/doctor/appointments?date=${dateStr}`);
  };

  const goToPrevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const goToNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  const todayStr = new Date().toISOString().split("T")[0];

  return (
    <div className="bg-surface-container-lowest rounded-3xl p-6 editorial-shadow border border-outline-variant/10" dir={isRtl ? "rtl" : "ltr"}>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="font-headline font-black text-2xl text-on-surface uppercase tracking-tight">
            {monthName} {year}
          </h2>
          <p className="text-sm text-on-surface-variant font-medium mt-1">
            {isRtl ? "اضغط على يوم لعرض الحجوزات" : "Click a day to view appointments"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={goToPrevMonth}
            className="p-3 rounded-xl bg-surface-container hover:bg-primary hover:text-white transition-all border border-outline-variant/10"
          >
            <span className="material-symbols-outlined">chevron_left</span>
          </button>
          <button
            onClick={goToToday}
            className="px-4 py-2 rounded-xl bg-primary text-white font-bold text-sm hover:bg-primary-container transition-all"
          >
            {isRtl ? "اليوم" : "Today"}
          </button>
          <button
            onClick={goToNextMonth}
            className="p-3 rounded-xl bg-surface-container hover:bg-primary hover:text-white transition-all border border-outline-variant/10"
          >
            <span className="material-symbols-outlined">chevron_right</span>
          </button>
        </div>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 gap-2 mb-4">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day, i) => (
          <div
            key={day}
            className="text-center py-2 text-xs font-black text-on-surface/40 uppercase tracking-widest"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-2">
        {days.map(({ day, dateStr, isCurrentMonth }, i) => {
          const bookingCount = bookingsByDay[dateStr] || 0;
          const isToday = dateStr === todayStr;
          
          return (
            <button
              key={i}
              onClick={() => isCurrentMonth && navigateToDay(dateStr)}
              disabled={!isCurrentMonth}
              className={`
                relative aspect-square rounded-2xl border transition-all duration-200
                ${isCurrentMonth 
                  ? "bg-surface hover:bg-primary hover:text-white hover:border-primary cursor-pointer" 
                  : "bg-transparent opacity-30 cursor-not-allowed"
                }
                ${isToday 
                  ? "border-primary ring-2 ring-primary/20" 
                  : "border-outline-variant/10"
                }
                ${bookingCount > 0 ? "shadow-sm" : ""}
              `}
            >
              {/* Day number */}
              <span className={`font-black text-sm ${isToday ? "text-primary" : ""}`}>
                {day}
              </span>

              {/* Booking count indicator dots */}
              {bookingCount > 0 && (
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-0.5">
                  {Array.from({ length: Math.min(bookingCount, 3) }).map((_, idx) => (
                    <div
                      key={idx}
                      className={`w-1.5 h-1.5 rounded-full ${
                        isCurrentMonth ? "bg-primary" : "bg-on-surface/30"
                      }`}
                    />
                  ))}
                  {bookingCount > 3 && (
                    <span className={`text-[8px] font-black ${isCurrentMonth ? "text-primary" : "text-on-surface/30"}`}>
                      +{bookingCount - 3}
                    </span>
                  )}
                </div>
              )}

              {/* Today indicator */}
              {isToday && (
                <div className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              )}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-6 mt-6 pt-6 border-t border-outline-variant/10">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-primary" />
          <span className="text-xs font-bold text-on-surface/60 uppercase tracking-wider">
            {isRtl ? "يوم مع حجوزات" : "With bookings"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-on-surface/20" />
          <span className="text-xs font-bold text-on-surface/60 uppercase tracking-wider">
            {isRtl ? "يوم بدون حجوزات" : "No bookings"}
          </span>
        </div>
      </div>
    </div>
  );
}
