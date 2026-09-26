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
          iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
          iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
          shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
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
          uMap.set(docSnap.id, data.displayName || 'Unknown User');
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
    <Box style={{ width: '100%', height: 'calc(100vh - 70px)', position: 'relative', overflow: 'hidden', backgroundColor: '#1A1B1E' }}>
      <style jsx global>{`
        .leaflet-popup-content-wrapper, .leaflet-popup-tip {
          background-color: var(--mantine-color-dark-7) !important;
          color: var(--mantine-color-text) !important;
          border: 1px solid var(--mantine-color-dark-4);
        }
        .leaflet-container {
          background-color: #1A1B1E !important;
          z-index: 1 !important;
        }
      `}</style>

      <MapContainer 
        center={defaultCenter} 
        zoom={11} 
        style={{ width: '100%', height: '100%', background: '#1A1B1E' }}
        scrollWheelZoom={true}
        zoomControl={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.stadiamaps.com/" target="_blank">Stadia Maps</a> &copy; <a href="https://openmaptiles.org/" target="_blank">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png"
          maxZoom={19}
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