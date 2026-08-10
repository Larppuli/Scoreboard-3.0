'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { usePathname, useRouter } from 'next/navigation';
import { Center, Loader } from '@mantine/core';
import { auth, db } from './client';
import { UserDoc } from '@/app/types';

const PUBLIC_ROUTES = ['/login', '/register'];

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
          const userDocRef = doc(db, 'users', currentUser.uid);
          const userSnap = await getDoc(userDocRef);

          if (userSnap.exists()) {
            // Tell TS that the document data contains UserDoc fields EXCEPT 'id'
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

  // Automatic Route Guarding
  useEffect(() => {
    if (loading) return;

    const isPublicRoute = PUBLIC_ROUTES.includes(pathname);

    if (!firebaseUser && !isPublicRoute) {
      router.push('/login');
    }

    if (firebaseUser && isPublicRoute) {
      router.push('/dashboard');
    }
  }, [firebaseUser, loading, pathname, router]);

  const isPublicRoute = PUBLIC_ROUTES.includes(pathname);

  // Show spinner while resolving auth state on protected pages
  if (loading && !isPublicRoute) {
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