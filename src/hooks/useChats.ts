import { useState, useEffect } from 'react';
import type { ChatRoom } from '../data/repositories/FirebaseChatRepository';
import { FirebaseChatRepository } from '../data/repositories/FirebaseChatRepository';

const chatRepo = new FirebaseChatRepository();

export function useChats(clinicId: string | null) {
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!clinicId) {
      setRooms([]);
      setLoading(false);
      return;
    }

    const unsubscribe = chatRepo.subscribeToRooms(clinicId, (updatedRooms) => {
      setRooms(updatedRooms);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [clinicId]);

  return { rooms, loading };
}
