'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { usePathname, useRouter } from 'next/navigation';
import { Center, Loader } from '@mantine/core';
import { auth, db } from './client';
import { UserDoc } from '@/app/types';

const PUBLIC_ROUTES = ['/login', '/register'];

const environment = process.env.NEXT_PUBLIC_ENVIRONMENT || 'production';

type UserWithId = UserDoc & { id: string };

interface AuthContextType {
  firebaseUser: FirebaseUser | null;
  user: UserWithId | null;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({
  firebaseUser: null,
  user: null,
  loading: true,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<UserWithId | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setFirebaseUser(currentUser);

      if (currentUser) {
        try {
          const collectionName = environment === 'development' ? 'users_dev' : 'users';
          const userDocRef = doc(db, collectionName, currentUser.uid);
          const userSnap = await getDoc(userDocRef);

          if (userSnap.exists()) {
            const data = userSnap.data() as Omit<UserDoc, 'id'>;
            
            setUser({
              id: userSnap.id,
              ...data,
            });
          } else {
            setUser(null);
          }
        } catch (error) {
          console.error('Error fetching user doc:', error);
          setUser(null);
        }
      } else {
        setUser(null);
      }

      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Automatic Route Guarding & Redirection
  useEffect(() => {
    if (loading) return;

    const isPublicRoute = PUBLIC_ROUTES.includes(pathname);

    // 1. Root route redirection
    if (pathname === '/') {
      router.replace(firebaseUser ? '/dashboard' : '/login');
      return;
    }

    // 2. Redirect unauthenticated users away from protected routes
    if (!firebaseUser && !isPublicRoute) {
      router.replace('/login');
      return;
    }

    // 3. Redirect authenticated users away from public routes (/login, /register)
    if (firebaseUser && isPublicRoute) {
      router.replace('/dashboard');
      return;
    }
  }, [firebaseUser, loading, pathname, router]);

  const isPublicRoute = PUBLIC_ROUTES.includes(pathname);

  // Show spinner while checking auth on protected routes or root
  if (loading && (!isPublicRoute || pathname === '/')) {
    return (
      <Center h="100vh">
        <Loader size="lg" type="dots" />
      </Center>
    );
  }

  return (
    <AuthContext.Provider value={{ firebaseUser, user, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);