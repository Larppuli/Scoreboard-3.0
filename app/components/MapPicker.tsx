'use client';
import { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import { Button, Box } from '@mantine/core';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix Leaflet marker icon issue using reliable CDN URLs to prevent bundling errors in Next.js
const DefaultIcon = L.icon({
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

interface MapPickerProps {
  initialLat: number;
  initialLng: number;
  onSelectLocation: (lat: number, lng: number) => void;
}

function LocationMarker({ position, setPosition }: { position: [number, number] | null, setPosition: (pos: [number, number]) => void }) {
  useMapEvents({
    click(e) {
      setPosition([e.latlng.lat, e.latlng.lng]);
    },
  });

  return position === null ? null : (
    <Marker position={position} />
  );
}

export default function MapPicker({ initialLat, initialLng, onSelectLocation }: MapPickerProps) {
  const [position, setPosition] = useState<[number, number]>([initialLat, initialLng]);

  return (
    <Box h="100%" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <Box style={{ flex: 1, width: '100%', borderRadius: '8px', overflow: 'hidden' }}>
        <MapContainer 
          center={[initialLat, initialLng]} 
          zoom={13} 
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <LocationMarker position={position} setPosition={setPosition} />
        </MapContainer>
      </Box>
      <Button 
        fullWidth 
        color="blue" 
        onClick={() => onSelectLocation(position[0], position[1])}
      >
        Confirm Location ({position[0].toFixed(4)}, {position[1].toFixed(4)})
      </Button>
    </Box>
  );
}