import React, { createContext, useEffect, useRef, useState, type ReactNode } from 'react';
import * as Crypto from 'expo-crypto';
import { AppData, Player, Booking, loadData, persistData, freshData, getCycle, makePlayer, passwordHash, validPhone, normalizePhone, createDemo } from '@/services/matchService';

interface MatchContextValue {
  data: AppData; ready: boolean; user: Player | undefined; now: Date; storageError: string;
  register: (name: string, phone: string, password: string) => Promise<void>;
  login: (phone: string, password: string) => Promise<void>; demo: () => Promise<void>; logout: () => void;
  book: (guest?: { name: string; phone: string }, playerId?: string) => void; withdraw: (id: string) => void;
  updateSettings: (settings: Partial<Pick<AppData, 'openingDay' | 'openingHour' | 'openingMinute' | 'mode' | 'cancelled' | 'notifications'>>) => void;
  moveWaitlist: (id: string, direction: -1 | 1) => void; changePassword: (old: string, next: string) => Promise<void>;
  resetPassword: (id: string) => Promise<string>; toggleAdmin: (id: string) => void; removeUser: (id: string) => void;
}
export const MatchContext = createContext<MatchContextValue | undefined>(undefined);
export function MatchProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(freshData); const [ready, setReady] = useState(false); const [now, setNow] = useState(new Date()); const [storageError, setStorageError] = useState('');
  const ref = useRef(data); const queue = useRef(Promise.resolve()); const authBusy = useRef(false);
  const user = data.users.find(p => p.id === data.currentId);
  const commit = (next: AppData) => { ref.current = next; setData(next); };
  useEffect(() => { let active = true; loadData().then(saved => { if (active) { ref.current = saved; setData(saved); setReady(true); } }); const timer = setInterval(() => setNow(new Date()), 1000); return () => { active = false; clearInterval(timer); }; }, []);
  useEffect(() => { if (ready) queue.current = queue.current.then(() => persistData(data)).then(() => setStorageError('')).catch(() => setStorageError('تعذر حفظ البيانات على الجهاز. أعد المحاولة.')); }, [data, ready]);
  useEffect(() => { if (!ready) return; const current = ref.current; const cycle = getCycle(current, now); if (cycle.week !== current.week) commit({ ...current, week: cycle.week, bookings: [], cancelled: false, mode: 'auto', notices: [{ id: Crypto.randomUUID(), title: 'أسبوع جديد', text: 'تم تجهيز مباراة الأربعاء القادمة.' }, ...current.notices].slice(0, 30) }); }, [now, ready]);
  const currentUser = () => ref.current.users.find(p => p.id === ref.current.currentId);
  const requireAdmin = () => { if (!currentUser()?.admin) throw new Error('هذه الصلاحية للمسؤول فقط.'); };
  const register = async (name: string, phone: string, password: string) => {
    if (authBusy.current) throw new Error('يرجى الانتظار.');
    if (name.trim().length < 2) throw new Error('اكتب اسمًا من حرفين على الأقل.');
    if (!validPhone(phone)) throw new Error('اكتب رقم موبايل مصري صحيحًا من ١١ رقمًا.');
    if (password.length < 6) throw new Error('كلمة المرور لا تقل عن ٦ أحرف.');
    authBusy.current = true;
    try { const d = ref.current; if (d.users.some(p => p.phone === normalizePhone(phone))) throw new Error('رقم الهاتف مسجل بالفعل.'); const player = await makePlayer(name, phone, password, d.users.length === 0); commit({ ...ref.current, users: [...ref.current.users, player], currentId: player.id }); } finally { authBusy.current = false; }
  };
  const login = async (phone: string, password: string) => { const p = ref.current.users.find(p => p.phone === normalizePhone(phone)); if (!p || await passwordHash(password, p.salt) !== p.hash) throw new Error('رقم الهاتف أو كلمة المرور غير صحيحة.'); commit({ ...ref.current, currentId: p.id }); };
  const demo = async () => { const next = await createDemo(); commit(next); };
  const logout = () => commit({ ...ref.current, currentId: null });
  const book = (guest?: { name: string; phone: string }, playerId?: string) => {
    const d = ref.current, p = currentUser(); if (!p) throw new Error('سجّل الدخول أولًا.'); if (p.mustChange) throw new Error('غيّر كلمة المرور المؤقتة من الإعدادات أولًا.');
    if (playerId) requireAdmin(); const target = playerId ? d.users.find(u => u.id === playerId) : p;
    if (!target) throw new Error('اللاعب غير موجود.');
    const cycle = getCycle(d); if (d.cancelled || cycle.endedBooking || d.mode === 'closed' || (d.mode === 'auto' && !cycle.isOpen)) throw new Error('الحجز غير متاح الآن.');
    if (guest && (guest.name.trim().length < 2 || !validPhone(guest.phone))) throw new Error('اكتب اسم الضيف ورقم موبايل مصري صحيحًا.');
    const phone = guest ? normalizePhone(guest.phone) : target.phone;
    if (d.bookings.some(b => b.phone === phone)) throw new Error('هذا الرقم حجز بالفعل لهذه المباراة.');
    const b: Booking = { id: Crypto.randomUUID(), name: guest ? guest.name.trim() : target.name, phone, guest: !!guest, userId: guest ? undefined : target.id, ownerId: p.id };
    const wait = d.bookings.length >= 10; commit({ ...d, bookings: [...d.bookings, b], notices: [{ id: Crypto.randomUUID(), title: wait ? 'تمت الإضافة للاحتياطي' : 'تم تأكيد الحجز', text: `${b.name} ${wait ? 'في قائمة الانتظار' : 'في قائمة اللعب'} لمباراة الأربعاء.` }, ...d.notices].slice(0, 30) });
  };
  const withdraw = (id: string) => { const d = ref.current, p = currentUser(), index = d.bookings.findIndex(b => b.id === id), b = d.bookings[index]; if (!p || !b) return; if (!p.admin && (b.guest ? b.ownerId !== p.id : b.userId !== p.id)) throw new Error('يمكنك إلغاء حجزك أو ضيوفك فقط.'); const promoted = index < 10 ? d.bookings[10] : undefined; commit({ ...d, bookings: d.bookings.filter(b => b.id !== id), notices: promoted ? [{ id: Crypto.randomUUID(), title: 'ترقية من الاحتياطي', text: `${promoted.name} أصبح ضمن قائمة اللعب. إشعار محلي تجريبي فقط.` }, ...d.notices].slice(0, 30) : d.notices }); };
  const updateSettings = (settings: Parameters<MatchContextValue['updateSettings']>[0]) => { const { notifications, ...adminSettings } = settings; if (Object.keys(adminSettings).length) requireAdmin(); commit({ ...ref.current, ...settings }); };
  const moveWaitlist = (id: string, direction: -1 | 1) => { requireAdmin(); const d = ref.current, list = [...d.bookings], i = list.findIndex(b => b.id === id), j = i + direction; if (i < 10 || j < 10 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; commit({ ...d, bookings: list }); };
  const changePassword = async (old: string, next: string) => { const p = currentUser(); if (!p) return; if (next.length < 6) throw new Error('كلمة المرور الجديدة لا تقل عن ٦ أحرف.'); if (await passwordHash(old, p.salt) !== p.hash) throw new Error('كلمة المرور الحالية غير صحيحة.'); const hash = await passwordHash(next, p.salt); commit({ ...ref.current, users: ref.current.users.map(u => u.id === p.id ? { ...u, hash, mustChange: false } : u) }); };
  const resetPassword = async (id: string) => { requireAdmin(); const temp = Crypto.randomUUID().replace(/-/g, '').slice(0, 8); const salt = Crypto.randomUUID(); const hash = await passwordHash(temp, salt); requireAdmin(); commit({ ...ref.current, users: ref.current.users.map(u => u.id === id ? { ...u, salt, hash, mustChange: true } : u) }); return temp; };
  const toggleAdmin = (id: string) => { requireAdmin(); if (id === ref.current.currentId) throw new Error('لا يمكنك تغيير صلاحيتك بنفسك.'); commit({ ...ref.current, users: ref.current.users.map(u => u.id === id ? { ...u, admin: !u.admin } : u) }); };
  const removeUser = (id: string) => { requireAdmin(); if (id === ref.current.currentId) throw new Error('لا يمكنك حذف حسابك الحالي.'); const d = ref.current; const oldWait = d.bookings.slice(10); const bookings = d.bookings.filter(b => b.userId !== id && (!b.guest || b.ownerId !== id)); const promoted = bookings.slice(0, 10).filter(b => oldWait.some(w => w.id === b.id)); commit({ ...d, bookings, users: d.users.filter(u => u.id !== id), notices: [...promoted.map(b => ({ id: Crypto.randomUUID(), title: 'ترقية من الاحتياطي', text: `${b.name} أصبح ضمن قائمة اللعب (محاكاة).` })), ...d.notices].slice(0, 30) }); };
  return <MatchContext.Provider value={{ data, ready, user, now, storageError, register, login, demo, logout, book, withdraw, updateSettings, moveWaitlist, changePassword, resetPassword, toggleAdmin, removeUser }}>{children}</MatchContext.Provider>;
}
