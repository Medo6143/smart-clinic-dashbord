import { db } from "@/lib/firebase/config";
import { 
  doc, 
  onSnapshot, 
  updateDoc, 
  serverTimestamp,
  type Unsubscribe 
} from "firebase/firestore";
import { Collections } from "@/constants/collections";
import type { User } from "@/domain/entities/User";

export class FirebasePresenceRepository {
  /**
   * Subscribes to a user's presence data in real-time.
   */
  subscribeToUserPresence(userId: string, onUpdate: (data: Partial<User>) => void): Unsubscribe {
    const userRef = doc(db, Collections.USERS, userId);
    return onSnapshot(userRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        onUpdate({
          lastOnlineAt: data.lastOnlineAt,
          isOnline: this.isUserOnline(data.lastOnlineAt),
        });
      }
    });
  }

  /**
   * Updates the current user's presence.
   */
  async updatePresence(userId: string): Promise<void> {
    const userRef = doc(db, Collections.USERS, userId);
    await updateDoc(userRef, {
      lastOnlineAt: new Date().toISOString(),
      lastOnlineServerTime: serverTimestamp(),
    });
  }

  /**
   * Helper to determine if a user is online based on their last activity.
   * Threshold: 3 minutes.
   */
  isUserOnline(lastOnlineAt: string | null | undefined): boolean {
    if (!lastOnlineAt) return false;
    const lastActive = new Date(lastOnlineAt).getTime();
    const now = new Date().getTime();
    const diffMins = (now - lastActive) / (1000 * 60);
    return diffMins < 3;
  }
}
