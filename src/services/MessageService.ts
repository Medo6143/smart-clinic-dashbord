import { doc, updateDoc, arrayUnion, onSnapshot, Timestamp, collection, query, orderBy, limit, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';

export interface Message {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: 'doctor' | 'patient' | 'admin';
  receiverId: string;
  receiverName: string;
  receiverRole: 'doctor' | 'patient' | 'admin';
  content: string;
  messageType: 'text' | 'image' | 'document' | 'voice';
  timestamp: Timestamp;
  read: boolean;
  readAt?: Timestamp;
  appointmentId?: string;
  prescriptionId?: string;
  attachmentUrl?: string;
  attachmentName?: string;
  replyTo?: string; // Message ID being replied to
}

export interface Conversation {
  id: string;
  participant1Id: string;
  participant1Name: string;
  participant1Role: 'doctor' | 'patient' | 'admin';
  participant2Id: string;
  participant2Name: string;
  participant2Role: 'doctor' | 'patient' | 'admin';
  lastMessage: Message;
  unreadCount: number;
  updatedAt: Timestamp;
  appointmentId?: string;
  isActive: boolean; // Whether conversation is currently active
}

class MessageService {
  private static instance: MessageService;
  private unsubscribeFunctions: Map<string, () => void> = new Map();

  static getInstance(): MessageService {
    if (!MessageService.instance) {
      MessageService.instance = new MessageService();
    }
    return MessageService.instance;
  }

  // Send a message
  async sendMessage(data: Omit<Message, 'id' | 'timestamp' | 'read'>): Promise<string> {
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const message: Omit<Message, 'id'> = {
      ...data,
      timestamp: Timestamp.now(),
      read: false,
    };

    // Update both sender and receiver conversations
    const conversationId = this.getConversationId(data.senderId, data.receiverId);
    const conversationRef = doc(db, 'conversations', conversationId);
    
    const conversationData = {
      participant1Id: data.senderId,
      participant1Name: data.senderName,
      participant1Role: data.senderRole,
      participant2Id: data.receiverId,
      participant2Name: data.receiverName,
      participant2Role: data.receiverRole,
      lastMessage: { ...message, id: messageId },
      unreadCount: 1,
      updatedAt: Timestamp.now(),
      isActive: true,
      appointmentId: data.appointmentId,
      messages: arrayUnion({ ...message, id: messageId })
    };

    await setDoc(conversationRef, conversationData, { merge: true });

    // Send notification to receiver
    await this.notifyReceiver(data);

    return messageId;
  }

  // Mark message as read
  async markMessageAsRead(messageId: string): Promise<void> {
    const conversationsRef = collection(db, 'conversations');
    const q = query(conversationsRef, orderBy('updatedAt', 'desc'), limit(100));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      snapshot.forEach((doc) => {
        const conversation = doc.data();
        const messages = conversation.messages || [];
        
        const messageIndex = messages.findIndex((msg: any) => msg.id === messageId);
        if (messageIndex !== -1) {
          const updatedMessages = [...messages];
          updatedMessages[messageIndex] = {
            ...updatedMessages[messageIndex],
            read: true,
            readAt: Timestamp.now()
          };
          
          updateDoc(doc.ref, { 
            messages: updatedMessages,
            unreadCount: conversation.unreadCount > 0 ? conversation.unreadCount - 1 : 0
          });
        }
      });
    });
    
    unsubscribe();
  }

  // Mark all messages in conversation as read
  async markConversationAsRead(userId: string, otherUserId: string): Promise<void> {
    const conversationId = this.getConversationId(userId, otherUserId);
    const conversationRef = doc(db, 'conversations', conversationId);
    
    const unsubscribe = onSnapshot(conversationRef, (doc) => {
      if (doc.exists()) {
        const conversation = doc.data();
        const messages = conversation.messages || [];
        
        const updatedMessages = messages.map((msg: any) => 
          msg.receiverId === userId && !msg.read ? 
            { ...msg, read: true, readAt: Timestamp.now() } : msg
        );
        
        updateDoc(conversationRef, { 
          messages: updatedMessages,
          unreadCount: 0
        });
      }
    });
    
    unsubscribe();
  }

  // Subscribe to conversation messages
  subscribeToConversation(
    userId: string,
    otherUserId: string,
    callback: (messages: Message[]) => void
  ): () => void {
    const conversationId = this.getConversationId(userId, otherUserId);
    const conversationRef = doc(db, 'conversations', conversationId);
    
    const unsubscribe = onSnapshot(conversationRef, (doc) => {
      if (doc.exists()) {
        const messages = (doc.data().messages || [])
          .map((msg: any) => ({
            ...msg,
            timestamp: msg.timestamp?.toDate ? 
              new Timestamp(msg.timestamp.seconds, msg.timestamp.nanoseconds) : 
              Timestamp.now()
          }))
          .sort((a: Message, b: Message) => 
            a.timestamp.toMillis() - b.timestamp.toMillis()
          );
        
        callback(messages);
      } else {
        callback([]);
      }
    });

    const subscriptionKey = `${userId}_${otherUserId}`;
    this.unsubscribeFunctions.set(subscriptionKey, unsubscribe);
    
    return unsubscribe;
  }

  // Subscribe to user's conversations
  subscribeToConversations(
    userId: string,
    callback: (conversations: Conversation[]) => void
  ): () => void {
    const conversationsRef = collection(db, 'conversations');
    const q = query(conversationsRef, orderBy('updatedAt', 'desc'));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const userConversations: Conversation[] = [];
      
      snapshot.forEach((doc) => {
        const data = doc.data();
        
        // Check if user is part of this conversation
        if (data.participant1Id === userId || data.participant2Id === userId) {
          const isUserParticipant1 = data.participant1Id === userId;

          const otherParticipant = isUserParticipant1 ? {
            id: data.participant2Id,
            name: data.participant2Name,
            role: data.participant2Role
          } : {
            id: data.participant1Id,
            name: data.participant1Name,
            role: data.participant1Role
          };

          // Use otherParticipant to avoid unused variable warning
          console.log('Conversation with:', otherParticipant.name);

          userConversations.push({
            id: doc.id,
            participant1Id: data.participant1Id,
            participant1Name: data.participant1Name,
            participant1Role: data.participant1Role,
            participant2Id: data.participant2Id,
            participant2Name: data.participant2Name,
            participant2Role: data.participant2Role,
            lastMessage: {
              id: data.lastMessage?.id || '',
              senderId: data.lastMessage?.senderId || '',
              senderName: data.lastMessage?.senderName || '',
              senderRole: data.lastMessage?.senderRole || 'patient',
              receiverId: data.lastMessage?.receiverId || '',
              receiverName: data.lastMessage?.receiverName || '',
              receiverRole: data.lastMessage?.receiverRole || 'patient',
              content: data.lastMessage?.content || '',
              messageType: data.lastMessage?.messageType || 'text',
              timestamp: data.lastMessage?.timestamp?.toDate ? 
                new Timestamp(data.lastMessage.timestamp.seconds, data.lastMessage.timestamp.nanoseconds) : 
                Timestamp.now(),
              read: data.lastMessage?.read || false,
              readAt: data.lastMessage?.readAt,
              appointmentId: data.lastMessage?.appointmentId,
              prescriptionId: data.lastMessage?.prescriptionId,
              attachmentUrl: data.lastMessage?.attachmentUrl,
              attachmentName: data.lastMessage?.attachmentName,
              replyTo: data.lastMessage?.replyTo
            },
            unreadCount: data.unreadCount || 0,
            updatedAt: data.updatedAt?.toDate ? 
              new Timestamp(data.updatedAt.seconds, data.updatedAt.nanoseconds) : 
              Timestamp.now(),
            appointmentId: data.appointmentId,
            isActive: data.isActive !== false
          });
        }
      });
      
      callback(userConversations);
    });

    this.unsubscribeFunctions.set(`conversations_${userId}`, unsubscribe);
    
    return unsubscribe;
  }

  // Get conversation ID (consistent for both participants)
  private getConversationId(userId1: string, userId2: string): string {
    return [userId1, userId2].sort().join('_');
  }

  // Send notification to receiver
  private async notifyReceiver(message: Omit<Message, 'id' | 'timestamp' | 'read'>): Promise<void> {
    // Import notification service to avoid circular dependency
    const { notificationService } = await import('./NotificationService');
    
    await notificationService.createNotification({
      userId: message.receiverId,
      title: `New message from ${message.senderName}`,
      message: message.content.substring(0, 100) + (message.content.length > 100 ? '...' : ''),
      type: 'message',
      priority: 'medium',
      actionUrl: '/messages',
      senderId: message.senderId,
      senderName: message.senderName,
    });
  }

  // Send attachment message
  async sendAttachment(
    senderId: string,
    senderName: string,
    senderRole: 'doctor' | 'patient' | 'admin',
    receiverId: string,
    receiverName: string,
    receiverRole: 'doctor' | 'patient' | 'admin',
    fileUrl: string,
    fileName: string,
    messageType: 'image' | 'document' | 'voice'
  ): Promise<string> {
    return this.sendMessage({
      senderId,
      senderName,
      senderRole,
      receiverId,
      receiverName,
      receiverRole,
      content: `Shared ${messageType}: ${fileName}`,
      messageType,
      attachmentUrl: fileUrl,
      attachmentName: fileName,
    });
  }

  // Reply to a message
  async replyToMessage(
    originalMessageId: string,
    senderId: string,
    senderName: string,
    senderRole: 'doctor' | 'patient' | 'admin',
    receiverId: string,
    receiverName: string,
    receiverRole: 'doctor' | 'patient' | 'admin',
    content: string
  ): Promise<string> {
    return this.sendMessage({
      senderId,
      senderName,
      senderRole,
      receiverId,
      receiverName,
      receiverRole,
      content,
      messageType: 'text',
      replyTo: originalMessageId,
    });
  }

  // Get unread message count for user
  async getUnreadCount(userId: string): Promise<number> {
    return new Promise((resolve) => {
      const conversationsRef = collection(db, 'conversations');
      const q = query(conversationsRef, orderBy('updatedAt', 'desc'));
      
      const unsubscribe = onSnapshot(q, (snapshot) => {
        let totalUnread = 0;
        
        snapshot.forEach((doc) => {
          const data = doc.data();
          
          // Check if user is receiver in this conversation
          if (data.participant1Id === userId || data.participant2Id === userId) {
            totalUnread += data.unreadCount || 0;
          }
        });
        
        resolve(totalUnread);
      });
      
      // Clean up after getting the count
      setTimeout(unsubscribe, 1000);
    });
  }

  // Archive conversation (set as inactive)
  async archiveConversation(userId: string, otherUserId: string): Promise<void> {
    const conversationId = this.getConversationId(userId, otherUserId);
    const conversationRef = doc(db, 'conversations', conversationId);
    
    await updateDoc(conversationRef, {
      isActive: false,
      updatedAt: Timestamp.now()
    });
  }

  // Delete conversation (for both users)
  async deleteConversation(userId: string, otherUserId: string): Promise<void> {
    const conversationId = this.getConversationId(userId, otherUserId);
    const conversationRef = doc(db, 'conversations', conversationId);
    
    await updateDoc(conversationRef, {
      isActive: false,
      deletedBy: arrayUnion(userId),
      updatedAt: Timestamp.now()
    });
  }

  // Clean up all subscriptions
  cleanup(): void {
    this.unsubscribeFunctions.forEach(unsubscribe => unsubscribe());
    this.unsubscribeFunctions.clear();
  }
}

export const messageService = MessageService.getInstance();
