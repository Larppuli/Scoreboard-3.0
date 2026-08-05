// app/games/map/page.tsx
'use client';
import { useEffect, useState } from 'react';
import { Box, Loader, Center } from '@mantine/core';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { GameDoc, User } from '@/app/types';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import 'leaflet/dist/leaflet.css';
import type * as LeafletType from 'leaflet';

const MapContainer = dynamic(() => import('react-leaflet').then((mod) => mod.MapContainer), { ssr: false });
const TileLayer = dynamic(() => import('react-leaflet').then((mod) => mod.TileLayer), { ssr: false });
const Marker = dynamic(() => import('react-leaflet').then((mod) => mod.Marker), { ssr: false });
const Popup = dynamic(() => import('react-leaflet').then((mod) => mod.Popup), { ssr: false });

export default function GamesMapPage() {
  const router = useRouter();
  const [games, setGames] = useState<(GameDoc & { id: string })[]>([]);
  const [userMap, setUserMap] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [isMounted, setIsMounted] = useState(false);
  const [customIcon, setCustomIcon] = useState<LeafletType.Icon | undefined>(undefined);

  useEffect(() => {
    setIsMounted(true);
    import('leaflet').then((L) => {
      setCustomIcon(
        L.icon({
          iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
          shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
          iconSize: [25, 41],
          iconAnchor: [12, 41],
          popupAnchor: [1, -34],
          shadowSize: [41, 41],
        })
      );
    });
  }, []);

  useEffect(() => {
    async function fetchMapData() {
      try {
        const [gamesSnap, usersSnap] = await Promise.all([
          getDocs(collection(db, 'games')),
          getDocs(collection(db, 'users'))
        ]);

        const uMap = new Map<string, string>();
        usersSnap.forEach((docSnap) => {
          const data = docSnap.data() as User;
          uMap.set(docSnap.id, data.displayName || data.displayName || 'Unknown User');
        });
        setUserMap(uMap);

        const fetchedGames: (GameDoc & { id: string })[] = [];
        gamesSnap.forEach((docSnap) => {
          fetchedGames.push({ id: docSnap.id, ...(docSnap.data() as any) });
        });
        setGames(fetchedGames);
      } catch (err) {
        console.error('Failed to load games for map', err);
      } finally {
        setLoading(false);
      }
    }

    fetchMapData();
  }, []);

  if (!isMounted || loading) {
    return (
      <Center h="calc(100vh - 70px)" bg="var(--mantine-color-dark-9)">
        <Loader size="lg" />
      </Center>
    );
  }

  const validGames = games.filter(
    (g) => g.location && typeof g.location.lat === 'number' && typeof g.location.lng === 'number' && (g.location.lat !== 0 || g.location.lng !== 0)
  );

  const defaultCenter: [number, number] = validGames.length > 0 
    ? [validGames[0].location.lat, validGames[0].location.lng] 
    : [60.1699, 24.9384];

  return (
    <Box style={{ width: '100%', height: 'calc(100vh - 70px)', position: 'relative', overflow: 'hidden' }}>
      <style jsx global>{`
        .leaflet-popup-content-wrapper, .leaflet-popup-tip {
          background-color: var(--mantine-color-dark-7) !important;
          color: var(--mantine-color-text) !important;
          border: 1px solid var(--mantine-color-dark-4);
        }
        .leaflet-container {
          background-color: var(--mantine-color-dark-9) !important;
          z-index: 1 !important;
        }
        .carto-dark-tiles {
          filter: brightness(0.6) invert(1) contrast(3) hue-rotate(200deg) saturate(0.3) brightness(0.7);
        }
      `}</style>

      <MapContainer 
        center={defaultCenter} 
        zoom={11} 
        style={{ width: '100%', height: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://carto.com/">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
          maxZoom={19}
          className="carto-dark-tiles"
        />
        {validGames.map((game) => {
          const dateStr = game.date?.toDate ? game.date.toDate().toLocaleDateString() : 'N/A';
          const winnerName = userMap.get(game.winnerId) || 'Unknown';

          return (
            <Marker 
              key={game.id} 
              position={[game.location.lat, game.location.lng]}
              {...(customIcon ? { icon: customIcon } : {})}
            >
              <Popup>
                <div style={{ minWidth: '160px', cursor: 'pointer' }} onClick={() => router.push(`/games/${game.id}`)}>
                  <div style={{ fontWeight: 700, fontSize: '14px', color: '#fff', marginBottom: '2px' }}>{game.sport}</div>
                  <div style={{ fontSize: '11px', color: '#adb5bd' }}>{dateStr}</div>
                  <div style={{ fontSize: '12px', color: '#dee2e6', marginTop: '6px' }}><b>Winner:</b> {winnerName}</div>
                  <div style={{ fontSize: '12px', color: '#dee2e6' }}><b>Players:</b> {game.participants?.length || 0}</div>
                  <div style={{ fontSize: '10px', color: '#339af0', marginTop: '6px', textAlign: 'right' }}>Click to view details &rarr;</div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </Box>
  );
}