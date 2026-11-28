import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';

export interface Player { id: string; name: string; phone: string; admin: boolean; salt: string; hash: string; mustChange: boolean; }
export interface Booking { id: string; name: string; phone: string; userId?: string; ownerId: string; guest: boolean; }
export interface Notice { id: string; title: string; text: string; }
export interface AppData { users: Player[]; currentId: string | null; bookings: Booking[]; week: string; cancelled: boolean; openingDay: number; openingHour: number; openingMinute: number; mode: 'auto' | 'open' | 'closed'; notices: Notice[]; notifications: boolean; }
const key = 'shubra-match-local-v1';
export const demoNames = ['محمود حسن', 'عمر خالد', 'يوسف أحمد', 'كريم عادل', 'مصطفى علي', 'إسلام محمد', 'حسن إبراهيم'];
export function cairoParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(date);
  const get = (type: string) => Number(parts.find(p => p.type === type)?.value || 0);
  return { year: get('year'), month: get('month'), day: get('day'), hour: get('hour'), minute: get('minute'), second: get('second') };
}
export function cairoDate(year: number, month: number, day: number, hour: number, minute = 0) {
  const target = Date.UTC(year, month - 1, day, hour, minute);
  let guess = target;
  for (let i = 0; i < 3; i++) { const p = cairoParts(new Date(guess)); guess += target - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second); }
  return new Date(guess);
}
export function getCycle(data?: Pick<AppData, 'openingDay' | 'openingHour' | 'openingMinute'>, now = new Date()) {
  const p = cairoParts(now); const local = new Date(Date.UTC(p.year, p.month - 1, p.day));
  let days = (3 - local.getUTCDay() + 7) % 7;
  if (days === 0 && p.hour >= 21) days = 7;
  local.setUTCDate(local.getUTCDate() + days);
  const y = local.getUTCFullYear(), m = local.getUTCMonth() + 1, d = local.getUTCDate();
  const start = cairoDate(y, m, d, 20), end = cairoDate(y, m, d, 21);
  const dayOffset = (3 - (data?.openingDay ?? 2) + 7) % 7 || 7;
  const openingLocal = new Date(Date.UTC(y, m - 1, d - dayOffset));
  const opens = cairoDate(openingLocal.getUTCFullYear(), openingLocal.getUTCMonth() + 1, openingLocal.getUTCDate(), data?.openingHour ?? 15, data?.openingMinute ?? 0);
  return { week: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, start, end, opens, isOpen: now >= opens && now < start, endedBooking: now >= start };
}
export const dateLabel = (date: Date) => new Intl.DateTimeFormat('ar-EG', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'long' }).format(date);
export const timeLabel = (date: Date) => new Intl.DateTimeFormat('ar-EG', { timeZone: 'Africa/Cairo', hour: 'numeric', minute: '2-digit' }).format(date);
export const openingLabel = (date: Date) => new Intl.DateTimeFormat('ar-EG', { timeZone: 'Africa/Cairo', weekday: 'long', hour: 'numeric', minute: '2-digit' }).format(date);
export const arabicNumber = (value: number) => value.toLocaleString('ar-EG');
export function normalizePhone(phone: string) { return phone.replace(/[٠-٩]/g, c => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[\s()-]/g, '').replace(/^\+20/, '0').replace(/^0020/, '0'); }
export function validPhone(phone: string) { return /^01[0125]\d{8}$/.test(normalizePhone(phone)); }
export async function passwordHash(password: string, salt: string) { return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${password}`); }
export async function makePlayer(name: string, phone: string, password: string, admin = false): Promise<Player> {
  const salt = Crypto.randomUUID(); return { id: Crypto.randomUUID(), name: name.trim(), phone: normalizePhone(phone), admin, salt, hash: await passwordHash(password, salt), mustChange: false };
}
export function freshData(): AppData { return { users: [], currentId: null, bookings: [], week: getCycle().week, cancelled: false, openingDay: 2, openingHour: 15, openingMinute: 0, mode: 'auto', notices: [], notifications: false }; }
export async function loadData(): Promise<AppData> { try { const saved = await AsyncStorage.getItem(key); if (!saved) return freshData(); const data = JSON.parse(saved) as AppData; if (!Array.isArray(data.users) || !Array.isArray(data.bookings)) return freshData(); return data; } catch { return freshData(); } }
export async function persistData(data: AppData) { await AsyncStorage.setItem(key, JSON.stringify(data)); }
export async function createDemo(): Promise<AppData> {
  const user = await makePlayer('أحمد محمد', '01012345678', '123456', true);
  const users = [user, ...await Promise.all(demoNames.map((name, i) => makePlayer(name, `0102000000${i}`, Crypto.randomUUID())))];
  return { ...freshData(), users, currentId: user.id, mode: 'open', bookings: users.slice(1).map((p, i) => ({ id: `demo-${i}`, name: p.name, phone: p.phone, userId: p.id, ownerId: p.id, guest: false })), notices: [{ id: 'welcome', title: 'أهلًا بك في ملعب شبرا', text: 'هذه بيانات تجريبية على جهازك فقط. جرّب الحجز وإضافة ضيف وإدارة الاحتياطي.' }] };
}
