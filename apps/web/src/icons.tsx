import { useEffect, useRef, useState, type ReactElement } from 'react';
import {
  ArrowLeft, Backpack, Bell, BookOpen, Camera, Check, Clock, Cloud, Coins, Copy, Dices, DoorOpen, Download,
  Eye, FlaskConical, Globe, Hand, Heart, Home, Key, Lock, Mail, Map as MapIcon, MapPin, Monitor, Moon,
  Pencil, Play, Plus, QrCode, Radar, RefreshCw, Ruler, Save, ScrollText, Search, Send, Settings,
  Shield, Signal, Skull, Sparkles, Star, Sun, Swords, TriangleAlert, Undo2, User, Users, Volume2,
  VolumeX, Wand2, Wifi, WifiOff, X,
  type LucideIcon,
} from 'lucide-react';
import { useUISettings } from './uiSettings.js';

export type IconName =
  | 'home'
  | 'user'
  | 'wand'
  | 'bag'
  | 'swords'
  | 'map'
  | 'flask'
  | 'globe'
  | 'plus'
  | 'pencil'
  | 'undo'
  | 'moon'
  | 'sun'
  | 'lock'
  | 'eye'
  | 'x'
  | 'wifi'
  | 'offline'
  | 'check'
  | 'back'
  | 'book'
  | 'bell'
  | 'monitor'
  | 'radar'
  | 'play'
  | 'users'
  | 'qr'
  | 'dice'
  | 'key'
  | 'door'
  | 'signal'
  | 'refresh'
  | 'search'
  | 'save'
  | 'shield'
  | 'skull'
  | 'clock'
  | 'star'
  | 'warn'
  | 'sparkles'
  | 'cloud'
  | 'mail'
  | 'send'
  | 'download'
  | 'coins'
  | 'hand'
  | 'pin'
  | 'heart'
  | 'scroll'
  | 'camera'
  | 'gear'
  | 'volume'
  | 'mute'
  | 'ruler'
  | 'copy';

