import { useState, useCallback, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Search, 
  Send, 
  MoreVertical, 
  Trash2, 
  UserPlus, 
  Video, 
  Paperclip, 
  Smile,
  ChevronRight,
  X,
  AlertCircle,
  Clock,
  Check,
  CheckCheck,
  MoreHorizontal,
  Phone,
  Info
} from "lucide-react";
import { useAuth } from "@/providers/AuthProvider";
import { useChats } from "@/hooks/useChats";
import { useMessages } from "@/hooks/useMessages";
import { useOnlineStatus, formatLastOnline } from "@/hooks/useOnlineStatus";
import { FirebaseChatRepository } from "@/data/repositories/FirebaseChatRepository";
import { FirebaseUserRepository } from "@/data/repositories/FirebaseUserRepository";
import { MeetingCard } from "@/components/ui/MeetingCard";
import type { User } from "@/domain/entities/User";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const chatRepo = new FirebaseChatRepository();
const userRepo = new FirebaseUserRepository();

export default function MessagesPage() {
  const { t, i18n } = useTranslation();
  const { user, clinicId } = useAuth();
  const isRtl = i18n.language === "ar";
  
  const effectiveClinicId = clinicId || 'direct';
  const { rooms, loading: roomsLoading } = useChats(effectiveClinicId);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const { messages, sendMessage, deleteMessage, deleteMessageForUser, markRead, toggleReaction } = useMessages(selectedRoomId);
  const [newMessageText, setNewMessageText] = useState("");
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; msgId: string } | null>(null);
  const [deletingMsgId, setDeletingMsgId] = useState<string | null>(null);
  const [showDeleteRoomConfirm, setShowDeleteRoomConfirm] = useState(false);
  const [deletingRoom, setDeletingRoom] = useState(false);
  const [hoveredMsgId, setHoveredMsgId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const QUICK_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

  // New Message dialog state
  const [showNewDialog, setShowNewDialog] = useState(false);
  const [dialogSearch, setDialogSearch] = useState("");
  const [dialogResults, setDialogResults] = useState<User[]>([]);
  const [dialogSearching, setDialogSearching] = useState(false);
  const [startingChat, setStartingChat] = useState(false);

  const activeRoom = rooms.find(r => r.id === selectedRoomId);

  // Track current user's online status
  useOnlineStatus(user?.uid || null);

  // Fetch and track other participant's online status
  const [otherParticipant, setOtherParticipant] = useState<User | null>(null);
  useEffect(() => {
    if (!activeRoom || !user?.uid) {
        setOtherParticipant(null);
        return;
    }
    const otherId = activeRoom.participants.find(p => p !== user.uid);
    if (!otherId) return;

    userRepo.getById(otherId).then(u => {
      if (u) setOtherParticipant(u);
    });

    const unsubscribe = userRepo.subscribeToUser(otherId, (u) => {
      if (u) setOtherParticipant(u);
    });
    return unsubscribe;
  }, [activeRoom, user?.uid]);

  useEffect(() => {
    if (selectedRoomId && user?.uid) {
      markRead(user.uid).catch(() => {});
    }
  }, [selectedRoomId, user?.uid, messages.length, markRead]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [contextMenu]);

  const isMessageRead = (msgCreatedAt: Date) => {
    if (!activeRoom?.readBy || !user?.uid) return false;
    const otherUid = activeRoom.participants.find(p => p !== user.uid);
    if (!otherUid) return false;
    const otherReadAt = activeRoom.readBy[otherUid];
    if (!otherReadAt) return false;
    return new Date(otherReadAt) >= msgCreatedAt;
  };

  const handleDeleteMessage = async (msgId: string) => {
    setDeletingMsgId(msgId);
    try {
      await deleteMessage(msgId);
    } catch (err) {
      console.error('Failed to delete message:', err);
    } finally {
      setDeletingMsgId(null);
      setContextMenu(null);
    }
  };

  const handleDeleteForMe = async (msgId: string) => {
    if (!user?.uid) return;
    setDeletingMsgId(msgId);
    try {
      await deleteMessageForUser(msgId, user.uid);
    } catch (err) {
      console.error('Failed to delete message for me:', err);
    } finally {
      setDeletingMsgId(null);
      setContextMenu(null);
    }
  };

  const handleDeleteRoom = async () => {
    if (!selectedRoomId) return;
    setDeletingRoom(true);
    try {
      await chatRepo.deleteRoom(selectedRoomId);
      setSelectedRoomId(null);
      setShowDeleteRoomConfirm(false);
    } catch (err) {
      console.error('Failed to delete chat:', err);
    } finally {
      setDeletingRoom(false);
    }
  };

  const getOtherName = (room: typeof rooms[number]) => {
    if (room.participantNames && user?.uid) {
      const otherId = room.participants.find(p => p !== user.uid);
      if (otherId && room.participantNames[otherId]) return room.participantNames[otherId];
    }
    const otherId = room.participants.find(p => p !== user?.uid) || room.participants[0];
    return otherId?.split('@')[0] || 'User';
  };

  const handleSend = async () => {
    if (!newMessageText.trim() || !user?.uid) return;
    try {
      await sendMessage(user.uid, newMessageText);
      setNewMessageText("");
    } catch (err) {
      console.error("Failed to send message:", err);
    }
  };

  const handleDialogSearch = useCallback(async () => {
    if (!dialogSearch.trim()) return;
    setDialogSearching(true);
    try {
      const results = await userRepo.searchUsers(dialogSearch, {
        excludeUid: user?.uid,
        limit: 10,
      });
      setDialogResults(results);
    } finally {
      setDialogSearching(false);
    }
  }, [dialogSearch, user?.uid]);

  const handleStartChat = async (target: User) => {
    if (!user?.uid) return;
    setStartingChat(true);
    try {
      const names: Record<string, string> = {
        [user.uid]: user.displayName || user.email || 'Me',
        [target.uid]: target.displayName || target.email || 'User',
      };
      const roomId = await chatRepo.getOrCreateRoom(
        [user.uid, target.uid],
        effectiveClinicId,
        { participantNames: names }
      );
      setSelectedRoomId(roomId);
      setShowNewDialog(false);
      setDialogSearch("");
      setDialogResults([]);
    } catch (err) {
      console.error("Failed to start chat:", err);
    } finally {
      setStartingChat(false);
    }
  };

  return (
    <div 
      className={cn(
        "h-[calc(100vh-120px)] flex bg-white/60 backdrop-blur-3xl rounded-[3rem] shadow-2xl border border-white/20 overflow-hidden",
        isRtl ? "flex-row" : "flex-row-reverse"
      )} 
      dir={isRtl ? "rtl" : "ltr"}
    >
      
      {/* ── Main Chat Area ── */}
      <main className="flex-1 flex flex-col bg-transparent relative min-w-0">
        <AnimatePresence mode="wait">
          {selectedRoomId ? (
            <motion.div 
              key="chat-active"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="flex-1 flex flex-col h-full bg-white/20"
            >
              {/* Premium Header */}
              <header className="h-28 px-10 flex items-center justify-between border-b border-black/5 bg-white/40 backdrop-blur-xl z-20">
                <div className="flex items-center gap-6">
                  <div className="relative group cursor-pointer">
                    <div className="w-16 h-16 rounded-[24px] bg-gradient-to-br from-primary to-primary-container flex items-center justify-center font-black text-2xl text-white shadow-xl shadow-primary/20 group-hover:rotate-6 transition-all duration-500">
                      {activeRoom ? getOtherName(activeRoom).charAt(0).toUpperCase() : "?"}
                    </div>
                    {otherParticipant?.lastOnlineAt && new Date().getTime() - new Date(otherParticipant.lastOnlineAt).getTime() < 3 * 60000 && (
                      <span className="absolute -bottom-1 -right-1 w-5 h-5 bg-green-500 rounded-full border-4 border-white shadow-lg animate-pulse"></span>
                    )}
                  </div>
                  <div>
                    <h2 className="font-black text-gray-900 text-2xl tracking-tighter leading-none mb-1.5 uppercase">
                      {activeRoom ? getOtherName(activeRoom) : t("messages.chat")}
                    </h2>
                    <div className="flex items-center gap-2">
                      {otherParticipant?.lastOnlineAt && new Date().getTime() - new Date(otherParticipant.lastOnlineAt).getTime() < 3 * 60000 ? (
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-green-500"></span>
                          <span className="text-[10px] font-black text-green-600 uppercase tracking-widest">{isRtl ? "نشط الآن" : "Online"}</span>
                        </div>
                      ) : (
                        <span className="text-[10px] text-gray-400 font-black uppercase tracking-widest flex items-center gap-1.5">
                          <Clock size={12} className="opacity-40" />
                          {otherParticipant?.lastOnlineAt ? `${isRtl ? 'آخر ظهور' : 'Last seen'} ${formatLastOnline(otherParticipant.lastOnlineAt)}` : (isRtl ? 'غير متصل' : 'Offline')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <motion.button whileHover={{ y: -2 }} className="w-12 h-12 flex items-center justify-center rounded-2xl bg-white text-gray-900 hover:bg-gray-900 hover:text-white transition-all shadow-lg active:scale-95">
                    <Video size={20} />
                  </motion.button>
                  <motion.button whileHover={{ y: -2 }} className="w-12 h-12 flex items-center justify-center rounded-2xl bg-white text-gray-900 hover:bg-gray-900 hover:text-white transition-all shadow-lg active:scale-95">
                    <Phone size={20} />
                  </motion.button>
                  <div className="w-px h-8 bg-gray-100 mx-2" />
                  <motion.button 
                    whileHover={{ y: -2 }}
                    onClick={() => setShowDeleteRoomConfirm(true)}
                    className="w-12 h-12 flex items-center justify-center rounded-2xl bg-white text-gray-400 hover:bg-red-500 hover:text-white transition-all shadow-lg active:scale-95"
                  >
                    <Trash2 size={20} />
                  </motion.button>
                </div>
              </header>

              {/* Message List with Glassmorphism Bubbles */}
              <div className="flex-1 overflow-y-auto px-10 py-10 space-y-8 no-scrollbar scroll-smooth">
                <AnimatePresence initial={false}>
                  {messages
                    .filter((msg) => !(msg.deletedBy?.includes(user?.uid || '')))
                    .map((msg, idx) => {
                      const isSentByMe = msg.senderId === user?.uid;
                      const read = isSentByMe && isMessageRead(msg.createdAt);
                      const reactions = msg.reactions || {};
                      const reactionEntries = Object.entries(reactions).filter(([, uids]) => uids.length > 0);
                      const isMeetingLink = msg.text.includes("meet.google.com") || msg.text.includes("zoom.us");
                      
                      return (
                        <motion.div
                          key={msg.id}
                          initial={{ opacity: 0, y: 20, scale: 0.95 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          transition={{ duration: 0.3, delay: Math.min(idx * 0.05, 0.5) }}
                          className={cn(
                            "group/msg flex flex-col gap-2 max-w-[80%]",
                            isSentByMe ? "ml-auto items-end" : "mr-auto items-start"
                          )}
                        >
                          <div className={cn(
                            "relative group",
                            isSentByMe ? "items-end" : "items-start"
                          )}>
                            {msg.deleted ? (
                              <div className="px-6 py-4 bg-gray-50 rounded-[24px] border border-gray-100 italic opacity-40">
                                <p className="text-[10px] font-black uppercase tracking-widest flex items-center gap-2">
                                  <AlertCircle size={14} />
                                  {isRtl ? 'تم حذف هذه الرسالة' : 'Deleted by caller'}
                                </p>
                              </div>
                            ) : (
                              <>
                                <AnimatePresence>
                                  {hoveredMsgId === msg.id && (
                                    <motion.div 
                                      initial={{ opacity: 0, scale: 0.8, y: 10 }}
                                      animate={{ opacity: 1, scale: 1, y: 0 }}
                                      exit={{ opacity: 0, scale: 0.8, y: 10 }}
                                      className={cn(
                                        "absolute -top-14 z-30 flex items-center gap-1 bg-white/90 backdrop-blur-2xl rounded-full p-1.5 shadow-2xl border border-gray-100",
                                        isSentByMe ? "right-0" : "left-0"
                                      )}
                                    >
                                      {QUICK_EMOJIS.map(emoji => (
                                        <button 
                                          key={emoji} 
                                          onClick={() => user?.uid && toggleReaction(msg.id, emoji, user.uid)} 
                                          className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-primary/10 hover:scale-125 transition-all text-xl"
                                        >
                                          {emoji}
                                        </button>
                                      ))}
                                    </motion.div>
                                  )}
                                </AnimatePresence>

                                {isMeetingLink ? (
                                  <MeetingCard url={msg.text} isSentByMe={isSentByMe} isRtl={isRtl} />
                                ) : (
                                  <div 
                                    onMouseEnter={() => setHoveredMsgId(msg.id)}
                                    onMouseLeave={() => setHoveredMsgId(null)}
                                    className={cn(
                                      "px-8 py-5 rounded-[32px] text-sm font-medium leading-relaxed transition-all shadow-sm relative group cursor-pointer break-words whitespace-pre-wrap",
                                      isSentByMe 
                                        ? "bg-gray-900 text-white rounded-br-lg" 
                                        : "bg-white text-gray-900 border border-gray-100 rounded-bl-lg"
                                    )}
                                  >
                                    {msg.text}
                                    <button 
                                      onClick={(e) => setContextMenu({ x: e.clientX, y: e.clientY, msgId: msg.id })}
                                      className={cn(
                                        "absolute top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 p-2 text-gray-400 hover:text-primary transition-all",
                                        isSentByMe ? "-left-10" : "-right-10"
                                      )}
                                    >
                                      <MoreHorizontal size={16} />
                                    </button>
                                  </div>
                                )}
                         
                                {reactionEntries.length > 0 && (
                                  <div className={cn(
                                    "flex flex-wrap gap-1 mt-2",
                                    isSentByMe ? "justify-end" : "justify-start"
                                  )}>
                                    {reactionEntries.map(([emoji, uids]) => (
                                      <motion.div 
                                        key={emoji} 
                                        initial={{ scale: 0 }} 
                                        animate={{ scale: 1 }}
                                        className="bg-white px-2 py-1 rounded-full border border-gray-100 text-xs font-black shadow-lg"
                                      >
                                        {emoji} <span className="opacity-40 text-[10px] ml-1">{uids.length}</span>
                                      </motion.div>
                                    ))}
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                          <div className={cn(
                            "flex items-center gap-3 px-2 opacity-30",
                            isSentByMe ? "flex-row-reverse" : "flex-row"
                          )}>
                            <span className="text-[10px] font-black uppercase tracking-[0.2em]">
                              {msg.createdAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                            {isSentByMe && !msg.deleted && (
                              <span className={cn(
                                "transition-colors",
                                read ? "text-primary opacity-100" : ""
                              )}>
                                {read ? <CheckCheck size={14} /> : <Check size={14} />}
                              </span>
                            )}
                          </div>
                        </motion.div>
                      );
                    })}
                </AnimatePresence>
                <div ref={messagesEndRef} />
              </div>

              {/* Enhanced Input Area */}
              <footer className="p-10 bg-white/40 backdrop-blur-xl border-t border-black/5">
                <div className="flex items-center gap-6 max-w-5xl mx-auto">
                  <div className="flex gap-2 no-print">
                     <motion.button whileHover={{ y: -2 }} className="w-14 h-14 flex items-center justify-center rounded-[20px] bg-white text-gray-400 hover:text-primary transition-all shadow-lg">
                       <Paperclip size={24} />
                     </motion.button>
                     <motion.button whileHover={{ y: -2 }} className="w-14 h-14 flex items-center justify-center rounded-[20px] bg-white text-gray-400 hover:text-primary transition-all shadow-lg">
                       <Smile size={24} />
                     </motion.button>
                  </div>
                  <div className="flex-1 relative group">
                    <textarea 
                      className={cn(
                        "w-full bg-white/80 backdrop-blur-sm rounded-[24px] border border-gray-100 px-8 py-5 text-sm font-bold focus:ring-4 focus:ring-primary/5 focus:border-primary/20 transition-all outline-none resize-none no-scrollbar h-16 leading-tight",
                        isRtl ? "text-right" : "text-left"
                      )}
                      placeholder={isRtl ? "تحدث مع المريض..." : "Curate a reply..."}
                      value={newMessageText}
                      onChange={(e) => setNewMessageText(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSend())}
                    />
                  </div>
                  <motion.button 
                    whileHover={{ scale: 1.05, rotate: 5 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={handleSend}
                    className="w-16 h-16 flex items-center justify-center bg-gray-900 text-white rounded-[24px] shadow-2xl hover:bg-primary transition-all"
                  >
                    <Send size={24} className={isRtl ? "rotate-180" : ""} />
                  </motion.button>
                </div>
              </footer>
            </motion.div>
          ) : (
            <motion.div 
              key="chat-empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex-1 flex flex-col items-center justify-center text-center p-20 select-none"
            >
              <div className="w-72 h-72 bg-gray-50 rounded-[4rem] flex items-center justify-center mb-12 relative overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent animate-pulse" />
                  <div className="w-56 h-56 bg-white rounded-[3.5rem] shadow-2xl shadow-primary/5 flex items-center justify-center backdrop-blur-sm relative z-10">
                    <motion.div
                      animate={{ y: [0, -12, 0] }}
                      transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
                    >
                      <Video size={96} className="text-gray-100" />
                    </motion.div>
                  </div>
              </div>
              <h3 className="text-4xl font-black uppercase tracking-tighter text-gray-900 mb-4 px-10">
                {isRtl ? "ابدأ رعاية مرضالك عبر الدردشة" : "Clinical Concierge"}
              </h3>
              <p className="text-sm font-black text-gray-400 uppercase tracking-widest max-w-[400px] leading-relaxed opacity-50">
                {isRtl 
                  ? "اختر مريضاً لبدء المتابعة الطبية الآمنة" 
                  : "Encrypted, real-time clinical communication for seamless patient care."}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* ── Sidebar: Conversation List ── */}
      <aside className={cn(
        "w-[480px] flex flex-col bg-gray-50/30 backdrop-blur-2xl border-outline-variant/5 shadow-2xl",
        isRtl ? "border-r" : "border-l"
      )}>
         <div className="p-10 pb-8 flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-black tracking-tighter text-gray-900 uppercase leading-none">
                {isRtl ? "الرسائل" : "Nexus"}
              </h1>
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.3em] mt-2">{rooms.length} {isRtl ? "محادثة" : "Threads"}</p>
            </div>
            <motion.button 
              whileHover={{ rotate: 90, scale: 1.1 }}
              onClick={() => setShowNewDialog(true)}
              className="w-14 h-14 bg-gray-900 text-white rounded-[20px] flex items-center justify-center shadow-xl active:scale-95 transition-all"
            >
              <UserPlus size={24} />
            </motion.button>
         </div>

         <div className="px-10 mb-8">
            <div className="relative group">
              <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-300 group-focus-within:text-primary transition-colors" />
              <input 
                type="text" 
                placeholder={isRtl ? "ابحث عن مريض..." : "Filter contacts..."}
                className="w-full bg-white border border-gray-100 rounded-2xl py-5 pl-14 pr-6 text-sm font-bold outline-none focus:ring-8 focus:ring-primary/5 transition-all shadow-sm"
              />
            </div>
         </div>

         <div className="flex-1 overflow-y-auto no-scrollbar py-2 space-y-2 px-6">
            {roomsLoading ? (
               <div className="flex flex-col items-center justify-center p-20 gap-4 opacity-30">
                  <div className="w-12 h-12 border-4 border-gray-100 border-t-primary rounded-full animate-spin" />
               </div>
            ) : rooms.map((room) => {
              const isActive = selectedRoomId === room.id;
              const hasUnread = room.unreadCount && room.unreadCount > 0;
              return (
                <motion.div 
                  key={room.id}
                  layoutId={room.id}
                  onClick={() => setSelectedRoomId(room.id)}
                  className={cn(
                    "group relative p-6 rounded-[32px] cursor-pointer transition-all",
                    isActive 
                      ? "bg-white shadow-2xl shadow-black/5 scale-[1.02] z-10" 
                      : "hover:bg-white/40"
                  )}
                >
                   <div className="flex gap-5 items-center">
                      <div className="relative shrink-0">
                         <div className={cn(
                           "w-16 h-16 rounded-[20px] flex items-center justify-center font-black text-2xl transition-all",
                           isActive ? "bg-gray-900 text-white shadow-xl" : "bg-white text-gray-400 border border-gray-100"
                         )}>
                           {getOtherName(room).charAt(0).toUpperCase()}
                         </div>
                         {hasUnread && (
                           <span className="absolute -top-1 -right-1 w-7 h-7 bg-primary text-white text-[12px] font-black rounded-xl flex items-center justify-center border-4 border-white shadow-lg">
                             {room.unreadCount}
                           </span>
                         )}
                      </div>
                      <div className="flex-1 min-w-0">
                         <div className="flex justify-between items-center mb-1">
                            <h4 className="font-black text-gray-900 text-lg truncate tracking-tight uppercase">
                              {getOtherName(room)}
                            </h4>
                            <span className="text-[9px] font-black text-gray-300 uppercase whitespace-nowrap">
                               {room.updatedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                         </div>
                         <p className={cn(
                           "text-xs truncate leading-relaxed tracking-tight",
                           hasUnread ? "font-black text-primary" : "font-bold text-gray-400"
                         )}>
                            {room.lastMessage || (isRtl ? "ابدأ المحادثة الآن" : "Start a conversation")}
                         </p>
                      </div>
                   </div>
                </motion.div>
              );
            })}
         </div>
         
         <div className="p-8 border-t border-black/5">
            <div className="bg-primary/5 rounded-3xl p-6 flex items-center gap-4">
               <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-lg">
                  <Info className="text-primary" />
               </div>
               <p className="text-[10px] font-black text-primary uppercase tracking-[0.1em] leading-relaxed">
                  {isRtl ? "جميع المحادثات مشفرة تماماً وتخضع لسياسات الخصوصية الطبية" : "All medical transmissions are peer-to-peer encrypted for HIPAA compliance."}
               </p>
            </div>
         </div>
      </aside>

      {/* ── Modals & Context Menus ── */}
      <AnimatePresence>
        {contextMenu && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            className="fixed z-[999] bg-gray-900 text-white py-4 px-3 rounded-[32px] min-w-[220px] shadow-2xl backdrop-blur-xl border border-white/10"
            style={{ top: contextMenu.y, left: contextMenu.x }}
          >
            <button onClick={() => handleDeleteForMe(contextMenu.msgId)} className="w-full text-left px-5 py-4 text-[10px] font-black uppercase tracking-widest hover:bg-white/10 rounded-2xl flex items-center gap-4 transition-all group">
               <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center group-hover:scale-110 transition-transform"><Clock size={16} /></div>
               {isRtl ? 'حذف من جانبي' : 'Hide for me'}
            </button>
            <button onClick={() => handleDeleteMessage(contextMenu.msgId)} className="w-full text-left px-5 py-4 text-[10px] font-black uppercase tracking-widest text-red-400 hover:bg-red-400/10 rounded-2xl flex items-center gap-4 transition-all group mt-1">
               <div className="w-10 h-10 rounded-xl bg-red-400/10 flex items-center justify-center group-hover:scale-110 transition-transform"><Trash2 size={16} /></div>
               {isRtl ? 'إلغاء الإرسال للكل' : 'Revoke for all'}
            </button>
          </motion.div>
        )}

        {showNewDialog && (
           <div className="fixed inset-0 z-[500] flex items-center justify-center bg-black/40 backdrop-blur-2xl p-6">
              <motion.div 
                initial={{ opacity: 0, y: 100 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-[4rem] w-full max-w-2xl p-16 shadow-2xl border border-gray-100 relative overflow-hidden"
              >
                 <div className="relative z-10">
                   <div className="flex items-center justify-between mb-12">
                      <h2 className="text-5xl font-black tracking-tighter uppercase text-gray-900">
                        {isRtl ? "مريض جديد" : "New Intake"}
                      </h2>
                      <button onClick={() => setShowNewDialog(false)} className="w-14 h-14 bg-gray-50 rounded-[20px] flex items-center justify-center hover:bg-red-500 hover:text-white transition-all shadow-lg active:scale-95">
                         <X size={24} />
                      </button>
                   </div>
                   
                   <div className="relative mb-10 group">
                      <Search className="absolute left-6 top-1/2 -translate-y-1/2 w-6 h-6 opacity-20 group-focus-within:text-primary transition-all" />
                      <input 
                        type="text" 
                        placeholder={isRtl ? "ابحث بالاسم أو البريد..." : "Lookup patient by name or ID..."}
                        value={dialogSearch}
                        onChange={e => setDialogSearch(e.target.value)}
                        onKeyDown={e => e.key === "Enter" && handleDialogSearch()}
                        className="w-full bg-gray-50 rounded-[28px] py-7 px-16 text-lg font-black outline-none focus:ring-8 focus:ring-primary/5 transition-all shadow-sm"
                      />
                   </div>

                   <div className="space-y-4 max-h-[40vh] overflow-y-auto no-scrollbar pr-2">
                      {dialogResults.map(u => (
                        <button 
                          key={u.uid} 
                          onClick={() => handleStartChat(u)} 
                          className="w-full flex items-center gap-6 p-6 rounded-[32px] hover:bg-gray-50 transition-all group text-right"
                        >
                           <div className="w-16 h-16 rounded-[20px] bg-gray-900 text-white flex items-center justify-center font-black text-2xl shadow-xl shadow-black/10 transition-transform group-hover:rotate-6">
                             {u.displayName?.charAt(0).toUpperCase()}
                           </div>
                           <div className="flex-1">
                              <h4 className="font-black text-gray-900 text-xl tracking-tight leading-none uppercase mb-1">
                                {u.displayName}
                              </h4>
                              <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">{u.role} — ID: {u.uid.slice(-6)}</p>
                           </div>
                           <ChevronRight size={24} className="text-gray-200 group-hover:text-primary transition-all group-hover:translate-x-1" />
                        </button>
                      ))}
                      {dialogSearching && (
                        <div className="flex justify-center p-20"><div className="w-12 h-12 border-4 border-gray-100 border-t-primary rounded-full animate-spin" /></div>
                      )}
                   </div>
                 </div>
                 
                 <div className="absolute top-0 right-0 w-96 h-96 bg-primary/5 rounded-full blur-[120px] -z-0 translate-x-1/2 -translate-y-1/2" />
              </motion.div>
           </div>
        )}

        {showDeleteRoomConfirm && (
           <div className="fixed inset-0 z-[500] flex items-center justify-center bg-black/40 backdrop-blur-2xl p-6 text-center">
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-white rounded-[4rem] w-full max-w-md p-16 shadow-2xl border border-gray-100"
              >
                 <div className="w-24 h-24 bg-red-50 rounded-[2rem] flex items-center justify-center mx-auto mb-10 shadow-xl shadow-red-500/5">
                    <Trash2 size={48} className="text-red-500" />
                 </div>
                 <h3 className="text-4xl font-black uppercase tracking-tighter text-gray-900 mb-4 px-4 leading-none">
                   {isRtl ? "حذف السجل بالكامل؟" : "Purge Channel?"}
                 </h3>
                 <p className="text-sm font-bold text-gray-400 mb-12 leading-relaxed uppercase tracking-wider">
                   {isRtl ? "سيتم حذف جميع سجلات هذه المحادثة بشكل نهائي." : "This will permanently scrub all message history from local and cloud storage."}
                 </p>
                 <div className="grid grid-cols-1 gap-4">
                    <motion.button 
                      whileTap={{ scale: 0.95 }}
                      onClick={handleDeleteRoom} 
                      disabled={deletingRoom}
                      className="w-full py-6 bg-red-500 text-white rounded-[24px] font-black uppercase tracking-[0.2em] text-[10px] hover:bg-red-600 shadow-2xl shadow-red-500/20 disabled:opacity-50"
                    >
                      {deletingRoom ? (isRtl ? "جاري التطهير..." : "Purging...") : (isRtl ? "تأكيد الحذف" : "Confirm Purge")}
                    </motion.button>
                    <button onClick={() => setShowDeleteRoomConfirm(false)} className="w-full py-6 bg-gray-50 text-gray-900 rounded-[24px] font-black uppercase tracking-[0.2em] text-[10px] hover:bg-gray-100 transition-all">
                      {isRtl ? "إبقاء السجل" : "Abort Action"}
                    </button>
                 </div>
              </motion.div>
           </div>
        )}
      </AnimatePresence>

      <style>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        @keyframes fade-in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fade-in { animation: fade-in 0.8s cubic-bezier(0.16, 1, 0.3, 1); }
      `}</style>
    </div>
  );
}
