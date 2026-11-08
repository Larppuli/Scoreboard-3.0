'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { Season, Game, CustomBetDoc, PlacedBet, FriendshipDoc } from '@/app/types';

interface AppContextType {
  userMap: Map<string, string>;
  activeSeason: Season | null;
  games: Game[];
  customBets: CustomBetDoc[];
  friendshipRequests: FriendshipDoc[];
  loading: boolean;
}

const AppContext = createContext<AppContextType>({
  userMap: new Map(),
  activeSeason: null,
  games: [],
  customBets: [],
  friendshipRequests: [],
  loading: true,
});

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [userMap, setUserMap] = useState<Map<string, string>>(new Map());
  const [activeSeason, setActiveSeason] = useState<Season | null>(null);
  const [games, setGames] = useState<Game[]>([]);
  const [customBets, setCustomBets] = useState<CustomBetDoc[]>([]);
  const [friendshipRequests, setFriendshipRequests] = useState<FriendshipDoc[]>([]);
  const [loading, setLoading] = useState(true);

  const environment = process.env.NEXT_PUBLIC_ENVIRONMENT || 'production';

  useEffect(() => {
    let usersLoaded = false;
    let seasonsLoaded = false;
    let gamesLoaded = false;
    let friendshipRequestsLoaded = false;
    let betsLoaded = false;

    const checkLoading = () => {
      if (usersLoaded && seasonsLoaded && gamesLoaded) setLoading(false);
    };

    // 1. Users Listener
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

    // 2. Seasons Listener
    const seasonsRef = collection(db, environment === 'development' ? 'seasons_dev' : 'seasons');
    const unsubSeasons = onSnapshot(seasonsRef, (snapshot) => {
      let foundActive: Season | null = null;
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (data.status === 'active') {
          foundActive = { ...(data as any), id: docSnap.id };
        }
      });
      setActiveSeason(foundActive);
      seasonsLoaded = true;
      checkLoading();
    });

    // 3. All Games Listener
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

    // 4. All custom bets listener
    const betsRef = collection(db, environment === 'development' ? 'custom_bets_dev' : 'custom_bets');
    const gamesQueryBets = query(betsRef, orderBy('createdAt', 'desc'));
    const unsubBets = onSnapshot(gamesQueryBets, (snapshot) => {
      const fetchedBets: CustomBetDoc[] = [];
      snapshot.forEach((docSnap) => {
        fetchedBets.push({ ...(docSnap.data() as any), id: docSnap.id });
      });
      setCustomBets(fetchedBets);
      betsLoaded = true;
      checkLoading();
    });

        // 4. All friendship listener
    const friendshipRef = collection(db, environment === 'development' ? 'friendships_dev' : 'friendships');
    const unsubFriendshipRequests = onSnapshot(friendshipRef, (snapshot) => {
      const fetchedRequests: FriendshipDoc[] = [];
      snapshot.forEach((docSnap) => {
        fetchedRequests.push({ ...(docSnap.data() as any), id: docSnap.id });
      });
      setFriendshipRequests(fetchedRequests);
      friendshipRequestsLoaded = true;
      checkLoading();
    });

    return () => {
      unsubUsers();
      unsubSeasons();
      unsubGames();
      unsubBets();
      unsubFriendshipRequests();
    };
  }, [environment]);

  return (
    <AppContext.Provider value={{ userMap, activeSeason, games, loading, customBets, friendshipRequests }}>
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => useContext(AppContext);