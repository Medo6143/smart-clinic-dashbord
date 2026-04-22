export interface Message {
  id: string;
  chatRoomId: string;
  senderId: string;
  text: string;
  imageUrl: string | null;
  createdAt: Date;
  /** Array of user IDs who soft-deleted this message (per-user deletion) */
  deletedBy?: string[];
}
