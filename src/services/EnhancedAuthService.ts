import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  type User as FirebaseUser
} from 'firebase/auth';
import { auth } from '@/lib/firebase/config';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';

export interface TwoFactorSetup {
  secret: string;
  qrCode: string;
  backupCodes: string[];
}

export interface SecuritySettings {
  twoFactorEnabled: boolean;
  twoFactorSecret?: string;
  backupCodes: string[];
  lastPasswordChange?: any;
  sessionTimeout: number; // in minutes
  requireReauth: boolean;
  loginAlerts: boolean;
}

export interface LoginAttempt {
  timestamp: any;
  ip?: string;
  userAgent?: string;
  success: boolean;
  userId?: string;
}

export interface SessionInfo {
  id: string;
  userId: string;
  createdAt: any;
  lastActivity: any;
  ip?: string;
  userAgent?: string;
  isActive: boolean;
}

class EnhancedAuthService {
  private static instance: EnhancedAuthService;
  private sessionTimer: ReturnType<typeof setTimeout> | null = null;

  static getInstance(): EnhancedAuthService {
    if (!EnhancedAuthService.instance) {
      EnhancedAuthService.instance = new EnhancedAuthService();
    }
    return EnhancedAuthService.instance;
  }

  // Enhanced login with audit logging
  async signIn(email: string, password: string, ip?: string, userAgent?: string): Promise<FirebaseUser> {
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // Log successful login attempt
      await this.logLoginAttempt({
        timestamp: serverTimestamp(),
        ip,
        userAgent,
        success: true,
        userId: user.uid
      });

      // Update last login
      await this.updateUserLastLogin(user.uid);

      // Start session timer
      await this.startSessionTimer(user.uid);

      // Send login alert if enabled
      await this.sendLoginAlert(user.uid, ip);

      return user;
    } catch (error: any) {
      // Log failed login attempt
      await this.logLoginAttempt({
        timestamp: serverTimestamp(),
        ip,
        userAgent,
        success: false
      });

      throw error;
    }
  }

  // Enhanced registration
  async signUp(email: string, password: string, displayName: string, role: string): Promise<FirebaseUser> {
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // Create user profile with security settings
      await this.createUserProfile(user.uid, {
        email,
        displayName,
        role,
        createdAt: serverTimestamp(),
        securitySettings: {
          twoFactorEnabled: false,
          backupCodes: [],
          sessionTimeout: 60, // 1 hour default
          requireReauth: false,
          loginAlerts: true
        }
      });

      return user;
    } catch (error) {
      throw error;
    }
  }

  // Setup 2FA (simplified - in production, integrate with authenticator app)
  async setupTwoFactor(userId: string): Promise<TwoFactorSetup> {
    // Generate secret (in production, use libraries like 'speakeasy')
    const secret = this.generateSecret();
    const backupCodes = this.generateBackupCodes();
    
    // Generate QR code URL (in production, use QR code library)
    const qrCode = `otpauth://totp/SmartClinic:${userId}?secret=${secret}&issuer=SmartClinic`;

    // Update user security settings
    await this.updateSecuritySettings(userId, {
      twoFactorEnabled: true,
      twoFactorSecret: secret,
      backupCodes
    });

    return {
      secret,
      qrCode,
      backupCodes
    };
  }

  // Verify 2FA code
  async verifyTwoFactor(userId: string, code: string): Promise<boolean> {
    // In production, verify TOTP code using authenticator app
    // For demo purposes, accept 6-digit codes
    if (code.length === 6 && /^\d{6}$/.test(code)) {
      return true;
    }
    return false;
  }

  // Disable 2FA
  async disableTwoFactor(userId: string, password: string): Promise<void> {
    const user = auth.currentUser;
    if (!user) throw new Error('No authenticated user');

    // Reauthenticate user
    const credential = EmailAuthProvider.credential(user.email!, password);
    await reauthenticateWithCredential(user, credential);

    // Update security settings
    await this.updateSecuritySettings(userId, {
      twoFactorEnabled: false,
      twoFactorSecret: undefined,
      backupCodes: []
    });
  }

  // Enhanced password change with reauthentication
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const user = auth.currentUser;
    if (!user || !user.email) throw new Error('No authenticated user');

    // Reauthenticate user
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);

    // Update password
    await updatePassword(user, newPassword);

    // Update last password change
    await this.updateUserSecuritySettings(user.uid, {
      lastPasswordChange: serverTimestamp()
    });

    // Invalidate other sessions
    await this.invalidateOtherSessions(user.uid);
  }

  // Enhanced sign out with session cleanup
  async signOut(): Promise<void> {
    const user = auth.currentUser;
    if (user) {
      // Clear session timer
      if (this.sessionTimer) {
        clearTimeout(this.sessionTimer);
        this.sessionTimer = null;
      }

      // Mark session as inactive
      await this.markSessionInactive(user.uid);
    }

    await firebaseSignOut(auth);
  }

  // Session management
  async startSessionTimer(userId: string): Promise<void> {
    const securitySettings = await this.getUserSecuritySettings(userId);
    const timeoutMs = securitySettings.sessionTimeout * 60 * 1000; // Convert to milliseconds

    if (this.sessionTimer) {
      clearTimeout(this.sessionTimer);
    }

    this.sessionTimer = setTimeout(async () => {
      await this.signOut();
      // Show session timeout message
      window.alert('Session expired due to inactivity. Please sign in again.');
    }, timeoutMs);
  }

  async resetSessionTimer(userId: string): Promise<void> {
    await this.startSessionTimer(userId);
  }

  // Security settings management
  async updateSecuritySettings(userId: string, settings: Partial<SecuritySettings>): Promise<void> {
    const userDocRef = doc(db, 'users', userId);
    await updateDoc(userDocRef, {
      securitySettings: settings,
      updatedAt: serverTimestamp()
    });
  }

  async getUserSecuritySettings(userId: string): Promise<SecuritySettings> {
    // This would typically fetch from Firestore
    // For demo purposes, return default settings
    return {
      twoFactorEnabled: false,
      backupCodes: [],
      sessionTimeout: 60,
      requireReauth: false,
      loginAlerts: true
    };
  }

  // Audit logging
  private async logLoginAttempt(attempt: LoginAttempt): Promise<void> {
    // In production, store in audit logs collection
    console.log('Login attempt:', attempt);
  }

  private async updateUserLastLogin(userId: string): Promise<void> {
    const userDocRef = doc(db, 'users', userId);
    await updateDoc(userDocRef, {
      lastLoginAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }

  private async sendLoginAlert(userId: string, ip?: string): Promise<void> {
    const securitySettings = await this.getUserSecuritySettings(userId);
    if (securitySettings.loginAlerts) {
      // In production, send email/SMS notification
      console.log(`Login alert sent to user ${userId} from IP ${ip}`);
    }
  }

  private async createUserProfile(userId: string, profileData: any): Promise<void> {
    const userDocRef = doc(db, 'users', userId);
    await updateDoc(userDocRef, profileData, { merge: true });
  }

  private async updateUserSecuritySettings(userId: string, settings: any): Promise<void> {
    const userDocRef = doc(db, 'users', userId);
    await updateDoc(userDocRef, {
      securitySettings: settings,
      updatedAt: serverTimestamp()
    });
  }

  private async invalidateOtherSessions(userId: string): Promise<void> {
    // In production, implement session invalidation logic
    console.log(`Invalidating other sessions for user ${userId}`);
  }

  private async markSessionInactive(userId: string): Promise<void> {
    // In production, update session status in database
    console.log(`Marking session inactive for user ${userId}`);
  }

  // Utility methods
  private generateSecret(): string {
    // In production, use proper TOTP secret generation
    return Math.random().toString(36).substring(2, 32);
  }

  private generateBackupCodes(): string[] {
    const codes: string[] = [];
    for (let i = 0; i < 10; i++) {
      codes.push(Math.random().toString(36).substring(2, 10).toUpperCase());
    }
    return codes;
  }

  // Password strength validation
  validatePasswordStrength(password: string): {
    isValid: boolean;
    issues: string[];
  } {
    const issues: string[] = [];

    if (password.length < 8) {
      issues.push('Password must be at least 8 characters long');
    }

    if (!/[A-Z]/.test(password)) {
      issues.push('Password must contain at least one uppercase letter');
    }

    if (!/[a-z]/.test(password)) {
      issues.push('Password must contain at least one lowercase letter');
    }

    if (!/\d/.test(password)) {
      issues.push('Password must contain at least one number');
    }

    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      issues.push('Password must contain at least one special character');
    }

    return {
      isValid: issues.length === 0,
      issues
    };
  }

  // Check for suspicious login patterns
  async checkSuspiciousActivity(userId: string, ip?: string): Promise<boolean> {
    // In production, implement logic to detect:
    // - Login from unusual locations
    // - Multiple failed attempts
    // - Rapid successive logins
    return false;
  }

  // Get recent login attempts for user
  async getRecentLoginAttempts(userId: string, limit: number = 10): Promise<LoginAttempt[]> {
    // In production, fetch from audit logs
    return [];
  }

  // Cleanup method
  cleanup(): void {
    if (this.sessionTimer) {
      clearTimeout(this.sessionTimer);
      this.sessionTimer = null;
    }
  }
}

export const enhancedAuthService = EnhancedAuthService.getInstance();
