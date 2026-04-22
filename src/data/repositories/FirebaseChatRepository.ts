import {
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  Timestamp,
  serverTimestamp,
  limit,
  writeBatch,
  arrayUnion,
  arrayRemove,
} from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { Collections } from "@/constants/collections";

export interface ChatRoom {
  id: string;
  participants: string[];
  participantNames?: Record<string, string>;
  clinicId: string;
  appointmentId?: string | null;
  lastMessage: string | null;
  lastSenderId?: string | null;
  /** Map of userId -> ISO timestamp of last read */
  readBy?: Record<string, string>;
  updatedAt: Date;
  createdAt: Date;
}

export interface Message {
  id: string;
  roomId: string;
  senderId: string;
  senderName?: string;
  text: string;
  imageUrl?: string | null;
  type?: "text" | "image" | "system";
  deleted?: boolean;
  deletedAt?: Date | null;
  /** Map of emoji -> array of user UIDs who reacted */
  reactions?: Record<string, string[]>;
  createdAt: Date;
}

export class FirebaseChatRepository {

  /** Get or create a room for a given set of participants within a clinic. */
  async getOrCreateRoom(
    participants: string[],
    clinicId: string,
    opts?: { appointmentId?: string; participantNames?: Record<string, string> }
  ): Promise<string> {
    const sorted = [...participants].sort();
    // Check if room already exists for these participants in this clinic
    const q = query(
      collection(db, Collections.CHAT_ROOMS),
      where("clinicId", "==", clinicId),
      where("participants", "==", sorted),
      limit(1)
    );
    const snap = await getDocs(q);
    if (!snap.empty) return snap.docs[0].id;

    // Create new room
    const roomRef = doc(collection(db, Collections.CHAT_ROOMS));
    await setDoc(roomRef, {
      participants: sorted,
      participantNames: opts?.participantNames ?? {},
      clinicId,
      appointmentId: opts?.appointmentId ?? null,
      lastMessage: null,
      lastSenderId: null,
      readBy: {},
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return roomRef.id;
  }

  /** Subscribe to all rooms for a clinic (clinic admin / doctor view). */
  subscribeToRooms(clinicId: string, callback: (rooms: ChatRoom[]) => void): () => void {
    const q = query(
      collection(db, Collections.CHAT_ROOMS),
      where("clinicId", "==", clinicId),
      orderBy("updatedAt", "desc")
    );
    return onSnapshot(q, (snap) => {
      callback(snap.docs.map(d => this.mapDocToRoom(d.id, d.data())));
    });
  }

  /** Subscribe to rooms where the user is a participant (patient view). */
  subscribeToUserRooms(
    userId: string,
    clinicId: string,
    callback: (rooms: ChatRoom[]) => void
  ): () => void {
    const q = query(
      collection(db, Collections.CHAT_ROOMS),
      where("clinicId", "==", clinicId),
      where("participants", "array-contains", userId),
      orderBy("updatedAt", "desc")
    );
    return onSnapshot(q, (snap) => {
      callback(snap.docs.map(d => this.mapDocToRoom(d.id, d.data())));
    });
  }

  subscribeToMessages(roomId: string, callback: (messages: Message[]) => void): () => void {
    const q = query(
      collection(db, Collections.CHAT_ROOMS, roomId, Collections.MESSAGES),
      orderBy("createdAt", "asc")
    );
    return onSnapshot(q, (snap) => {
      callback(snap.docs.map(d => this.mapDocToMessage(d.id, d.data(), roomId)));
    });
  }

  async sendMessage(
    roomId: string,
    senderId: string,
    text: string,
    opts?: { senderName?: string; imageUrl?: string; type?: Message["type"] }
  ): Promise<void> {
    // Validate room exists and sender is a participant
    const roomSnap = await getDoc(doc(db, Collections.CHAT_ROOMS, roomId));
    if (!roomSnap.exists()) throw new Error("Chat room not found");
    const roomData = roomSnap.data();
    if (!roomData.participants?.includes(senderId)) {
      throw new Error("Sender is not a participant in this room");
    }

    await addDoc(collection(db, Collections.CHAT_ROOMS, roomId, Collections.MESSAGES), {
      roomId,
      senderId,
      senderName: opts?.senderName ?? null,
      text,
      imageUrl: opts?.imageUrl ?? null,
      type: opts?.type ?? "text",
      createdAt: serverTimestamp(),
    });

    await updateDoc(doc(db, Collections.CHAT_ROOMS, roomId), {
      lastMessage: opts?.type === "image" ? "📷 Image" : text,
      lastSenderId: senderId,
      updatedAt: serverTimestamp(),
    });
  }

  /** Mark a room as read by a user (updates readBy timestamp). */
  async markRoomRead(roomId: string, userId: string): Promise<void> {
    await updateDoc(doc(db, Collections.CHAT_ROOMS, roomId), {
      [`readBy.${userId}`]: new Date().toISOString(),
    });
  }

  /** Toggle an emoji reaction on a message. Adds if not present, removes if already reacted. */
  async toggleReaction(roomId: string, messageId: string, emoji: string, userId: string): Promise<void> {
    const msgRef = doc(db, Collections.CHAT_ROOMS, roomId, Collections.MESSAGES, messageId);
    const msgSnap = await getDoc(msgRef);
    if (!msgSnap.exists()) return;
    const reactions: Record<string, string[]> = msgSnap.data().reactions || {};
    const users = reactions[emoji] || [];
    if (users.includes(userId)) {
      // Remove reaction
      await updateDoc(msgRef, { [`reactions.${emoji}`]: arrayRemove(userId) });
    } else {
      // Add reaction
      await updateDoc(msgRef, { [`reactions.${emoji}`]: arrayUnion(userId) });
    }
  }

  /** Soft-delete a message (marks as deleted for both sides). */
  async deleteMessage(roomId: string, messageId: string): Promise<void> {
    const msgRef = doc(db, Collections.CHAT_ROOMS, roomId, Collections.MESSAGES, messageId);
    await updateDoc(msgRef, {
      deleted: true,
      deletedAt: serverTimestamp(),
      text: "",
      imageUrl: null,
    });
  }

  /** Soft-delete a message for the current user only (per-user deletion). */
  async deleteMessageForUser(roomId: string, messageId: string, userId: string): Promise<void> {
    const msgRef = doc(db, Collections.CHAT_ROOMS, roomId, Collections.MESSAGES, messageId);
    await updateDoc(msgRef, {
      deletedBy: arrayUnion(userId),
    });
  }

  /** Delete an entire chat room and all its messages. */
  async deleteRoom(roomId: string): Promise<void> {
    // Delete all messages in batches of 500
    const msgsRef = collection(db, Collections.CHAT_ROOMS, roomId, Collections.MESSAGES);
    const msgsSnap = await getDocs(msgsRef);
    const batch = writeBatch(db);
    msgsSnap.docs.forEach(d => batch.delete(d.ref));
    if (!msgsSnap.empty) await batch.commit();

    // Delete the room itself
    await deleteDoc(doc(db, Collections.CHAT_ROOMS, roomId));
  }

  /** Count unread rooms for a user in a clinic. */
  async getUnreadCount(userId: string, clinicId: string): Promise<number> {
    const q = query(
      collection(db, Collections.CHAT_ROOMS),
      where("clinicId", "==", clinicId),
      where("participants", "array-contains", userId)
    );
    const snap = await getDocs(q);
    let count = 0;
    snap.docs.forEach(d => {
      const data = d.data();
      const readAt = data.readBy?.[userId];
      const updatedAt = data.updatedAt instanceof Timestamp ? data.updatedAt.toDate().toISOString() : data.updatedAt;
      if (!readAt || (updatedAt && updatedAt > readAt)) count++;
    });
    return count;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private mapDocToRoom(id: string, data: Record<string, any>): ChatRoom {
    return {
      ...data,
      id,
      updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt.toDate() : new Date(),
      createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate() : new Date(),
    } as ChatRoom;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private mapDocToMessage(id: string, data: Record<string, any>, roomId: string): Message {
    return {
      ...data,
      id,
      roomId,
      createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate() : new Date(),
    } as Message;
  }
}
