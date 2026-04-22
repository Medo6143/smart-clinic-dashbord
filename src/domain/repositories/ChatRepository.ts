import type { ChatRoom } from "../entities/ChatRoom";
import type { Message } from "../entities/Message";

export interface ChatRepository {
  getRooms(userId: string): Promise<ChatRoom[]>;
  getOrCreateRoom(participants: string[], clinicId: string): Promise<string>;
  sendMessage(roomId: string, senderId: string, text: string, imageUrl?: string): Promise<void>;
  subscribeToMessages(
    roomId: string,
    callback: (messages: Message[]) => void
  ): () => void;
  subscribeToRooms(
    userId: string,
    callback: (rooms: ChatRoom[]) => void
  ): () => void;
}