const PATHS: Record<IconName, ReactElement> = {
  home: (
    <>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V21h14V9.5" />
      <path d="M9 21v-6h6v6" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1.5-4 14.5-4 16 0" />
    </>
  ),
  wand: (
    <>
      <path d="m3 21 9-9" />
      <path d="M15 4V2" />
      <path d="M15 16v-2" />
      <path d="M8 9h2" />
      <path d="M20 9h2" />
      <path d="m17.8 11.8 1.4 1.4" />
      <path d="m17.8 6.2 1.4-1.4" />
      <path d="m12.2 6.2-1.4-1.4" />
      <path d="m12.2 11.8-1.4 1.4" />
    </>
  ),
  bag: (
    <>
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
      <path d="M3 6h18" />
      <path d="M16 10a4 4 0 0 1-8 0" />
    </>
  ),
  swords: (
    <>
      <polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5" />
      <line x1="13" x2="19" y1="19" y2="13" />
      <line x1="16" x2="20" y1="16" y2="20" />
      <line x1="19" x2="21" y1="21" y2="19" />
      <polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5" />
      <line x1="5" x2="9" y1="14" y2="18" />
      <line x1="7" x2="4" y1="17" y2="20" />
      <line x1="3" x2="5" y1="19" y2="21" />
    </>
  ),
  map: (
    <>
      <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z" />
      <path d="M9 4v14" />
      <path d="M15 6v14" />
    </>
  ),
  flask: (
    <>
      <path d="M10 2v6.3L4.5 19a1 1 0 0 0 .9 1.5h13.2a1 1 0 0 0 .9-1.5L14 8.3V2" />
      <path d="M8.5 2h7" />
      <path d="M7 15h10" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3c2.7 2.6 4 5.6 4 9s-1.3 6.4-4 9c-2.7-2.6-4-5.6-4-9s1.3-6.4 4-9Z" />
    </>
  ),
  plus: (
    <>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </>
  ),
  pencil: (
    <>
      <path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
      <path d="m15 5 4 4" />
    </>
  ),
  undo: (
    <>
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
    </>
  ),
  moon: <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.9 4.9 1.4 1.4" />
      <path d="m17.7 17.7 1.4 1.4" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.3 17.7-1.4 1.4" />
      <path d="m19.1 4.9-1.4 1.4" />
    </>
  ),
  lock: (
    <>
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  x: (
    <>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </>
  ),
  wifi: (
    <>
      <path d="M2 8.82a15 15 0 0 1 20 0" />
      <path d="M5 12.86a10 10 0 0 1 14 0" />
      <path d="M8.5 16.43a5 5 0 0 1 7 0" />
      <path d="M12 20h.01" />
    </>
  ),
  offline: (
    <>
      <path d="m2 2 20 20" />
      <path d="M8.5 16.5a5 5 0 0 1 7 0" />
      <path d="M5 13a10 10 0 0 1 4.2-2.3" />
      <path d="M14.8 10.9A10 10 0 0 1 19 13" />
      <path d="M2 8.8a15 15 0 0 1 4.4-2.5" />
      <path d="M17.6 6.5A15 15 0 0 1 22 8.8" />
      <path d="M12 20h.01" />
    </>
  ),
  check: <path d="M20 6 9 17l-5-5" />,
  back: (
    <>
      <path d="m12 19-7-7 7-7" />
      <path d="M19 12H5" />
    </>
  ),
  book: (
    <>
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
    </>
  ),
  bell: (
    <>
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </>
  ),
  monitor: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M9 20h6" />
      <path d="M12 16v4" />
    </>
  ),
  radar: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4.5" />
      <path d="M12 12 18.5 5.5" />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
    </>
  ),
  play: <path d="M7 4.5v15l13-7.5-13-7.5Z" />,
  users: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c1-3.5 12-3.5 13 0" />
      <path d="M16 5a3.5 3.5 0 0 1 0 7" />
      <path d="M17.5 16.5c2 .8 3 2 3.5 3.5" />
    </>
  ),
  qr: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <path d="M14 14h3v3h-3z" />
      <path d="M21 14v3" />
      <path d="M14 21h3" />
      <path d="M21 21h.01" />
    </>
  ),
  dice: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <circle cx="8.5" cy="8.5" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="8.5" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="8.5" cy="15.5" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="15.5" r="1.3" fill="currentColor" stroke="none" />
    </>
  ),
  key: (
    <>
      <circle cx="8" cy="15" r="4.5" />
      <path d="m11 12 9-9" />
      <path d="m16 7 3 3" />
      <path d="m13.5 9.5 2.5 2.5" />
    </>
  ),
  door: (
    <>
      <path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16" />
      <path d="M2 21h20" />
      <circle cx="12.5" cy="12" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  signal: (
    <>
      <path d="M5.5 10.5a9 9 0 0 1 13 0" />
      <path d="M8.5 13.5a5 5 0 0 1 7 0" />
      <circle cx="12" cy="17.5" r="1.6" fill="currentColor" stroke="none" />
      <path d="M2.5 7.5a13.5 13.5 0 0 1 19 0" />
    </>
  ),
  refresh: (
    <>
      <path d="M21 12a9 9 0 1 1-2.64-6.36" />
      <path d="M21 3v6h-6" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </>
  ),
  save: (
    <>
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z" />
      <path d="M17 21v-8H7v8" />
      <path d="M7 3v5h8" />
    </>
  ),
  shield: (
    <>
      <path d="M12 2.5 19 5.5v5.2c0 4.6-3 7.9-7 9.8-4-1.9-7-5.2-7-9.8V5.5l7-3Z" />
    </>
  ),
  skull: (
    <>
      <circle cx="12" cy="10" r="6.5" />
      <path d="M9 16.5V19a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1v-2.5" />
      <circle cx="9.5" cy="10" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="10" r="1.2" fill="currentColor" stroke="none" />
      <path d="M12 13v2.5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </>
  ),
  star: <path d="m12 3 2.7 5.8 6.3.8-4.6 4.3 1.2 6.1L12 17l-5.6 3 1.2-6.1L3 9.6l6.3-.8L12 3Z" />,
  warn: (
    <>
      <path d="M12 3 2.5 20h19L12 3Z" />
      <path d="M12 10v4.5" />
      <circle cx="12" cy="17.2" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  sparkles: (
    <>
      <path d="M12 4l1.7 4.3L18 10l-4.3 1.7L12 16l-1.7-4.3L6 10l4.3-1.7L12 4Z" />
      <path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2Z" />
    </>
  ),
  cloud: (
    <>
      <path d="M7 18a4.5 4.5 0 1 1 .8-8.9A6 6 0 0 1 19 11a3.5 3.5 0 0 1-1 7H7Z" />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </>
  ),
  send: (
    <>
      <path d="M22 2 11 13" />
      <path d="M22 2 15 22l-4-9-9-4 20-7Z" />
    </>
  ),
  download: (
    <>
      <path d="M12 3v12" />
      <path d="m7 10 5 5 5-5" />
      <path d="M4 21h16" />
    </>
  ),
  coins: (
    <>
      <circle cx="9" cy="9" r="6" />
      <path d="M14.5 5.5a6 6 0 1 1-9 9" />
      <path d="M9 7v4" />
      <path d="M7.5 8.5h3" />
    </>
  ),
  hand: (
    <>
      <path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11" />
      <path d="M11 11V4.5a1.5 1.5 0 0 1 3 0V11" />
      <path d="M14 11V6a1.5 1.5 0 0 1 3 0v7" />
      <path d="M17 13v-1.5a1.5 1.5 0 0 1 3 0V15a7 7 0 0 1-7 7h-1c-3 0-5-1.5-6.5-4L4 14.5c-.8-1.2.8-2.7 2-1.7L8 14" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11Z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  heart: <path d="M12 20.5C6 16.5 3 13.3 3 9.6A4.6 4.6 0 0 1 7.6 5c1.8 0 3.4 1 4.4 2.5A5.4 5.4 0 0 1 16.4 5 4.6 4.6 0 0 1 21 9.6c0 3.7-3 6.9-9 10.9Z" />,
  scroll: (
    <>
      <path d="M6 3h11a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H8" />
      <path d="M6 3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h2" />
      <path d="M9 8h6" />
      <path d="M9 12h6" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8h3l2-2.5h6L17 8h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
      <circle cx="12" cy="13.5" r="3.5" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7" />
    </>
  ),
  volume: (
    <>
      <path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" />
      <path d="M15 9a4.2 4.2 0 0 1 0 6" />
      <path d="M17.5 6.5a8 8 0 0 1 0 11" />
    </>
  ),
  mute: (
    <>
      <path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" />
      <path d="m15 9 6 6" />
      <path d="m21 9-6 6" />
    </>
  ),
  ruler: (
    <>
      <path d="M3 17.5 17.5 3 21 6.5 6.5 21 3 17.5Z" />
      <path d="m8 13 1.8 1.8" />
      <path d="m11 10 1.8 1.8" />
      <path d="m14 7 1.8 1.8" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </>
  ),
};

/** set di icone open source Lucide (licenza ISC — vedi README, sezione Licenze) */
/** set "rpg": varianti a tema D&D per le icone principali, le altre ereditano le classiche */
const RPG: Partial<Record<IconName, ReactElement>> = {
  dice: (
    <>
      <polygon points="12 2 21 7 21 17 12 22 3 17 3 7 12 2" />
      <polygon points="12 7.5 16.8 15.5 7.2 15.5 12 7.5" />
      <path d="M12 2v5.5" />
      <path d="M21 7l-4.2 8.5" />
      <path d="M3 7l4.2 8.5" />
      <path d="M12 22v-6.5" />
      <path d="M21 17l-4.2-1.5" />
      <path d="M3 17l4.2-1.5" />
    </>
  ),
  swords: (
    <>
      <path d="M12 2.5 19 5.5v5.2c0 4.6-3 7.9-7 9.8-4-1.9-7-5.2-7-9.8V5.5l7-3Z" />
      <path d="M12 6.5v8" />
      <path d="M9.2 10h5.6" />
      <circle cx="12" cy="16.6" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  book: (
    <>
      <path d="M12 6.2C10 4.9 7.2 4.3 4 4.3v14.4c3.2 0 6 .6 8 1.9 2-1.3 4.8-1.9 8-1.9V4.3c-3.2 0-6 .6-8 1.9Z" />
      <path d="M12 6.2v14.4" />
    </>
  ),
  flask: (
    <>
      <path d="M10 2.5h4" />
      <path d="M11 2.5v4.6L6.6 15a2.6 2.6 0 0 0 2.3 3.9h6.2a2.6 2.6 0 0 0 2.3-3.9L13 7.1V2.5" />
      <path d="M8 14.5h8" />
      <circle cx="11" cy="17" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="13.6" cy="15.8" r="0.7" fill="currentColor" stroke="none" />
    </>
  ),
  map: (
    <>
      <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z" />
      <path d="M9 4v14" />
      <path d="M15 6v14" />
      <path d="m10.2 10.2 3.6 3.6" />
      <path d="m13.8 10.2-3.6 3.6" />
    </>
  ),
  bag: (
    <>
      <path d="M8 7V5a4 4 0 0 1 8 0v2" />
      <rect x="5" y="7" width="14" height="13" rx="3" />
      <path d="M9 12h6v5H9z" />
    </>
  ),
  wand: (
    <>
      <path d="m4 20 8.5-8.5" />
      <path d="M15.5 3.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9.9-2.1Z" />
      <path d="M19.5 12l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6.6-1.4Z" />
      <path d="M9.5 4.5l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5.5-1.2Z" />
    </>
  ),
};

const LUCIDE: Record<IconName, LucideIcon> = {
  home: Home, user: User, wand: Wand2, bag: Backpack, swords: Swords, map: MapIcon, flask: FlaskConical,
  globe: Globe, plus: Plus, pencil: Pencil, undo: Undo2, moon: Moon, sun: Sun, lock: Lock, eye: Eye,
  x: X, wifi: Wifi, offline: WifiOff, check: Check, back: ArrowLeft, book: BookOpen, bell: Bell,
  monitor: Monitor, radar: Radar, play: Play, users: Users, qr: QrCode, dice: Dices, key: Key,
  door: DoorOpen, signal: Signal, refresh: RefreshCw, search: Search, save: Save,
  shield: Shield, skull: Skull, clock: Clock, star: Star, warn: TriangleAlert, sparkles: Sparkles,
  cloud: Cloud, mail: Mail, send: Send, download: Download, coins: Coins, hand: Hand, pin: MapPin,
  heart: Heart, scroll: ScrollText,
  camera: Camera, gear: Settings, volume: Volume2, mute: VolumeX, ruler: Ruler, copy: Copy,
};

/** nomi di tutte le icone disponibili (per i selettori negli editor custom) */
export const ICON_NAMES = Object.keys(LUCIDE) as IconName[];

export default function Icon({ name, size = 16, className = '', candy = false }: { name: IconName; size?: number; className?: string; candy?: boolean }) {
  const { iconSet } = useUISettings();
  // tile candy: alcuni glifi non sono centrati nel viewBox 24x24 -> li recentro misurando il bbox reale
  const tileRef = useRef<HTMLSpanElement | null>(null);
  const [glyphShift, setGlyphShift] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (!candy) return;
    const svg = tileRef.current?.querySelector('svg');
    if (!svg || typeof (svg as SVGSVGElement).getBBox !== 'function') return;
    try {
      const bb = (svg as SVGSVGElement).getBBox();
      if (!bb.width || !bb.height) return;
      const sx = (12 - (bb.x + bb.width / 2)) / 24 * size;
      const sy = (12 - (bb.y + bb.height / 2)) / 24 * size;
      // sanity check: alcuni WebView restituiscono il bbox in pixel invece che in unita'
      // viewBox -> shift enorme e glifo spostato fuori centro. I glifi reali sono centrati
      // nel 24x24 (shift <= ~1px), quindi oltre size/6 la misura e' inaffidabile: niente shift
      const sane = Math.abs(sx) <= size / 6 && Math.abs(sy) <= size / 6;
      setGlyphShift(!sane || (Math.abs(sx) < 0.05 && Math.abs(sy) < 0.05) ? null : { x: sx, y: sy });
    } catch { /* getBBox non disponibile (es. test): niente shift */ }
  }, [candy, name, iconSet, size]);
  const paths = iconSet === 'rpg' ? (RPG[name] ?? PATHS[name]) : PATHS[name];
  const cls = `icon${className ? ` ${className}` : ''}`;
  const inner =
    iconSet === 'lucide' ? (
      (() => {
        const L = LUCIDE[name] ?? Search;
        return <L size={size} strokeWidth={1.8} className={cls} aria-hidden="true" />;
      })()
    ) : (
      <svg
        className={cls}
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={iconSet === 'rpg' ? 2.1 : 1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        {paths}
      </svg>
    );
  if (candy) {
    // tile colorata: dimensioni inline (dipendono da size), colori/allineamento dalla classe CSS
    // .candy-icon (gradiente accent->accent2 del tema, glifo centrato)
    const pad = Math.max(2, Math.round(size * 0.18));
    const box = size + pad * 2;
    return (
      <span
        ref={tileRef}
        className={`candy-icon${className ? ` ${className}` : ''}`}
        style={{ width: box, height: box }}
        aria-hidden="true"
      >
        <span style={{ display: 'inline-flex', transform: glyphShift ? `translate(${glyphShift.x}px, ${glyphShift.y}px)` : undefined }}>
          {inner}
        </span>
      </span>
    );
  }
  return inner;
}
