// src/firebase/services/authService.ts
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  sendPasswordResetEmail,
  updateEmail,
  updatePassword,
  sendEmailVerification,
  reauthenticateWithCredential,
  EmailAuthProvider,
  User as FirebaseUser,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup
} from 'firebase/auth';
import { doc, setDoc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../config';

// Константы для коллекций
const USERS_COLLECTION = 'users';

// Интерфейс пользователя.
// Согласовано с userService: там же используются status/createdAt/updatedAt
// в списке пользователей и в админ-панели. Раньше эти поля писались в
// Firestore, но не были описаны в типе — TS-кастил as any.
export interface User {
  id: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  phoneNumber?: string;
  address?: {
    street?: string;
    city?: string;
    postalCode?: string;
    country?: string;
  };
  isAdmin?: boolean;
  status?: 'active' | 'blocked';
  createdAt?: Date;
  updatedAt?: Date;
}

// Вход через Google
export const signInWithGoogle = async (): Promise<User & { firebaseUser: FirebaseUser }> => {
  const provider = new GoogleAuthProvider();
  try {
    const result = await signInWithPopup(auth, provider);
    const { user } = result;

    return await hydrateUser(user);
  } catch (error) {
    console.error('Google sign-in error:', error);
    throw error;
  }
};

// Регистрация нового пользователя
export const registerUser = async (
  email: string,
  password: string,
  displayName?: string
): Promise<User & { firebaseUser: FirebaseUser }> => {
  try {
    // Создаем учетную запись пользователя в Firebase Auth
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    const { user } = credential;

    // Обновляем профиль пользователя с displayName
    if (displayName) {
      await updateProfile(user, { displayName });
    }

    // Отправляем email для верификации
    await sendEmailVerification(user);

    const profile = await hydrateUser(user);
    if (displayName !== undefined) {
      await updateUserProfile(user.uid, { displayName });
      profile.displayName = displayName;
    }
    return profile;
  } catch (error) {
    console.error('Error registering user: ', error);
    throw error;
  }
};

// Вход пользователя
export const loginUser = async (
  email: string,
  password: string
): Promise<User & { firebaseUser: FirebaseUser }> => {
  try {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    const { user } = credential;

    return await hydrateUser(user);
  } catch (error) {
    console.error('Error logging in: ', error);
    throw error;
  }
};

// Выход пользователя
export const logoutUser = async (): Promise<void> => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error('Error signing out: ', error);
    throw error;
  }
};

// Преобразует Firebase user + Firestore-документ в нашу User-модель.
// Если документа нет — создаёт минимальный.
// Share concurrent login/hydration work to preserve the initial createdAt.
const hydrationRequests = new Map<string, Promise<User & { firebaseUser: FirebaseUser }>>();

function hydrateUser(user: FirebaseUser): Promise<User & { firebaseUser: FirebaseUser }> {
  const pending = hydrationRequests.get(user.uid);
  if (pending) return pending;
  const request = loadUserProfile(user).finally(() => hydrationRequests.delete(user.uid));
  hydrationRequests.set(user.uid, request);
  return request;
}

