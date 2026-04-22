import { auth, db } from "@/lib/firebase/config";
import {
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged as firebaseOnAuthStateChanged,
  type User as FirebaseUser,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import type { AuthRepository } from "@/domain/repositories/AuthRepository";
import type { User } from "@/domain/entities/User";
import type { UserRole } from "@/domain/value-objects/UserRole";
import { Collections } from "@/constants/collections";

export class FirebaseAuthRepository implements AuthRepository {
  async signInWithEmail(email: string, password: string): Promise<User> {
    const result = await signInWithEmailAndPassword(auth, email, password);
    return this.resolveUserProfile(result.user);
  }

  async signInWithGoogle(): Promise<User> {
    throw new Error("Google Sign-In not available in ERP. Use email/password.");
  }

  async signUpWithEmail(): Promise<User> {
    throw new Error("Registration not available in ERP. Contact Super Admin.");
  }

  async signOut(): Promise<void> {
    await firebaseSignOut(auth);
  }

  async getCurrentUser(): Promise<User | null> {
    const firebaseUser = auth.currentUser;
    if (!firebaseUser) return null;
    return this.resolveUserProfile(firebaseUser);
  }

  onAuthStateChanged(callback: (user: User | null) => void): () => void {
    return firebaseOnAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const user = await this.resolveUserProfile(firebaseUser);
        callback(user);
      } else {
        callback(null);
      }
    });
  }

  async getIdTokenClaims(): Promise<{ role: UserRole; clinicId: string | null } | null> {
    const firebaseUser = auth.currentUser;
    if (!firebaseUser) return null;
    const token = await firebaseUser.getIdTokenResult();
    return {
      role: (token.claims.role as UserRole) ?? "admin",
      clinicId: (token.claims.clinicId as string) ?? null,
    };
  }

  private async resolveUserProfile(firebaseUser: FirebaseUser): Promise<User> {
    const userDocRef = doc(db, Collections.USERS, firebaseUser.uid);
    const snap = await getDoc(userDocRef);

    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: snap.id,
        email: (data.email as string) ?? "",
        displayName: (data.displayName as string) ?? "",
        phone: (data.phone as string) ?? null,
        photoURL: (data.photoURL as string) ?? null,
        role: (data.role as string)?.trim().toLowerCase() as UserRole || "admin",
        clinicId: (data.clinicId as string) ?? null,
        languagePrefs: (data.languagePrefs as "en" | "ar") ?? "en",
        createdAt: data.createdAt instanceof Date ? data.createdAt : new Date(),
        updatedAt: data.updatedAt instanceof Date ? data.updatedAt : new Date(),
      };
    }

    return {
      uid: firebaseUser.uid,
      email: firebaseUser.email ?? "",
      displayName: firebaseUser.displayName ?? "",
      phone: null,
      photoURL: null,
      role: "admin",
      clinicId: null,
      languagePrefs: "en",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }
}
