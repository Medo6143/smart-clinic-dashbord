import { useState, useEffect, useCallback } from 'react';
import { db } from '@/lib/firebase/config';
import { collection, query, onSnapshot, addDoc, serverTimestamp, orderBy, doc, updateDoc } from 'firebase/firestore';
import type { Message } from '../data/repositories/FirebaseChatRepository';
import { FirebaseChatRepository } from '../data/repositories/FirebaseChatRepository';
import { Collections } from '@/constants/collections';

const chatRepo = new FirebaseChatRepository();

export function useMessages(roomId: string | null) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!roomId) {
      setMessages([]);
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, Collections.CHAT_ROOMS, roomId, Collections.MESSAGES),
      orderBy('createdAt', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const results: Message[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        results.push({ 
          id: docSnap.id, 
          ...data,
          deleted: data.deleted ?? false,
          reactions: data.reactions ?? {},
          createdAt: data.createdAt?.toDate() || new Date()
        } as Message);
      });
      setMessages(results);
      setLoading(false);
    }, (err) => {
      console.error(err);
      setError('فشل في جلب الرسائل');
      setLoading(false);
    });

    return () => unsubscribe();
  }, [roomId]);

  const sendMessage = async (senderId: string, text: string) => {
    if (!roomId) return;
    try {
      const messagesRef = collection(db, Collections.CHAT_ROOMS, roomId, Collections.MESSAGES);
      await addDoc(messagesRef, {
        senderId,
        text,
        createdAt: serverTimestamp(),
      });

      const roomRef = doc(db, Collections.CHAT_ROOMS, roomId);
      await updateDoc(roomRef, {
        lastMessage: text,
        updatedAt: serverTimestamp(),
      });
    } catch (err: any) {
      throw new Error(err.message);
    }
  };

  const deleteMessage = useCallback(async (messageId: string) => {
    if (!roomId) return;
    await chatRepo.deleteMessage(roomId, messageId);
  }, [roomId]);

  const deleteMessageForUser = useCallback(async (messageId: string, userId: string) => {
    if (!roomId) return;
    await chatRepo.deleteMessageForUser(roomId, messageId, userId);
  }, [roomId]);

  const markRead = useCallback(async (userId: string) => {
    if (!roomId) return;
    await chatRepo.markRoomRead(roomId, userId);
  }, [roomId]);

  const toggleReaction = useCallback(async (messageId: string, emoji: string, userId: string) => {
    if (!roomId) return;
    await chatRepo.toggleReaction(roomId, messageId, emoji, userId);
  }, [roomId]);

  return { messages, loading, error, sendMessage, deleteMessage, deleteMessageForUser, markRead, toggleReaction };
}
