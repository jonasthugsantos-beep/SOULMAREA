import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  auth,
  db,
  formatFirebaseAuthError,
  googleProvider,
  handleFirestoreError,
  OperationType,
  OWNER_ADMIN_EMAIL,
} from '../lib/firebase';
import type { UserPrivateInfo, UserProfile } from '../types';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  favoriteIds: string[];
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  signInAdmin: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  toggleFavorite: (productId: string) => Promise<void>;
  savePrivateInfo: (data: Omit<UserPrivateInfo, 'uid' | 'updatedAt'>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const GUEST_FAVS_KEY = 'soul_marea_guest_favorites_v1';

function readGuestFavorites(): string[] {
  try {
    const raw = localStorage.getItem(GUEST_FAVS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => readGuestFavorites());

  const loadUserData = useCallback(async (currentUser: User) => {
    const uid = currentUser.uid;
    const emailLower = (currentUser.email || '').toLowerCase();
    const isBootstrapAdmin =
      emailLower === ADMIN_BOOTSTRAP_EMAIL ||
      (emailLower === OWNER_ADMIN_EMAIL && currentUser.emailVerified);

    let adminDocExists = false;
    try {
      const adminSnap = await getDoc(doc(db, 'admins', uid));
      adminDocExists = adminSnap.exists();
    } catch {
      adminDocExists = false;
    }
    setIsAdmin(isBootstrapAdmin || adminDocExists);

    const userPath = `users/${uid}`;
    try {
      const userSnap = await getDoc(doc(db, 'users', uid));
      if (!userSnap.exists()) {
        const newProfile: UserProfile = {
          uid,
          displayName: (currentUser.displayName || 'Cliente Soul Maréa').slice(0, 120),
          photoURL: currentUser.photoURL || '',
          role: 'customer',
        };
        await setDoc(doc(db, 'users', uid), {
          ...newProfile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setProfile(newProfile);
      } else {
        setProfile(userSnap.data() as UserProfile);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, userPath);
    }

    const privatePath = `users/${uid}/private/info`;
    try {
      const privSnap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
      if (privSnap.exists()) {
        setPrivateInfo(privSnap.data() as UserPrivateInfo);
      } else if (currentUser.email) {
        setPrivateInfo({ uid, email: currentUser.email });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, privatePath);
    }

    const favsPath = 'favorites';
    try {
      const q = query(
        collection(db, favsPath),
        where('userId', '==', uid),
        limit(100)
      );
      const favSnap = await getDocs(q);
      const ids = favSnap.docs.map((d) => String(d.data().productId));
      setFavoriteIds(ids);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, favsPath);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          await loadUserData(currentUser);
        } catch (err) {
          console.error('Failed loading user data:', err);
        }
      } else {
        setIsAdmin(false);
        setProfile(null);
        setPrivateInfo(null);
        setFavoriteIds(readGuestFavorites());
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [loadUserData]);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      throw new Error('Informe seu e-mail e senha.');
    }
    try {
      await signInWithEmailAndPassword(auth, cleanEmail, password);
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }
  }, []);

  const registerWithEmail = useCallback(async (name: string, email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    if (!cleanName || cleanName.length < 2) {
      throw new Error('Informe seu nome completo.');
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new Error('Informe um e-mail válido.');
    }
    if (password.length < 6) {
      throw new Error('A senha precisa ter no mínimo 6 dígitos.');
    }

    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      await updateProfile(cred.user, { displayName: cleanName.slice(0, 120) });
      await setDoc(doc(db, 'users', cred.user.uid), {
        uid: cred.user.uid,
        displayName: cleanName.slice(0, 120),
        photoURL: '',
        role: 'customer',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(
        doc(db, 'users', cred.user.uid, 'private', 'info'),
        {
          uid: cred.user.uid,
          email: cleanEmail,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }
  }, []);

  const signInAdmin = useCallback(async (email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      throw new Error('Informe o e-mail e a senha do painel administrativo.');
    }
    try {
      await signInWithEmailAndPassword(auth, cleanEmail, password);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : '';

      // Auto-provision bootstrap admin account (admin@x.com) on very first sign-in
      if (
        cleanEmail === ADMIN_BOOTSTRAP_EMAIL &&
        password === 'admin4321' &&
        (code === 'auth/user-not-found' || code === 'auth/invalid-credential')
      ) {
        try {
          const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
          await updateProfile(cred.user, { displayName: 'Admin SOUL MARÉA' });
          return;
        } catch (createErr) {
          throw new Error(formatFirebaseAuthError(createErr));
        }
      }
      throw new Error(formatFirebaseAuthError(err));
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const toggleFavorite = useCallback(
    async (productId: string) => {
      if (!user) {
        setFavoriteIds((prev) => {
          const next = prev.includes(productId)
            ? prev.filter((id) => id !== productId)
            : [...prev, productId];
          try {
            localStorage.setItem(GUEST_FAVS_KEY, JSON.stringify(next));
          } catch {
            // ignore storage errors
          }
          return next;
        });
        return;
      }

      const favId = `${user.uid}_${productId}`;
      const path = `favorites/${favId}`;
      const exists = favoriteIds.includes(productId);
      try {
        if (exists) {
          await deleteDoc(doc(db, 'favorites', favId));
          setFavoriteIds((prev) => prev.filter((id) => id !== productId));
        } else {
          await setDoc(doc(db, 'favorites', favId), {
            id: favId,
            userId: user.uid,
            productId,
            createdAt: serverTimestamp(),
          });
          setFavoriteIds((prev) => [...prev, productId]);
        }
      } catch (error) {
        handleFirestoreError(error, exists ? OperationType.DELETE : OperationType.CREATE, path);
      }
    },
    [user, favoriteIds]
  );

  const savePrivateInfo = useCallback(
    async (data: Omit<UserPrivateInfo, 'uid' | 'updatedAt'>) => {
      if (!user) throw new Error('Faça login para salvar seus dados.');
      const path = `users/${user.uid}/private/info`;
      try {
        await setDoc(
          doc(db, 'users', user.uid, 'private', 'info'),
          {
            uid: user.uid,
            ...data,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        setPrivateInfo({ uid: user.uid, ...data });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        profile,
        privateInfo,
        favoriteIds,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        signInAdmin,
        logout,
        toggleFavorite,
        savePrivateInfo,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider');
  return ctx;
}
