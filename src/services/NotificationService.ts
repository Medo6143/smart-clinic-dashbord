import { doc, updateDoc, arrayUnion, onSnapshot, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'appointment' | 'prescription' | 'message' | 'system' | 'reminder';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  read: boolean;
  createdAt: Timestamp;
  actionUrl?: string;
  appointmentId?: string;
  prescriptionId?: string;
  senderId?: string;
  senderName?: string;
}

export interface NotificationPreferences {
  email: boolean;
  push: boolean;
  inApp: boolean;
  appointmentReminders: boolean;
  prescriptionAlerts: boolean;
  messageNotifications: boolean;
  systemUpdates: boolean;
}

class NotificationService {
  private static instance: NotificationService;
  private unsubscribeFunctions: Map<string, () => void> = new Map();

  static getInstance(): NotificationService {
    if (!NotificationService.instance) {
      NotificationService.instance = new NotificationService();
    }
    return NotificationService.instance;
  }

  // Create a new notification
  async createNotification(data: Omit<Notification, 'id' | 'createdAt' | 'read'>): Promise<string> {
    const notificationId = `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const notification: Omit<Notification, 'id'> = {
      ...data,
      createdAt: Timestamp.now(),
      read: false,
    };

    const userDocRef = doc(db, 'users', data.userId);
    await updateDoc(userDocRef, {
      notifications: arrayUnion({ ...notification, id: notificationId })
    });

    return notificationId;
  }

  // Mark notification as read
  async markAsRead(userId: string, notificationId: string): Promise<void> {
    const userDocRef = doc(db, 'users', userId);
    
    // Get current notifications to update the specific one
    const unsubscribe = onSnapshot(userDocRef, (doc) => {
      if (doc.exists()) {
        const notifications = doc.data().notifications || [];
        const updatedNotifications = notifications.map((notif: any) => 
          notif.id === notificationId ? { ...notif, read: true } : notif
        );
        
        updateDoc(userDocRef, { notifications: updatedNotifications });
      }
    });
    
    unsubscribe();
  }

  // Mark all notifications as read for a user
  async markAllAsRead(userId: string): Promise<void> {
    const userDocRef = doc(db, 'users', userId);
    
    const unsubscribe = onSnapshot(userDocRef, (doc) => {
      if (doc.exists()) {
        const notifications = doc.data().notifications || [];
        const updatedNotifications = notifications.map((notif: any) => 
          ({ ...notif, read: true })
        );
        
        updateDoc(userDocRef, { notifications: updatedNotifications });
      }
    });
    
    unsubscribe();
  }

  // Delete a notification
  async deleteNotification(userId: string, notificationId: string): Promise<void> {
    const userDocRef = doc(db, 'users', userId);
    
    const unsubscribe = onSnapshot(userDocRef, (doc) => {
      if (doc.exists()) {
        const notifications = doc.data().notifications || [];
        const updatedNotifications = notifications.filter((notif: any) => notif.id !== notificationId);
        
        updateDoc(userDocRef, { notifications: updatedNotifications });
      }
    });
    
    unsubscribe();
  }

  // Subscribe to real-time notifications for a user
  subscribeToNotifications(
    userId: string, 
    callback: (notifications: Notification[]) => void
  ): () => void {
    const userDocRef = doc(db, 'users', userId);
    
    const unsubscribe = onSnapshot(userDocRef, (doc) => {
      if (doc.exists()) {
        const notifications = (doc.data().notifications || [])
          .map((notif: any) => ({
            ...notif,
            createdAt: notif.createdAt?.toMillis() ? 
              new Timestamp(notif.createdAt.seconds, notif.createdAt.nanoseconds) : 
              Timestamp.now()
          }))
          .sort((a: Notification, b: Notification) => 
            b.createdAt.toMillis() - a.createdAt.toMillis()
          );
        
        callback(notifications);
      }
    });

    // Store unsubscribe function for cleanup
    this.unsubscribeFunctions.set(userId, unsubscribe);
    
    return unsubscribe;
  }

  // Unsubscribe from notifications for a user
  unsubscribeFromNotifications(userId: string): void {
    const unsubscribe = this.unsubscribeFunctions.get(userId);
    if (unsubscribe) {
      unsubscribe();
      this.unsubscribeFunctions.delete(userId);
    }
  }

  // Send appointment reminder
  async sendAppointmentReminder(
    userId: string, 
    appointmentId: string, 
    appointmentDate: Date,
    doctorName: string
  ): Promise<void> {
    await this.createNotification({
      userId,
      title: 'Appointment Reminder',
      message: `You have an appointment with Dr. ${doctorName} on ${appointmentDate.toLocaleDateString()} at ${appointmentDate.toLocaleTimeString()}`,
      type: 'reminder',
      priority: 'high',
      actionUrl: `/doctor/appointments`,
      appointmentId,
    });
  }

  // Send prescription notification
  async sendPrescriptionNotification(
    userId: string,
    prescriptionId: string,
    doctorName: string
  ): Promise<void> {
    await this.createNotification({
      userId,
      title: 'New Prescription',
      message: `Dr. ${doctorName} has issued a new prescription for you`,
      type: 'prescription',
      priority: 'medium',
      actionUrl: `/patient/prescriptions`,
      prescriptionId,
      senderId: doctorName,
      senderName: doctorName,
    });
  }

  // Send message notification
  async sendMessageNotification(
    userId: string,
    senderId: string,
    senderName: string,
    message: string
  ): Promise<void> {
    await this.createNotification({
      userId,
      title: 'New Message',
      message: `${senderName}: ${message.substring(0, 100)}${message.length > 100 ? '...' : ''}`,
      type: 'message',
      priority: 'medium',
      actionUrl: `/messages`,
      senderId,
      senderName,
    });
  }

  // Get unread notification count
  async getUnreadCount(userId: string): Promise<number> {
    return new Promise((resolve) => {
      const userDocRef = doc(db, 'users', userId);
      
      const unsubscribe = onSnapshot(userDocRef, (doc) => {
        if (doc.exists()) {
          const notifications = doc.data().notifications || [];
          const unreadCount = notifications.filter((notif: any) => !notif.read).length;
          resolve(unreadCount);
        } else {
          resolve(0);
        }
      });
      
      // Clean up after getting the count
      setTimeout(unsubscribe, 1000);
    });
  }

  // Update notification preferences
  async updateNotificationPreferences(
    userId: string, 
    preferences: Partial<NotificationPreferences>
  ): Promise<void> {
    const userDocRef = doc(db, 'users', userId);
    await updateDoc(userDocRef, {
      notificationPreferences: {
        email: true,
        push: true,
        inApp: true,
        appointmentReminders: true,
        prescriptionAlerts: true,
        messageNotifications: true,
        systemUpdates: false,
        ...preferences
      }
    });
  }

  // Get notification preferences
  async getNotificationPreferences(userId: string): Promise<NotificationPreferences> {
    return new Promise((resolve) => {
      const userDocRef = doc(db, 'users', userId);
      
      const unsubscribe = onSnapshot(userDocRef, (doc) => {
        if (doc.exists()) {
          const prefs = doc.data().notificationPreferences;
          resolve({
            email: true,
            push: true,
            inApp: true,
            appointmentReminders: true,
            prescriptionAlerts: true,
            messageNotifications: true,
            systemUpdates: false,
            ...prefs
          });
        } else {
          resolve({
            email: true,
            push: true,
            inApp: true,
            appointmentReminders: true,
            prescriptionAlerts: true,
            messageNotifications: true,
            systemUpdates: false,
          });
        }
      });
      
      // Clean up after getting preferences
      setTimeout(unsubscribe, 1000);
    });
  }

  // Clean up all subscriptions
  cleanup(): void {
    this.unsubscribeFunctions.forEach(unsubscribe => unsubscribe());
    this.unsubscribeFunctions.clear();
  }
}

export const notificationService = NotificationService.getInstance();
