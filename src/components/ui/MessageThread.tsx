import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/providers/AuthProvider';
import { messageService, type Message, type Conversation } from '@/services/MessageService';
import { Button } from './Button';
import { Input } from './Input';
import { LoadingSkeleton } from './LoadingSkeleton';

interface MessageThreadProps {
  conversation: Conversation;
  onBack?: () => void;
}

export function MessageThread({ conversation, onBack }: MessageThreadProps) {
  const { i18n } = useTranslation();
  const isRtl = i18n.language === 'ar';
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const otherParticipant = user?.uid === conversation.participant1Id ? {
    id: conversation.participant2Id,
    name: conversation.participant2Name,
    role: conversation.participant2Role
  } : {
    id: conversation.participant1Id,
    name: conversation.participant1Name,
    role: conversation.participant1Role
  };

  useEffect(() => {
    if (!user?.uid || !otherParticipant.id) return;

    setLoading(true);
    
    // Subscribe to messages
    const unsubscribe = messageService.subscribeToConversation(
      user.uid,
      otherParticipant.id,
      (messageList) => {
        setMessages(messageList);
        setLoading(false);
        
        // Mark messages as read
        const unreadMessages = messageList.filter(msg => 
          msg.receiverId === user.uid && !msg.read
        );
        
        if (unreadMessages.length > 0) {
          messageService.markConversationAsRead(user.uid, otherParticipant.id);
        }
      }
    );

    return () => {
      unsubscribe();
    };
  }, [user?.uid, otherParticipant.id]);

  useEffect(() => {
    // Scroll to bottom when new messages arrive
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !user?.uid || isSending) return;

    setIsSending(true);
    try {
      await messageService.sendMessage({
        senderId: user.uid,
        senderName: user.displayName || 'Unknown',
        senderRole: (user.role === 'superadmin' ? 'admin' : user.role) || 'patient',
        receiverId: otherParticipant.id,
        receiverName: otherParticipant.name,
        receiverRole: otherParticipant.role,
        content: newMessage.trim(),
        messageType: 'text',
      });
      
      setNewMessage('');
      inputRef.current?.focus();
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const formatTime = (timestamp: any) => {
    const date = timestamp?.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (timestamp: any) => {
    const date = timestamp?.toDate ? timestamp.toDate() : new Date(timestamp);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return isRtl ? 'اليوم' : 'Today';
    } else if (date.toDateString() === yesterday.toDateString()) {
      return isRtl ? 'أمس' : 'Yesterday';
    } else {
      return date.toLocaleDateString();
    }
  };

  const groupMessagesByDate = (messages: Message[]) => {
    const groups: { [date: string]: Message[] } = {};
    
    messages.forEach(message => {
      const date = formatDate(message.timestamp);
      if (!groups[date]) {
        groups[date] = [];
      }
      groups[date].push(message);
    });
    
    return groups;
  };

  if (loading) {
    return (
      <div className="flex flex-col h-full">
        <div className="p-4 border-b border-outline-variant/10">
          <LoadingSkeleton variant="card" className="h-12" />
        </div>
        <div className="flex-1 p-4 space-y-4">
          {[1, 2, 3].map((i) => (
            <LoadingSkeleton key={i} variant="card" className="h-16" />
          ))}
        </div>
      </div>
    );
  }

  const messageGroups = groupMessagesByDate(messages);

  return (
    <div className="flex flex-col h-full bg-surface-container-lowest">
      {/* Header */}
      <div className="p-4 border-b border-outline-variant/10 bg-surface-container-low">
        <div className="flex items-center gap-3">
          {onBack && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onBack}
              className="lg:hidden"
            >
              <span className="material-symbols-outlined">arrow_back</span>
            </Button>
          )}
          
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <span className="material-symbols-outlined text-primary">
              {otherParticipant.role === 'doctor' ? 'stethoscope' : 'person'}
            </span>
          </div>
          
          <div className="flex-1 min-w-0">
            <h3 className="font-black text-on-surface truncate">
              {otherParticipant.name}
            </h3>
            <p className="text-xs text-on-surface-variant font-medium capitalize">
              {otherParticipant.role}
              {conversation.appointmentId && ` • ${isRtl ? 'موعد' : 'Appointment'}`}
            </p>
          </div>
          
          <Button
            variant="ghost"
            size="sm"
            className="text-on-surface-variant hover:text-error"
          >
            <span className="material-symbols-outlined">more_vert</span>
          </Button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {Object.entries(messageGroups).map(([date, dateMessages]) => (
          <div key={date}>
            <div className="flex items-center justify-center my-4">
              <div className="bg-surface-container-high px-3 py-1 rounded-full">
                <span className="text-xs text-on-surface-variant font-medium">
                  {date}
                </span>
              </div>
            </div>
            
            <div className="space-y-3">
              {dateMessages.map((message) => {
                const isOwnMessage = message.senderId === user?.uid;
                
                return (
                  <div
                    key={message.id}
                    className={`flex ${isRtl ? 'flex-row' : 'flex-row-reverse'} ${
                      isOwnMessage ? 'justify-start' : 'justify-end'
                    }`}
                  >
                    <div className={`max-w-[70%] ${isOwnMessage ? 'order-2' : 'order-1'}`}>
                      <div
                        className={`px-4 py-2 rounded-2xl ${
                          isOwnMessage
                            ? 'bg-primary text-on-primary rounded-tl-none'
                            : 'bg-surface-container-high text-on-surface rounded-tr-none'
                        }`}
                      >
                        {message.messageType === 'text' && (
                          <p className="text-sm font-medium">{message.content}</p>
                        )}
                        
                        {message.messageType === 'image' && (
                          <div className="space-y-2">
                            <p className="text-sm font-medium">{message.content}</p>
                            {message.attachmentUrl && (
                              <img
                                src={message.attachmentUrl}
                                alt="Shared image"
                                className="rounded-xl max-w-full h-auto cursor-pointer hover:opacity-90 transition-opacity"
                                onClick={() => window.open(message.attachmentUrl, '_blank')}
                              />
                            )}
                          </div>
                        )}
                        
                        {message.messageType === 'document' && (
                          <div className="flex items-center gap-2">
                            <span className="material-symbols-outlined">description</span>
                            <span className="text-sm">{message.attachmentName}</span>
                          </div>
                        )}
                        
                        {message.messageType === 'voice' && (
                          <div className="flex items-center gap-2">
                            <span className="material-symbols-outlined">mic</span>
                            <span className="text-sm">Voice message</span>
                          </div>
                        )}
                      </div>
                      
                      <div className={`flex items-center gap-2 mt-1 px-2 ${
                        isRtl ? 'flex-row-reverse' : 'flex-row'
                      }`}>
                        <span className="text-xs text-on-surface/30 font-medium">
                          {formatTime(message.timestamp)}
                        </span>
                        
                        {isOwnMessage && (
                          <span className="text-xs text-on-surface/30">
                            {message.read ? (
                              <span className="material-symbols-outlined text-xs">done_all</span>
                            ) : (
                              <span className="material-symbols-outlined text-xs">done</span>
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input */}
      <div className="p-4 border-t border-outline-variant/10 bg-surface-container-low">
        <div className="flex items-end gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="text-on-surface-variant"
          >
            <span className="material-symbols-outlined">attach_file</span>
          </Button>
          
          <div className="flex-1">
            <Input
              ref={inputRef}
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder={isRtl ? 'اكتب رسالتك...' : 'Type your message...'}
              className="resize-none"
              disabled={isSending}
            />
          </div>
          
          <Button
            variant="ghost"
            size="sm"
            className="text-on-surface-variant"
          >
            <span className="material-symbols-outlined">mic</span>
          </Button>
          
          <Button
            onClick={handleSendMessage}
            disabled={!newMessage.trim() || isSending}
            className="bg-primary text-on-primary"
          >
            {isSending ? (
              <span className="material-symbols-outlined animate-spin">progress_activity</span>
            ) : (
              <span className="material-symbols-outlined">send</span>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
