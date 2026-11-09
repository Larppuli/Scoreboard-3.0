'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import { collection, doc, onSnapshot, query, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { useAuth } from '@/lib/firebase/AuthProvider';
import { Season, Game, CustomBetDoc, PlacedBet, FriendshipDoc, UserDoc } from '@/app/types';

interface AppContextType {
  userMap: Map<string, string>;
  userDoc: UserDoc | null;
  activeSeason: Season | null;
  seasons: Season[];
  games: Game[];
  customBets: CustomBetDoc[];
  bets: PlacedBet[];
  friendshipRequests: FriendshipDoc[];
  sports: string[];
  loading: boolean;
}

const AppContext = createContext<AppContextType>({
  userMap: new Map(),
  userDoc: null,
  activeSeason: null,
  seasons: [],
  games: [],
  customBets: [],
  bets: [],
  friendshipRequests: [],
  sports: [],
  loading: true,
});

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [userMap, setUserMap] = useState<Map<string, string>>(new Map());
  const [userDoc, setUserDoc] = useState<UserDoc | null>(null);
  const [activeSeason, setActiveSeason] = useState<Season | null>(null);
  const [games, setGames] = useState<Game[]>([]);
  const [customBets, setCustomBets] = useState<CustomBetDoc[]>([]);
  const [bets, setBets] = useState<PlacedBet[]>([]);
  const [friendshipRequests, setFriendshipRequests] = useState<FriendshipDoc[]>([]);
  const [sports, setSports] = useState<string[]>([]);
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [loading, setLoading] = useState(true);

  const environment = process.env.NEXT_PUBLIC_ENVIRONMENT || 'production';

  // 1. Current User Document Listener (Balance, locked cents, etc.)
  useEffect(() => {
    if (!user?.id) {
      setUserDoc(null);
      return;
    }

    const userCollection = environment === 'development' ? 'users_dev' : 'users';
    const userRef = doc(db, userCollection, user.id);

    const unsubUser = onSnapshot(userRef, (docSnap) => {
      if (docSnap.exists()) {
        setUserDoc({ id: docSnap.id, ...(docSnap.data() as any) });
      } else {
        setUserDoc(null);
      }
    });

    return () => unsubUser();
  }, [user?.id, environment]);

  // 2. Global Collection Listeners
  useEffect(() => {
    let usersLoaded = false;
    let seasonsLoaded = false;
    let gamesLoaded = false;

    const checkLoading = () => {
      if (usersLoaded && seasonsLoaded && gamesLoaded) setLoading(false);
    };

    // Users Listener (For mapping user IDs to display names)
    const usersRef = collection(db, environment === 'development' ? 'users_dev' : 'users');
    const unsubUsers = onSnapshot(usersRef, (snapshot) => {
      const uMap = new Map<string, string>();
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as any;
        uMap.set(docSnap.id, data.displayName || 'Unknown User');
      });
      setUserMap(uMap);
      usersLoaded = true;
      checkLoading();
    });

// Seasons Listener
    const seasonsRef = collection(db, environment === 'development' ? 'seasons_dev' : 'seasons');
    const unsubSeasons = onSnapshot(seasonsRef, (snapshot) => {
      const allSeasons: Season[] = [];
      let foundActive: Season | null = null;

      snapshot.forEach((docSnap) => {
        const seasonData = { id: docSnap.id, ...(docSnap.data() as any) };
        allSeasons.push(seasonData);

        if (seasonData.status === 'active') {
          foundActive = seasonData;
        }
      });

      setSeasons(allSeasons);
      setActiveSeason(foundActive);
      seasonsLoaded = true;
      checkLoading();
    });

    // Games Listener
    const gamesRef = collection(db, environment === 'development' ? 'games_dev' : 'games');
    const gamesQuery = query(gamesRef, orderBy('date', 'desc'));
    const unsubGames = onSnapshot(gamesQuery, (snapshot) => {
      const fetched: Game[] = [];
      snapshot.forEach((docSnap) => {
        fetched.push({ ...(docSnap.data() as any), id: docSnap.id });
      });
      setGames(fetched);
      gamesLoaded = true;
      checkLoading();
    });

    // Custom Bets Listener
    const customBetsRef = collection(db, environment === 'development' ? 'custom_bets_dev' : 'custom_bets');
    const customBetsQuery = query(customBetsRef, orderBy('createdAt', 'desc'));
    const unsubCustomBets = onSnapshot(customBetsQuery, (snapshot) => {
      const fetchedBets: CustomBetDoc[] = [];
      snapshot.forEach((docSnap) => {
        fetchedBets.push({ ...(docSnap.data() as any), id: docSnap.id });
      });
      setCustomBets(fetchedBets);
    });

    // Placed Bets Listener
    const betsRef = collection(db, environment === 'development' ? 'bets_dev' : 'bets');
    const betsQuery = query(betsRef, orderBy('createdAt', 'desc'));
    const unsubBets = onSnapshot(betsQuery, (snapshot) => {
      const fetchedBets: PlacedBet[] = [];
      snapshot.forEach((docSnap) => {
        fetchedBets.push({ ...(docSnap.data() as any), id: docSnap.id });
      });
      setBets(fetchedBets);
    });

    // Sports Listener
    const sportsRef = collection(db, environment === 'development' ? 'sports_dev' : 'sports');
    const unsubSports = onSnapshot(sportsRef, (snapshot) => {
      const fetchedSports: string[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (data.name) {
          fetchedSports.push(data.name);
        }
      });
      setSports(fetchedSports);
    });

    // 6. All friendship listener
    const friendshipRef = collection(
      db,
      environment === 'development' ? 'friendships_dev' : 'friendships'
    );

    const unsubFriendshipRequests = onSnapshot(friendshipRef, (snapshot) => {
      const fetchedRequests: FriendshipDoc[] = [];

      snapshot.forEach((docSnap) => {
        // Cast docSnap.data() as FriendshipDoc so TS allows spreading docSnap.id alongside it
        fetchedRequests.push({
          id: docSnap.id,
          ...(docSnap.data() as FriendshipDoc),
        } as FriendshipDoc);
      });

      setFriendshipRequests(fetchedRequests);
    });

    return () => {
      unsubUsers();
      unsubSeasons();
      unsubGames();
      unsubCustomBets();
      unsubBets();
      unsubSports();
      unsubFriendshipRequests();
    };
  }, [environment]);

  return (
    <AppContext.Provider
      value={{
        userMap,
        userDoc,
        activeSeason,
        seasons,
        games,
        customBets,
        bets,
        sports,
        friendshipRequests,
        loading,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => useContext(AppContext);