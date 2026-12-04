export const CUSTOMER_DEMO_STORAGE = 'darna-customer-workflows-v1';

export type DemoMessage = { id: string; sender: 'customer' | 'manager'; body: string; createdAt: string; read: boolean };
export type DemoConversation = { id: string; propertyId: string; status: 'open' | 'closed'; createdAt: string; messages: DemoMessage[]; demo: true };
export type DemoAppointment = { id: string; propertyId: string; date: string; slot: string; displayName: string; status: 'pending' | 'confirmed' | 'rejected' | 'cancelled'; createdAt: string; demo: true };
export type DemoApplication = { id: string; propertyId: string; displayName: string; createdAt: string; status: 'submitted' | 'viewing-requested' | 'waiting' | 'confirmed' | 'declined'; demo: true };
export type CustomerDemoState = { conversations: DemoConversation[]; appointments: DemoAppointment[]; applications: DemoApplication[]; recentlyViewed: { propertyId: string; viewedAt: string }[] };
export type SlotResult = { ok: true; state: CustomerDemoState } | { ok: false; reason: 'unavailable' };

export const emptyCustomerDemoState = (): CustomerDemoState => ({ conversations: [], appointments: [], applications: [], recentlyViewed: [] });

export function loadCustomerDemoState(storage?: Storage): CustomerDemoState {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return emptyCustomerDemoState();
  try {
    const value = target.getItem(CUSTOMER_DEMO_STORAGE);
    if (!value) return emptyCustomerDemoState();
    const parsed: unknown = JSON.parse(value);
    if (isCustomerDemoState(parsed)) return parsed;
  } catch { /* Storage is optional in demo mode. */ }
  return emptyCustomerDemoState();
}

export function saveCustomerDemoState(state: CustomerDemoState, storage?: Storage): void {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  try { target?.setItem(CUSTOMER_DEMO_STORAGE, JSON.stringify(state)); } catch { /* The active session can continue without persistent storage. */ }
}

export function recordRecentlyViewed(propertyId: string, state = loadCustomerDemoState(), now = new Date().toISOString()): CustomerDemoState {
  return { ...state, recentlyViewed: [{ propertyId, viewedAt: now }, ...state.recentlyViewed.filter(item => item.propertyId !== propertyId)].slice(0, 12) };
}

export function sendDemoInquiry(propertyId: string, message: string, state = loadCustomerDemoState(), now = new Date().toISOString()): CustomerDemoState {
  const text = message.trim();
  if (text.length < 8 || text.length > 1000) return state;
  const existing = state.conversations.find(conversation => conversation.propertyId === propertyId && conversation.status === 'open');
  const customerMessage: DemoMessage = { id: `message-${Date.now()}`, sender: 'customer', body: text, createdAt: now, read: false };
  if (existing) return { ...state, conversations: state.conversations.map(conversation => conversation.id === existing.id ? { ...conversation, messages: [...conversation.messages, customerMessage] } : conversation) };
  return { ...state, conversations: [{ id: `conversation-${Date.now()}`, propertyId, status: 'open', createdAt: now, messages: [customerMessage], demo: true }, ...state.conversations] };
}

export function requestDemoAppointment(propertyId: string, date: string, slot: string, displayName: string, state = loadCustomerDemoState(), now = new Date().toISOString()): SlotResult {
  const dateTime = new Date(`${date}T${slot}:00`);
  if (!date || !slot || Number.isNaN(dateTime.getTime()) || dateTime.getTime() <= new Date(now).getTime()) return { ok: false, reason: 'unavailable' };
  const reserved = state.appointments.some(appointment => appointment.propertyId === propertyId && appointment.date === date && appointment.slot === slot && ['pending', 'confirmed'].includes(appointment.status));
  if (reserved) return { ok: false, reason: 'unavailable' };
  const appointment: DemoAppointment = { id: `appointment-${Date.now()}`, propertyId, date, slot, displayName: displayName.trim().slice(0, 60), status: 'pending', createdAt: now, demo: true };
  return { ok: true, state: { ...state, appointments: [appointment, ...state.appointments] } };
}

export function joinDemoWaitingList(propertyId: string, displayName: string, state = loadCustomerDemoState(), now = new Date().toISOString()): CustomerDemoState {
  if (state.applications.some(application => application.propertyId === propertyId && application.displayName === displayName.trim())) return state;
  return { ...state, applications: [...state.applications, { id: `application-${Date.now()}`, propertyId, displayName: displayName.trim().slice(0, 60), createdAt: now, status: 'submitted', demo: true }] };
}

export function replyToDemoConversation(conversationId: string, message: string, state = loadCustomerDemoState(), now = new Date().toISOString()): CustomerDemoState {
  const text = message.trim();
  if (text.length < 2 || text.length > 1000) return state;
  return { ...state, conversations: state.conversations.map(conversation => conversation.id === conversationId ? { ...conversation, messages: [...conversation.messages, { id: `message-${Date.now()}`, sender: 'manager' as const, body: text, createdAt: now, read: false }] } : conversation) };
}

export function changeDemoAppointment(appointmentId: string, status: DemoAppointment['status'], state = loadCustomerDemoState()): CustomerDemoState {
  return { ...state, appointments: state.appointments.map(appointment => appointment.id === appointmentId ? { ...appointment, status } : appointment) };
}

export function isCustomerDemoState(value: unknown): value is CustomerDemoState {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<CustomerDemoState>;
  return Array.isArray(candidate.conversations) && Array.isArray(candidate.appointments) && Array.isArray(candidate.applications) && Array.isArray(candidate.recentlyViewed)
    && candidate.conversations.every(item => item?.demo === true && typeof item.id === 'string' && typeof item.propertyId === 'string' && Array.isArray(item.messages))
    && candidate.appointments.every(item => item?.demo === true && typeof item.id === 'string' && typeof item.propertyId === 'string' && typeof item.date === 'string')
    && candidate.applications.every(item => item?.demo === true && typeof item.id === 'string' && typeof item.propertyId === 'string');
}