async function loadUserProfile(user: FirebaseUser): Promise<User & { firebaseUser: FirebaseUser }> {
  const userRef = doc(db, USERS_COLLECTION, user.uid);
  const userDoc = await getDoc(userRef);
  if (userDoc.exists()) {
    const data = userDoc.data();
    if (data.status === 'blocked') {
      await signOut(auth);
      throw new Error('Váš účet byl zablokován. Kontaktujte prosím podporu.');
    }
    await updateDoc(userRef, {
      lastLogin: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ...data,
      id: user.uid,
      email: user.email || '',
      displayName: data.displayName ?? user.displayName ?? '',
      photoURL: data.photoURL ?? user.photoURL ?? '',
      firebaseUser: user,
    };
  }
  const userData: User = {
    id: user.uid,
    email: user.email || '',
    displayName: user.displayName || '',
    photoURL: user.photoURL || '',
    isAdmin: false,
    status: 'active',
    createdAt: new Date(),
  };
  await setDoc(userRef, {
    ...userData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastLogin: serverTimestamp(),
  }, { merge: true });
  return { ...userData, firebaseUser: user };
}

// Получение текущего пользователя ОДИН РАЗ (для инициализации).
// Для непрерывной подписки используй subscribeToAuthChanges.
export const getCurrentUser = (): Promise<(User & { firebaseUser: FirebaseUser }) | null> => {
  return new Promise((resolve, reject) => {
    const unsubscribe = onAuthStateChanged(
      auth,
      async (user) => {
        unsubscribe();
        try {
          resolve(user ? await hydrateUser(user) : null);
        } catch (error) {
          reject(error);
        }
      },
      reject
    );
  });
};

// Постоянная подписка на изменения auth state: логин/логаут в других
// вкладках, refresh токена, ручной signOut. Вернёт unsubscribe.
export const subscribeToAuthChanges = (
  onChange: (user: (User & { firebaseUser: FirebaseUser }) | null) => void
): (() => void) => {
  let revision = 0;
  const unsubscribe = onAuthStateChanged(auth, async (user) => {
    const currentRevision = ++revision;
    try {
      const hydrated = user ? await hydrateUser(user) : null;
      if (currentRevision === revision && auth.currentUser?.uid === user?.uid) {
        onChange(hydrated);
      }
    } catch (error) {
      console.error('Error hydrating user from auth change:', error);
      if (currentRevision === revision) onChange(null);
    }
  });
  return () => { revision++; unsubscribe(); };
};

// Ре-аутентификация с текущим паролем. Требуется Firebase перед
// изменением email или пароля, если с момента последнего логина прошло
// больше ~5 минут. Без этого запрос падает с auth/requires-recent-login.
export const reauthenticateWithPassword = async (currentPassword: string): Promise<void> => {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('Nejste přihlášeni nebo účet nemá e-mailovou adresu.');
  }
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
};

// Обновление профиля пользователя.
// Если меняется email — обязательно нужен currentPassword, чтобы пройти
// требование Firebase на recent auth. Без него бросаем понятную ошибку.
export const updateUserProfile = async (
  userId: string,
  userData: Partial<User>,
  currentPassword?: string
): Promise<void> => {
  try {
    const user = auth.currentUser;

    if (!user || user.uid !== userId) {
      throw new Error('Nejste přihlášeni k tomuto účtu.');
    }

    const emailChanged = !!userData.email && userData.email !== user.email;
    if (emailChanged) {
      if (!currentPassword) {
        const err = new Error('Pro změnu e-mailu zadejte aktuální heslo.');
        (err as Error & { code?: string }).code = 'auth/current-password-required';
        throw err;
      }
      await reauthenticateWithPassword(currentPassword);
    }

    // Explicit allowlist: caller input must never change roles, status or createdAt.
    const changes: Partial<User> = {};
    if (typeof userData.displayName === 'string') changes.displayName = userData.displayName;
    if (typeof userData.photoURL === 'string') changes.photoURL = userData.photoURL;
    if (typeof userData.phoneNumber === 'string') changes.phoneNumber = userData.phoneNumber;
    if (userData.address && typeof userData.address === 'object') {
      changes.address = {};
      for (const key of ['street', 'city', 'postalCode', 'country'] as const) {
        const value = userData.address[key];
        if (typeof value === 'string') changes.address[key] = value;
      }
    }
    if (emailChanged && userData.email) {
      await updateEmail(user, userData.email);
      changes.email = userData.email;
    }
    const authChanges: { displayName?: string; photoURL?: string } = {};
    if (changes.displayName !== undefined) authChanges.displayName = changes.displayName;
    if (changes.photoURL !== undefined) authChanges.photoURL = changes.photoURL;
    if (Object.keys(authChanges).length > 0) await updateProfile(user, authChanges);
    await updateDoc(doc(db, USERS_COLLECTION, userId), {
      ...changes,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('Error updating user profile: ', error);
    throw error;
  }
};

// Обновление пароля пользователя
export const updateUserPassword = async (newPassword: string): Promise<void> => {
  try {
    const user = auth.currentUser;

    if (!user) {
      throw new Error('User not authenticated');
    }

    await updatePassword(user, newPassword);
  } catch (error) {
    console.error('Error updating password: ', error);
    throw error;
  }
};

// Сброс пароля пользователя
export const resetPassword = async (email: string): Promise<void> => {
  try {
    await sendPasswordResetEmail(auth, email);
  } catch (error) {
    console.error('Error resetting password: ', error);
    throw error;
  }
};

// Проверка, является ли пользователь администратором
export const isUserAdmin = async (userId: string): Promise<boolean> => {
  try {
    const userDoc = await getDoc(doc(db, USERS_COLLECTION, userId));

    if (userDoc.exists()) {
      const userData = userDoc.data();
      return userData.isAdmin === true;
    }

    return false;
  } catch (error) {
    console.error('Error checking admin status: ', error);
    throw error;
  }
};