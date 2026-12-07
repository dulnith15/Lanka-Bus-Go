import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { BusRouteRecord } from '../types/database';

const ADMIN_EMAIL = 'dulnithsejan@gmail.com';
const ONLINE_WINDOW_MS = 1000 * 60 * 3; // 3-minute heartbeat window

export interface LiveUserStats {
  totalRegisteredUsers: number;
  onlineUsersCount: number;
  totalUsers: number;
  isLiveConnected: boolean;
}

interface UserAuthContextValue {
  user: User | null;
  isAuthReady: boolean;
  isAdminEmail: boolean;
  authError: string | null;
  liveStats: LiveUserStats;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  syncApprovedRouteToFirestore: (route: BusRouteRecord) => Promise<void>;
}

const UserAuthContext = createContext<UserAuthContextValue>({
  user: null,
  isAuthReady: false,
  isAdminEmail: false,
  authError: null,
  liveStats: {
    totalRegisteredUsers: 0,
    onlineUsersCount: 0,
    totalUsers: 0,
    isLiveConnected: false
  },
  signInWithGoogle: async () => {},
  signOutUser: async () => {},
  syncApprovedRouteToFirestore: async () => {}
});

export const useUserAuth = () => useContext(UserAuthContext);

export const UserAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [liveStats, setLiveStats] = useState<LiveUserStats>({
    totalRegisteredUsers: 0,
    onlineUsersCount: 0,
    totalUsers: 0,
    isLiveConnected: false
  });

  const isAdminEmail = Boolean(
    user?.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL
  );

  const upsertUserRecords = useCallback(async (u: User) => {
    if (!u.emailVerified || !u.email) return;

    // 1. /users/{uid} (strictly adheres to isValidUserProfile in firestore.rules)
    const userRef = doc(db, 'users', u.uid);
    try {
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        await setDoc(userRef, {
          uid: u.uid,
          email: u.email.slice(0, 254),
          ...(u.displayName ? { displayName: u.displayName.slice(0, 120) } : {}),
          role: 'user',
          createdAt: serverTimestamp(),
          lastLoginAt: serverTimestamp()
        });
      } else {
        await updateDoc(userRef, {
          email: u.email.slice(0, 254),
          ...(u.displayName ? { displayName: u.displayName.slice(0, 120) } : {}),
          lastLoginAt: serverTimestamp()
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${u.uid}`);
    }

    // 2. /user_presence/{uid} (strictly adheres to isValidUserPresence in firestore.rules)
    const presenceRef = doc(db, 'user_presence', u.uid);
    try {
      const snap = await getDoc(presenceRef);
      if (!snap.exists()) {
        await setDoc(presenceRef, {
          uid: u.uid,
          isOnline: true,
          lastActiveAt: serverTimestamp(),
          registeredAt: serverTimestamp(),
          schemaVersion: 1
        });
      } else {
        await updateDoc(presenceRef, {
          isOnline: true,
          lastActiveAt: serverTimestamp()
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `user_presence/${u.uid}`);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setIsAuthReady(true);
      if (nextUser) {
        void upsertUserRecords(nextUser);
      }
    });
    return () => unsub();
  }, [upsertUserRecords]);

  // Real-time Firestore listener for registered & online user statistics
  useEffect(() => {
    if (!isAuthReady) return;
    const presenceCol = collection(db, 'user_presence');
    const unsub = onSnapshot(
      presenceCol,
      (snapshot) => {
        const nowMs = Date.now();
        let onlineCount = 0;
        snapshot.docs.forEach((d) => {
          const data = d.data();
          if (data?.isOnline === true) {
            const ts = data.lastActiveAt as Timestamp | undefined;
            if (!ts || typeof ts.toMillis !== 'function') {
              onlineCount++;
            } else if (nowMs - ts.toMillis() <= ONLINE_WINDOW_MS) {
              onlineCount++;
            }
          }
        });
        setLiveStats({
          totalRegisteredUsers: snapshot.size,
          onlineUsersCount: onlineCount,
          totalUsers: snapshot.size,
          isLiveConnected: true
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'user_presence');
      }
    );
    return () => unsub();
  }, [isAuthReady]);

  // 30s presence heartbeat + pagehide offline signal
  useEffect(() => {
    if (!user || !user.emailVerified) return;
    const presenceRef = doc(db, 'user_presence', user.uid);

    const interval = window.setInterval(() => {
      updateDoc(presenceRef, {
        isOnline: true,
        lastActiveAt: serverTimestamp()
      }).catch((err) => {
        handleFirestoreError(err, OperationType.UPDATE, `user_presence/${user.uid}`);
      });
    }, 30000);

    const markOffline = () => {
      updateDoc(presenceRef, {
        isOnline: false,
        lastActiveAt: serverTimestamp()
      }).catch(() => {});
    };

    window.addEventListener('pagehide', markOffline);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('pagehide', markOffline);
    };
  }, [user]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error: any) {
      const msg = error?.message || 'Google Sign-In failed.';
      setAuthError(msg);
      console.error('Google Sign-In error:', msg);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    if (user?.uid && user.emailVerified) {
      try {
        await updateDoc(doc(db, 'user_presence', user.uid), {
          isOnline: false,
          lastActiveAt: serverTimestamp()
        });
      } catch {
        // continue sign out
      }
    }
    try {
      await signOut(auth);
    } catch (error: any) {
      setAuthError(error?.message || 'Sign-out failed.');
    }
  }, [user]);

  const syncApprovedRouteToFirestore = useCallback(
    async (route: BusRouteRecord) => {
      if (!isAdminEmail) return;
      const routeRef = doc(db, 'approved_routes', route.id);
      const roads = (route.roadsUsed || []).slice(0, 20).map((s) => s.slice(0, 120));
      try {
        await setDoc(routeRef, {
          id: route.id.slice(0, 128),
          recordNumber: route.recordNumber.slice(0, 32),
          routeNumber: route.routeNumber.slice(0, 64),
          operatorName: route.operatorName.slice(0, 200),
          operatorType: route.operatorType,
          originSi: (route.originSi || '').slice(0, 120),
          originEn: (route.originEn || route.originSi || 'Unknown').slice(0, 120),
          destinationSi: (route.destinationSi || '').slice(0, 120),
          destinationEn: (route.destinationEn || route.destinationSi || 'Unknown').slice(0, 120),
          category: (route.category || 'Normal Fare').slice(0, 64),
          fareLkr: route.fareLkr ?? null,
          distanceKm: route.distanceKm ?? null,
          travelTimeText: (route.travelTimeText || 'Not Available').slice(0, 120),
          inquiries: (route.inquiries || 'Not Available').slice(0, 300),
          roadsUsed: roads,
          status: 'APPROVED',
          updatedAt: serverTimestamp()
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `approved_routes/${route.id}`);
      }
    },
    [isAdminEmail]
  );

  return (
    <UserAuthContext.Provider
      value={{
        user,
        isAuthReady,
        isAdminEmail,
        authError,
        liveStats,
        signInWithGoogle,
        signOutUser,
        syncApprovedRouteToFirestore
      }}
    >
      {children}
    </UserAuthContext.Provider>
  );
};
