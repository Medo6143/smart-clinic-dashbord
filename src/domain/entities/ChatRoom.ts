export interface ChatRoom {
  id: string;
  clinicId: string;
  participants: string[];
  lastMessage: string | null;
  updatedAt: Date;
  createdAt: Date;
}
