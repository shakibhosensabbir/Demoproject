
export enum Role {
  SUPER_ADMIN = 'Super Admin',
  REGISTRAR = 'Registrar',
  POLICE = 'Police',
  COMMANDER = 'Commander',
  VERIFIER = 'Verifier',
  OPERATOR = 'Operator',
  ID_PRINTER = 'ID Printer',
}

export interface User {
  id: string;
  username: string;
  passwordHash: string; // Storing plain text password for this demo
  role: Role;
  station: string;
}

export interface DocumentFile {
  name: string;
  contentBase64: string;
  mimeType: string;
}

export enum RecordStatus {
  ACTIVE = 'Active',
  EXPIRED = 'Expired',
  FLAGGED = 'Flagged',
  READY_FOR_PRINTING = 'Ready for Printing',
  PRINTED = 'Printed',
}

export interface PersonRecord {
  id: string; // DL-YYYY-XXXXXX
  firstName: string;
  lastName: string;
  idNumber: string;
  dateOfBirth: string;
  photoBase64: string;
  fingerprintHash: string; // SHA-256
  additionalDocuments: DocumentFile[];
  registeredBy: string; // user id
  registrationDate: string; // ISO string
  expirationDate: string; // ISO string
  trustScore: number;
  status: RecordStatus;
  station: string;
}

export enum RequestStatus {
  PENDING = 'Pending',
  APPROVED = 'Approved',
  DENIED = 'Denied',
}

export enum RequestType {
  FLAG = 'Flag',
  UNFLAG = 'Unflag',
  PRINT = 'Request Print'
}

export interface ApprovalRequest {
  id: string;
  recordId: string;
  recordName: string;
  requestedBy: string; // username
  station: string;
  requestType: RequestType;
  reason: string;
  status: RequestStatus;
  requestDate: string; // ISO string
  reviewedBy?: string; // username
  reviewDate?: string; // ISO string
  approvalCode?: string;
}

export interface AuditLog {
  id: string;
  timestamp: string; // ISO string
  userId: string;
  username: string;
  action: string;
  details: string;
}
