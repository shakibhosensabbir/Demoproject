
import { User, Role, PersonRecord, ApprovalRequest, AuditLog, RecordStatus, RequestStatus, RequestType } from '../types';
import { addDays } from 'date-fns';

const USERS_KEY = 'doculink_users';
const RECORDS_KEY = 'doculink_records';
const REQUESTS_KEY = 'doculink_requests';
const AUDIT_KEY = 'doculink_audit';

const DEMO_USERS: User[] = [
  { id: 'u1', username: 'admin', passwordHash: 'admin123', role: Role.SUPER_ADMIN, station: 'HQ' },
  { id: 'u2', username: 'registrar', passwordHash: 'registrar123', role: Role.REGISTRAR, station: 'Vanderbijlpark' },
  { id: 'u3', username: 'comm_vdb', passwordHash: 'comm123', role: Role.COMMANDER, station: 'Vanderbijlpark' },
  { id: 'u4', username: 'pol_vdb_1', passwordHash: 'pol123', role: Role.POLICE, station: 'Vanderbijlpark' },
  { id: 'u5', username: 'printer1', passwordHash: 'printer123', role: Role.ID_PRINTER, station: 'Vanderbijlpark' },
  { id: 'u6', username: 'verifier1', passwordHash: 'verifier123', role: Role.VERIFIER, station: 'Vanderbijlpark' },
  { id: 'u7', username: 'operator1', passwordHash: 'operator123', role: Role.OPERATOR, station: 'Vanderbijlpark' },
];

const get = <T,>(key: string): T[] => {
  const data = localStorage.getItem(key);
  return data ? JSON.parse(data) : [];
};

const save = <T,>(key: string, data: T[]): void => {
  localStorage.setItem(key, JSON.stringify(data));
};

export const initializeData = () => {
  if (!localStorage.getItem(USERS_KEY)) {
    save(USERS_KEY, DEMO_USERS);
    save(RECORDS_KEY, []);
    save(REQUESTS_KEY, []);
    save(AUDIT_KEY, []);
  }
};

// --- User Management ---
export const getUsers = (): User[] => get<User>(USERS_KEY);
export const findUserByUsername = (username: string): User | undefined => getUsers().find(u => u.username === username);

// --- Record Management ---
export const getRecords = (): PersonRecord[] => {
    const records = get<PersonRecord>(RECORDS_KEY);
    // Update status for expired records on fetch
    return records.map(r => {
        if (new Date(r.expirationDate) < new Date() && r.status === RecordStatus.ACTIVE) {
            return {...r, status: RecordStatus.EXPIRED, trustScore: 0};
        }
        return r;
    });
};
export const getRecordById = (id: string): PersonRecord | undefined => getRecords().find(r => r.id === id);
export const saveRecord = (record: PersonRecord): void => {
  const records = getRecords().filter(r => r.id !== record.id);
  records.push(record);
  save(RECORDS_KEY, records);
};
export const generateNewRecordId = (): string => {
  const year = new Date().getFullYear();
  const randomNumber = Math.floor(100000 + Math.random() * 900000);
  return `DL-${year}-${randomNumber}`;
};

// --- Request Management ---
export const getRequests = (): ApprovalRequest[] => get<ApprovalRequest>(REQUESTS_KEY);
export const saveRequest = (request: ApprovalRequest): void => {
  const requests = getRequests().filter(r => r.id !== request.id);
  requests.push(request);
  save(REQUESTS_KEY, requests);
}

// --- Audit Log ---
export const getAuditLogs = (): AuditLog[] => get<AuditLog>(AUDIT_KEY).sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
export const addAuditLog = (user: User, action: string, details: string): void => {
  const logs = getAuditLogs();
  const newLog: AuditLog = {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    userId: user.id,
    username: user.username,
    action,
    details,
  };
  logs.unshift(newLog);
  save(AUDIT_KEY, logs);
};

// --- Helpers ---
export const sha256 = async (text: string): Promise<string> => {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
};

export const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = error => reject(error);
    });
};
