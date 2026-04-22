import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import { ExternalLink, Video, Calendar, Clock } from "lucide-react";

interface MeetingCardProps {
  url: string;
  isSentByMe: boolean;
  isRtl: boolean;
  date?: string;
  time?: string;
}

export function MeetingCard({ url, isSentByMe, isRtl, date, time }: MeetingCardProps) {
  const isGoogleMeet = url.includes("meet.google.com");
  
  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`max-w-xs md:max-w-sm rounded-[32px] overflow-hidden border ${
        isSentByMe 
          ? "bg-primary text-white border-white/20 shadow-xl shadow-primary/20" 
          : "bg-white border-gray-100 text-gray-900 shadow-xl shadow-black/5"
      } backdrop-blur-xl`}
    >
      <div className={`p-6 flex flex-col gap-4 ${isRtl ? "text-right" : "text-left"}`}>
        <div className="flex items-center gap-4">
          <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${
            isSentByMe ? "bg-white/20" : "bg-primary/10 text-primary"
          }`}>
            <Video size={28} />
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="font-black text-lg tracking-tight truncate leading-tight">
              {isGoogleMeet ? (isRtl ? "اجتماع فيديو Google" : "Google Meet") : (isRtl ? "رابط اجتماع" : "Video Meeting")}
            </h4>
            <p className={`text-[10px] font-black uppercase tracking-widest opacity-60`}>
              {isGoogleMeet ? "meet.google.com" : "External Call"}
            </p>
          </div>
        </div>
        
        <div className={`flex flex-wrap items-center gap-4 py-3 border-y ${
          isSentByMe ? "border-white/10" : "border-gray-50"
        }`}>
           <div className="flex items-center gap-1.5 opacity-80">
              <Calendar size={14} className={isSentByMe ? "text-white" : "text-primary"} />
              <span className="text-[10px] font-black uppercase tracking-wider">{date || (isRtl ? "اليوم" : "Today")}</span>
           </div>
           <div className="flex items-center gap-1.5 opacity-80">
              <Clock size={14} className={isSentByMe ? "text-white" : "text-primary"} />
              <span className="text-[10px] font-black uppercase tracking-wider">{time || "10:30 AM"}</span>
           </div>
        </div>

        <a 
          href={url} 
          target="_blank" 
          rel="noopener noreferrer"
          className={`group flex items-center justify-center gap-2 py-4 px-6 rounded-2xl font-black uppercase text-[10px] tracking-widest transition-all active:scale-95 ${
            isSentByMe 
              ? "bg-white text-primary hover:bg-gray-50" 
              : "bg-primary text-white hover:bg-primary/90 shadow-lg shadow-primary/20"
          }`}
        >
          {isRtl ? "انضم الآن" : "Join Now"}
          <ExternalLink size={16} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
        </a>
      </div>
    </motion.div>
  );
}
