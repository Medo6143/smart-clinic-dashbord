import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/Button';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';

interface VideoConsultationProps {
  appointmentId: string;
  doctorId: string;
  patientId: string;
  scheduledTime: Date;
  onEnd?: () => void;
}

interface ConsultationState {
  status: 'waiting' | 'connecting' | 'connected' | 'ended' | 'error';
  duration: number;
  participants: {
    local: { audio: boolean; video: boolean; screen: boolean };
    remote: { audio: boolean; video: boolean; screen: boolean };
  };
  quality: 'excellent' | 'good' | 'fair' | 'poor';
  connectionSpeed: number;
}

interface ChatMessage {
  id: string;
  sender: 'local' | 'remote';
  message: string;
  timestamp: Date;
  type: 'text' | 'system';
}

export function VideoConsultation({ 
  appointmentId, 
  doctorId, 
  patientId, 
  scheduledTime, 
  onEnd 
}: VideoConsultationProps) {
  const { i18n } = useTranslation();
  const isRtl = i18n.language === 'ar';
  const { user } = useAuth();
  const [consultationState, setConsultationState] = useState<ConsultationState>({
    status: 'waiting',
    duration: 0,
    participants: {
      local: { audio: true, video: true, screen: false },
      remote: { audio: false, video: false, screen: false }
    },
    quality: 'excellent',
    connectionSpeed: 0
  });
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const isDoctor = user?.uid === doctorId;
  const isPatient = user?.uid === patientId;

  useEffect(() => {
    initializeConsultation();
    return () => cleanupConsultation();
  }, []);

  useEffect(() => {
    if (consultationState.status === 'connected') {
      startTimer();
    } else {
      stopTimer();
    }
  }, [consultationState.status]);

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [chatMessages]);

  const initializeConsultation = async () => {
    try {
      setConsultationState(prev => ({ ...prev, status: 'connecting' }));
      
      // Simulate connection setup
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // In production, initialize WebRTC connection here
      await setupMediaDevices();
      
      setConsultationState(prev => ({ 
        ...prev, 
        status: 'connected',
        quality: 'excellent',
        connectionSpeed: 1.2
      }));

      addSystemMessage(isRtl ? 'تم الاتصال بنجاح' : 'Connected successfully');
    } catch (error) {
      console.error('Failed to initialize consultation:', error);
      setConsultationState(prev => ({ ...prev, status: 'error' }));
      addSystemMessage(isRtl ? 'فشل الاتصال' : 'Connection failed');
    }
  };

  const setupMediaDevices = async () => {
    try {
      // In production, get user media streams
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
      });
      
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
    } catch (error) {
      console.error('Failed to get media devices:', error);
      throw error;
    }
  };

  const cleanupConsultation = () => {
    stopTimer();
    
    // Stop media streams
    if (localVideoRef.current?.srcObject) {
      const stream = localVideoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
    }
  };

  const startTimer = () => {
    timerRef.current = setInterval(() => {
      setConsultationState(prev => ({ ...prev, duration: prev.duration + 1 }));
    }, 1000);
  };

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const toggleAudio = () => {
    setConsultationState(prev => ({
      ...prev,
      participants: {
        ...prev.participants,
        local: {
          ...prev.participants.local,
          audio: !prev.participants.local.audio
        }
      }
    }));
  };

  const toggleVideo = () => {
    setConsultationState(prev => ({
      ...prev,
      participants: {
        ...prev.participants,
        local: {
          ...prev.participants.local,
          video: !prev.participants.local.video
        }
      }
    }));
  };

  const toggleScreenShare = async () => {
    try {
      if (consultationState.participants.local.screen) {
        // Stop screen sharing
        setConsultationState(prev => ({
          ...prev,
          participants: {
            ...prev.participants,
            local: {
              ...prev.participants.local,
              screen: false
            }
          }
        }));
      } else {
        // Start screen sharing
        const screenStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true
        });
        
        setConsultationState(prev => ({
          ...prev,
          participants: {
            ...prev.participants,
            local: {
              ...prev.participants.local,
              screen: true
            }
          }
        }));
        
        // Auto-stop when user ends screen sharing
        screenStream.getVideoTracks()[0].onended = () => {
          toggleScreenShare();
        };
      }
    } catch (error) {
      console.error('Failed to toggle screen share:', error);
    }
  };

  const endConsultation = () => {
    setConsultationState(prev => ({ ...prev, status: 'ended' }));
    addSystemMessage(isRtl ? 'انتهت الاستشارة' : 'Consultation ended');
    
    setTimeout(() => {
      onEnd?.();
    }, 2000);
  };

  const sendMessage = () => {
    if (!newMessage.trim()) return;

    const message: ChatMessage = {
      id: `msg_${Date.now()}`,
      sender: 'local',
      message: newMessage.trim(),
      timestamp: new Date(),
      type: 'text'
    };

    setChatMessages(prev => [...prev, message]);
    setNewMessage('');

    // In production, send message to remote participant
    simulateRemoteResponse();
  };

  const simulateRemoteResponse = () => {
    // Simulate remote participant typing and responding
    setTimeout(() => {
      const responses = isRtl ? [
        'حسناً، أفهم',
        'دعني أرى ذلك',
        'هل يمكنك توضيح ذلك أكثر؟',
        'شكراً للمعلومات'
      ] : [
        'Okay, I see',
        'Let me check that',
        'Can you explain that more?',
        'Thank you for the information'
      ];

      const response: ChatMessage = {
        id: `msg_${Date.now() + 1}`,
        sender: 'remote',
        message: responses[Math.floor(Math.random() * responses.length)],
        timestamp: new Date(),
        type: 'text'
      };

      setChatMessages(prev => [...prev, response]);
    }, 1000 + Math.random() * 2000);
  };

  const addSystemMessage = (message: string) => {
    const systemMessage: ChatMessage = {
      id: `sys_${Date.now()}`,
      sender: 'local',
      message,
      timestamp: new Date(),
      type: 'system'
    };

    setChatMessages(prev => [...prev, systemMessage]);
  };

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  const getQualityColor = (quality: string) => {
    switch (quality) {
      case 'excellent': return 'text-success';
      case 'good': return 'text-primary';
      case 'fair': return 'text-warning';
      case 'poor': return 'text-error';
      default: return 'text-on-surface-variant';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'connected': return 'text-success';
      case 'connecting': return 'text-warning';
      case 'waiting': return 'text-primary';
      case 'ended': return 'text-on-surface-variant';
      case 'error': return 'text-error';
      default: return 'text-on-surface-variant';
    }
  };

  if (consultationState.status === 'waiting') {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-surface-container-lowest p-8">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
            <span className="material-symbols-outlined text-3xl text-primary">videocam</span>
          </div>
          <h3 className="font-black text-xl text-on-surface">
            {isRtl ? 'في انتظار بدء الاستشارة' : 'Waiting for consultation to start'}
          </h3>
          <p className="text-on-surface-variant">
            {isRtl ? 'سيبدأ الطبيب الاستشارة في الوقت المحدد' : 'The doctor will start the consultation at the scheduled time'}
          </p>
          <div className="text-sm text-on-surface-40">
            {scheduledTime.toLocaleString()}
          </div>
          <Button onClick={endConsultation} variant="outline">
            {isRtl ? 'إلغاء' : 'Cancel'}
          </Button>
        </div>
      </div>
    );
  }

  if (consultationState.status === 'error') {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-surface-container-lowest p-8">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-error/10 flex items-center justify-center mx-auto">
            <span className="material-symbols-outlined text-3xl text-error">error</span>
          </div>
          <h3 className="font-black text-xl text-error">
            {isRtl ? 'فشل الاتصال' : 'Connection Failed'}
          </h3>
          <p className="text-on-surface-variant">
            {isRtl ? 'لم نتمكن من إعداد الاتصال. يرجى المحاولة مرة أخرى.' : 'Could not establish connection. Please try again.'}
          </p>
          <div className="flex gap-2">
            <Button onClick={initializeConsultation}>
              {isRtl ? 'إعادة المحاولة' : 'Retry'}
            </Button>
            <Button onClick={endConsultation} variant="outline">
              {isRtl ? 'إنهاء' : 'End'}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-surface-container-lowest">
      {/* Header */}
      <div className="flex items-center justify-between p-4 bg-surface-container-low border-b border-outline-variant/10">
        <div className="flex items-center gap-3">
          <div className={`w-3 h-3 rounded-full ${
            consultationState.status === 'connected' ? 'bg-success' :
            consultationState.status === 'connecting' ? 'bg-warning animate-pulse' :
            'bg-error'
          }`} />
          
          <div>
            <h3 className="font-bold text-on-surface">
              {isDoctor ? (isRtl ? 'المريض' : 'Patient') : (isRtl ? 'الدكتور' : 'Doctor')}
            </h3>
            <div className="flex items-center gap-2 text-sm">
              <span className={`font-medium ${getStatusColor(consultationState.status)}`}>
                {consultationState.status}
              </span>
              <span className="text-on-surface-40">•</span>
              <span className="text-on-surface-40 font-medium">
                {formatDuration(consultationState.duration)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 text-sm">
            <span className="material-symbols-outlined text-xs">signal_cellular_alt</span>
            <span className={`font-medium ${getQualityColor(consultationState.quality)}`}>
              {consultationState.quality}
            </span>
          </div>
          
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowSettings(!showSettings)}
          >
            <span className="material-symbols-outlined">settings</span>
          </Button>
        </div>
      </div>

      {/* Video Area */}
      <div className="flex-1 relative bg-black">
        {/* Remote Video (Main) */}
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className="w-full h-full object-cover"
          muted={false}
        />
        
        {/* Local Video (Picture-in-Picture) */}
        <div className="absolute top-4 right-4 w-32 h-24 bg-surface-container-high rounded-lg overflow-hidden border-2 border-surface-container-lowest">
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
          />
        </div>

        {/* Connection Status Overlay */}
        {consultationState.status === 'connecting' && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50">
            <div className="text-center text-white">
              <span className="material-symbols-outlined text-4xl animate-spin mb-2">progress_activity</span>
              <p className="font-medium">{isRtl ? 'جاري الاتصال...' : 'Connecting...'}</p>
            </div>
          </div>
        )}

        {/* Recording Indicator */}
        {isRecording && (
          <div className="absolute top-4 left-4 flex items-center gap-2 bg-error/90 text-white px-3 py-1 rounded-full">
            <span className="w-2 h-2 bg-white rounded-full animate-pulse"></span>
            <span className="text-xs font-medium">REC</span>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="p-4 bg-surface-container-low border-t border-outline-variant/10">
        <div className="flex items-center justify-center gap-2">
          <Button
            variant={consultationState.participants.local.audio ? 'solid' : 'outline'}
            size="sm"
            onClick={toggleAudio}
            className={consultationState.participants.local.audio ? 'bg-success text-on-success' : ''}
          >
            <span className="material-symbols-outlined">
              {consultationState.participants.local.audio ? 'mic' : 'mic_off'}
            </span>
          </Button>
          
          <Button
            variant={consultationState.participants.local.video ? 'solid' : 'outline'}
            size="sm"
            onClick={toggleVideo}
            className={consultationState.participants.local.video ? 'bg-primary text-on-primary' : ''}
          >
            <span className="material-symbols-outlined">
              {consultationState.participants.local.video ? 'videocam' : 'videocam_off'}
            </span>
          </Button>
          
          <Button
            variant={consultationState.participants.local.screen ? 'solid' : 'outline'}
            size="sm"
            onClick={toggleScreenShare}
            className={consultationState.participants.local.screen ? 'bg-secondary text-on-secondary' : ''}
          >
            <span className="material-symbols-outlined">screen_share</span>
          </Button>
          
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsChatOpen(!isChatOpen)}
          >
            <span className="material-symbols-outlined">chat</span>
          </Button>
          
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsRecording(!isRecording)}
            className={isRecording ? 'text-error' : ''}
          >
            <span className="material-symbols-outlined">
              {isRecording ? 'radio_button_checked' : 'radio_button_unchecked'}
            </span>
          </Button>
          
          <Button
            variant="danger"
            size="sm"
            onClick={endConsultation}
          >
            <span className="material-symbols-outlined">call_end</span>
          </Button>
        </div>
      </div>

      {/* Chat Panel */}
      {isChatOpen && (
        <div className="absolute bottom-20 right-4 w-80 h-96 bg-surface-container-low rounded-2xl border border-outline-variant/10 shadow-2xl flex flex-col">
          <div className="p-4 border-b border-outline-variant/10">
            <h4 className="font-bold text-on-surface">
              {isRtl ? 'الدردشة' : 'Chat'}
            </h4>
          </div>
          
          <div ref={chatContainerRef} className="flex-1 overflow-y-auto p-4 space-y-2">
            {chatMessages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.sender === 'local' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[70%] px-3 py-2 rounded-lg ${
                    message.type === 'system'
                      ? 'bg-surface-container-high text-on-surface-variant text-xs text-center'
                      : message.sender === 'local'
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-high text-on-surface'
                  }`}
                >
                  <p className="text-sm">{message.message}</p>
                  <p className="text-xs opacity-70 mt-1">
                    {message.timestamp.toLocaleTimeString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
          
          <div className="p-4 border-t border-outline-variant/10">
            <div className="flex gap-2">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
                placeholder={isRtl ? 'اكتب رسالة...' : 'Type a message...'}
                className="flex-1 px-3 py-2 bg-surface-container-high rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <Button size="sm" onClick={sendMessage}>
                <span className="material-symbols-outlined">send</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
