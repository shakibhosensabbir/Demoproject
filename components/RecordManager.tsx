
import React, { useState, useCallback, useMemo, useRef } from 'react';
import { User, PersonRecord, RecordStatus, Role, ApprovalRequest, RequestType, RequestStatus } from '../types';
import * as db from '../services/database';
import { format, addDays } from 'date-fns';
import { useDropzone } from 'react-dropzone';
import { CameraIcon, FingerprintIcon, SearchIcon, UploadIcon, UserIcon, DetailsIcon, FlagIcon, PrintIcon, DenyIcon, ApproveIcon, DownloadIcon } from './Icons';
import IDCard from './IDCard';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

interface RecordManagerProps {
  currentUser: User;
}

const statusColors: { [key in RecordStatus]: string } = {
  [RecordStatus.ACTIVE]: 'bg-green-100 text-green-800',
  [RecordStatus.EXPIRED]: 'bg-yellow-100 text-yellow-800',
  [RecordStatus.FLAGGED]: 'bg-red-100 text-red-800',
  [RecordStatus.READY_FOR_PRINTING]: 'bg-blue-100 text-blue-800',
  [RecordStatus.PRINTED]: 'bg-gray-100 text-gray-800',
};

// Main Component
const RecordManager: React.FC<RecordManagerProps> = ({ currentUser }) => {
  const [view, setView] = useState<'search' | 'register' | 'detail' | 'approvals' | 'printing'>('search');
  const [selectedRecord, setSelectedRecord] = useState<PersonRecord | null>(null);
  const [records, setRecords] = useState<PersonRecord[]>(() => db.getRecords());
  const [requests, setRequests] = useState<ApprovalRequest[]>(() => db.getRequests());

  const refreshData = useCallback(() => {
    setRecords(db.getRecords());
    setRequests(db.getRequests());
  }, []);

  const handleViewRecord = (record: PersonRecord) => {
    setSelectedRecord(record);
    setView('detail');
  };

  const renderContent = () => {
    switch (view) {
      case 'register':
        return <RegistrationForm currentUser={currentUser} onFinish={() => { refreshData(); setView('search'); }} />;
      case 'detail':
        return selectedRecord && <RecordDetail record={selectedRecord} currentUser={currentUser} onBack={() => setView('search')} onUpdate={refreshData} />;
      case 'approvals':
        return <ApprovalQueue currentUser={currentUser} requests={requests.filter(r => r.station === currentUser.station && r.status === RequestStatus.PENDING)} onUpdate={refreshData} />;
      case 'printing':
        return <PrintQueue records={records.filter(r => r.status === RecordStatus.READY_FOR_PRINTING)} onUpdate={refreshData} currentUser={currentUser} />;
      case 'search':
      default:
        return <SearchAndList records={records} onRegister={() => setView('register')} onViewRecord={handleViewRecord} currentUser={currentUser} />;
    }
  };

  const canRegister = currentUser.role === Role.REGISTRAR;
  const canApprove = currentUser.role === Role.COMMANDER;
  const canPrint = currentUser.role === Role.ID_PRINTER;

  return (
    <div className="p-6">
      <div className="flex items-center space-x-4 mb-6">
        <button onClick={() => setView('search')} className={`px-4 py-2 rounded-md ${view === 'search' ? 'bg-brand-dark-blue text-white' : 'bg-white'}`}>Search Records</button>
        {canRegister && <button onClick={() => setView('register')} className={`px-4 py-2 rounded-md ${view === 'register' ? 'bg-brand-dark-blue text-white' : 'bg-white'}`}>Register Person</button>}
        {canApprove && <button onClick={() => setView('approvals')} className={`px-4 py-2 rounded-md ${view === 'approvals' ? 'bg-brand-dark-blue text-white' : 'bg-white'}`}>Approval Queue</button>}
        {canPrint && <button onClick={() => setView('printing')} className={`px-4 py-2 rounded-md ${view === 'printing' ? 'bg-brand-dark-blue text-white' : 'bg-white'}`}>Print Queue</button>}
      </div>
      {renderContent()}
    </div>
  );
};

// Registration Form Component
const RegistrationForm: React.FC<{ currentUser: User, onFinish: () => void }> = ({ currentUser, onFinish }) => {
  const [formData, setFormData] = useState({ firstName: '', lastName: '', idNumber: '', dateOfBirth: '' });
  const [photo, setPhoto] = useState<string | null>(null);
  const [fingerprint, setFingerprint] = useState<{ text: string, hash: string } | null>(null);
  const [docs, setDocs] = useState<File[]>([]);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState('');

  const onDrop = useCallback((acceptedFiles: File[]) => {
    setDocs(prev => [...prev, ...acceptedFiles].slice(0, 10));
  }, []);
  const { getRootProps, getInputProps, isDragActive } = useDropzone({ onDrop, maxFiles: 10 });

  const handlePhotoCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const base64 = await db.fileToBase64(e.target.files[0]);
      setPhoto(base64);
    }
  };

  const handleFingerprintScan = async () => {
    const randomData = crypto.randomUUID();
    const hash = await db.sha256(randomData);
    setFingerprint({ text: randomData, hash });
  };
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consent) { setError('Consent is required.'); return; }
    if (!photo || !fingerprint) { setError('Photo and fingerprint are required.'); return; }
    
    const additionalDocuments = await Promise.all(docs.map(async doc => ({
      name: doc.name,
      contentBase64: await db.fileToBase64(doc),
      mimeType: doc.type,
    })));

    const newRecord: PersonRecord = {
      id: db.generateNewRecordId(),
      ...formData,
      photoBase64: photo,
      fingerprintHash: fingerprint.hash,
      additionalDocuments,
      registeredBy: currentUser.id,
      registrationDate: new Date().toISOString(),
      expirationDate: addDays(new Date(), 90).toISOString(),
      trustScore: 100,
      status: RecordStatus.ACTIVE,
      station: currentUser.station,
    };

    db.saveRecord(newRecord);
    db.addAuditLog(currentUser, 'REGISTER_PERSON', `Registered ${newRecord.firstName} ${newRecord.lastName} (ID: ${newRecord.id})`);
    onFinish();
  };

  return (
     <form onSubmit={handleSubmit} className="bg-white p-6 rounded-lg shadow-md space-y-6">
        <h2 className="text-2xl font-bold text-brand-dark-blue">New Person Registration</h2>
        {error && <p className="text-red-500 bg-red-100 p-2 rounded">{error}</p>}
        {/* ... form fields, photo, fingerprint, docs ... */}
         <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <input type="text" placeholder="First Name" value={formData.firstName} onChange={e => setFormData({...formData, firstName: e.target.value})} required className="p-2 border rounded"/>
            <input type="text" placeholder="Last Name" value={formData.lastName} onChange={e => setFormData({...formData, lastName: e.target.value})} required className="p-2 border rounded"/>
            <input type="text" placeholder="ID Number" value={formData.idNumber} onChange={e => setFormData({...formData, idNumber: e.target.value})} required className="p-2 border rounded"/>
            <input type="date" placeholder="Date of Birth" value={formData.dateOfBirth} onChange={e => setFormData({...formData, dateOfBirth: e.target.value})} required className="p-2 border rounded"/>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div className="flex flex-col items-center">
                {photo ? <img src={photo} alt="capture" className="w-32 h-32 rounded object-cover"/> : <div className="w-32 h-32 bg-gray-200 rounded flex items-center justify-center"><UserIcon className="w-16 h-16 text-gray-400"/></div>}
                <label className="mt-2 cursor-pointer bg-brand-light-blue text-white px-4 py-2 rounded flex items-center space-x-2"><CameraIcon/><span>Capture Photo</span><input type="file" accept="image/*" className="hidden" onChange={handlePhotoCapture} /></label>
            </div>
             <div className="flex flex-col items-center">
                {fingerprint ? <div className="w-32 h-32 bg-green-100 rounded flex items-center justify-center"><FingerprintIcon className="w-16 h-16 text-green-500"/></div> : <div className="w-32 h-32 bg-gray-200 rounded flex items-center justify-center"><FingerprintIcon className="w-16 h-16 text-gray-400"/></div>}
                <button type="button" onClick={handleFingerprintScan} className="mt-2 bg-brand-light-blue text-white px-4 py-2 rounded flex items-center space-x-2"><FingerprintIcon/><span>Scan Fingerprint</span></button>
                {fingerprint && <p className="text-xs text-gray-500 mt-1 truncate w-40" title={fingerprint.hash}>{fingerprint.hash}</p>}
            </div>
        </div>

        <div {...getRootProps()} className={`p-6 border-2 border-dashed rounded text-center cursor-pointer ${isDragActive ? 'border-brand-dark-blue bg-blue-50' : 'border-gray-300'}`}>
            <input {...getInputProps()} />
            <UploadIcon className="w-8 h-8 mx-auto text-gray-400"/>
            <p>Drag 'n' drop up to 10 documents here, or click to select files.</p>
        </div>
        <ul>{docs.map((file, i) => <li key={i}>{file.name}</li>)}</ul>

        <div className="flex items-center space-x-2">
            <input type="checkbox" id="consent" checked={consent} onChange={e => setConsent(e.target.checked)} />
            <label htmlFor="consent">I confirm the individual has provided consent for their data to be stored.</label>
        </div>
        <button type="submit" className="w-full bg-brand-dark-blue text-white py-2 rounded">Register</button>
     </form>
  );
};

// Search and List Component
const SearchAndList: React.FC<{ records: PersonRecord[], onRegister: () => void, onViewRecord: (record: PersonRecord) => void, currentUser: User }> = ({ records, onViewRecord }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const filteredRecords = useMemo(() => records.filter(r => 
        r.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
        `${r.firstName} ${r.lastName}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.idNumber.toLowerCase().includes(searchTerm.toLowerCase())
    ), [records, searchTerm]);

    return (
        <div className="bg-white p-6 rounded-lg shadow-md">
            <div className="flex items-center border rounded-md mb-4">
                <SearchIcon className="w-5 h-5 mx-2 text-gray-400"/>
                <input type="text" placeholder="Search by ID, Name, or ID Number..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full p-2 outline-none"/>
            </div>
            <div className="overflow-x-auto">
                <table className="w-full text-left">
                    <thead><tr className="bg-gray-50"><th className="p-2">Record ID</th><th>Full Name</th><th>Status</th><th>Expiration</th><th>Actions</th></tr></thead>
                    <tbody>
                        {filteredRecords.map(record => (
                            <tr key={record.id} className="border-b hover:bg-gray-50">
                                <td className="p-2 font-mono">{record.id}</td>
                                <td>{`${record.firstName} ${record.lastName}`}</td>
                                <td><span className={`px-2 py-1 text-xs font-semibold rounded-full ${statusColors[record.status]}`}>{record.status}</span></td>
                                <td className="font-mono">{format(new Date(record.expirationDate), 'yyyy-MM-dd')}</td>
                                <td><button onClick={() => onViewRecord(record)} className="text-brand-dark-blue hover:underline flex items-center space-x-1"><DetailsIcon/><span>Details</span></button></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

// Record Detail Component
const RecordDetail: React.FC<{ record: PersonRecord, currentUser: User, onBack: () => void, onUpdate: () => void }> = ({ record, currentUser, onBack, onUpdate }) => {
  const [reason, setReason] = useState('');
  
  const handleRequest = (type: RequestType) => {
    if (!reason) { alert('A reason is required.'); return; }
    const newRequest: ApprovalRequest = {
        id: crypto.randomUUID(),
        recordId: record.id,
        recordName: `${record.firstName} ${record.lastName}`,
        requestedBy: currentUser.username,
        station: currentUser.station,
        requestType: type,
        reason,
        status: RequestStatus.PENDING,
        requestDate: new Date().toISOString(),
    };
    db.saveRequest(newRequest);
    db.addAuditLog(currentUser, 'CREATE_REQUEST', `Created ${type} request for record ${record.id}`);
    onUpdate();
    setReason('');
    alert('Request submitted for approval.');
  };

  const canRequest = currentUser.role === Role.POLICE;

  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith('image/')) return '🖼️';
    if (mimeType === 'application/pdf') return '📄';
    return '📎';
  }

  const downloadFile = (file: {name: string, contentBase64: string}) => {
    const link = document.createElement('a');
    link.href = file.contentBase64;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <div className="bg-white p-6 rounded-lg shadow-md">
        <button onClick={onBack} className="mb-4 text-brand-dark-blue hover:underline">&larr; Back to Search</button>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-1">
                <IDCard record={record} />
            </div>
            <div className="md:col-span-2 space-y-4">
                <h2 className="text-2xl font-bold">{record.firstName} {record.lastName}</h2>
                <div><span className={`px-3 py-1 text-sm font-semibold rounded-full ${statusColors[record.status]}`}>{record.status}</span></div>
                {/* ... other details ... */}
                 <div className="grid grid-cols-2 gap-4 text-sm">
                    <div><strong>Record ID:</strong> <span className="font-mono">{record.id}</span></div>
                    <div><strong>ID Number:</strong> {record.idNumber}</div>
                    <div><strong>Date of Birth:</strong> {format(new Date(record.dateOfBirth), 'yyyy-MM-dd')}</div>
                    <div><strong>Station:</strong> {record.station}</div>
                    <div><strong>Registered:</strong> {format(new Date(record.registrationDate), 'yyyy-MM-dd HH:mm')}</div>
                    <div><strong>Expires:</strong> {format(new Date(record.expirationDate), 'yyyy-MM-dd')}</div>
                </div>

                <div>
                    <h3 className="font-bold">Additional Documents</h3>
                    <ul className="list-disc list-inside">
                        {record.additionalDocuments.map((doc, i) => (
                          <li key={i} className="flex items-center space-x-2">
                            <span>{getFileIcon(doc.mimeType)} {doc.name}</span>
                            <button onClick={() => downloadFile(doc)} className="text-blue-500 hover:underline"><DownloadIcon/></button>
                          </li>
                        ))}
                    </ul>
                </div>

                {canRequest && (
                    <div className="p-4 border rounded-lg bg-gray-50">
                        <h3 className="font-bold mb-2">Officer Actions</h3>
                        <textarea value={reason} onChange={e => setReason(e.target.value)} placeholder="Reason for request..." className="w-full p-2 border rounded mb-2"></textarea>
                        <div className="flex space-x-2">
                           {record.status !== RecordStatus.FLAGGED && <button onClick={() => handleRequest(RequestType.FLAG)} className="flex items-center space-x-2 bg-red-500 text-white px-3 py-1 rounded"><FlagIcon/><span>Request Flag</span></button>}
                           {record.status === RecordStatus.FLAGGED && <button onClick={() => handleRequest(RequestType.UNFLAG)} className="flex items-center space-x-2 bg-green-500 text-white px-3 py-1 rounded"><ApproveIcon/><span>Request Un-Flag</span></button>}
                           <button onClick={() => handleRequest(RequestType.PRINT)} className="flex items-center space-x-2 bg-blue-500 text-white px-3 py-1 rounded"><PrintIcon/><span>Request Print</span></button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    </div>
  );
};

// Approval Queue Component
const ApprovalQueue: React.FC<{ currentUser: User, requests: ApprovalRequest[], onUpdate: () => void }> = ({ currentUser, requests, onUpdate }) => {
  const handleReview = (request: ApprovalRequest, decision: RequestStatus.APPROVED | RequestStatus.DENIED) => {
    request.status = decision;
    request.reviewedBy = currentUser.username;
    request.reviewDate = new Date().toISOString();
    
    if (decision === RequestStatus.APPROVED) {
        const record = db.getRecordById(request.recordId);
        if (record) {
            if (request.requestType === RequestType.FLAG) record.status = RecordStatus.FLAGGED;
            if (request.requestType === RequestType.UNFLAG) record.status = RecordStatus.ACTIVE;
            if (request.requestType === RequestType.PRINT) record.status = RecordStatus.READY_FOR_PRINTING;
            db.saveRecord(record);
        }
    }
    
    db.saveRequest(request);
    db.addAuditLog(currentUser, 'REVIEW_REQUEST', `${decision} ${request.requestType} request for record ${request.recordId}`);
    onUpdate();
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow-md">
      <h2 className="text-2xl font-bold text-brand-dark-blue mb-4">Pending Approvals for {currentUser.station}</h2>
      {requests.length === 0 ? <p>No pending requests.</p> :
        <div className="space-y-4">
          {requests.map(req => (
            <div key={req.id} className="border p-4 rounded-lg flex justify-between items-center">
              <div>
                <p><strong>Record:</strong> {req.recordName} ({req.recordId})</p>
                <p><strong>Request:</strong> {req.requestType} by {req.requestedBy}</p>
                <p><strong>Reason:</strong> {req.reason}</p>
                <p className="text-xs text-gray-500">Requested on: {format(new Date(req.requestDate), 'yyyy-MM-dd HH:mm')}</p>
              </div>
              <div className="flex space-x-2">
                <button onClick={() => handleReview(req, RequestStatus.APPROVED)} className="bg-green-500 text-white px-3 py-1 rounded flex items-center space-x-1"><ApproveIcon/><span>Approve</span></button>
                <button onClick={() => handleReview(req, RequestStatus.DENIED)} className="bg-red-500 text-white px-3 py-1 rounded flex items-center space-x-1"><DenyIcon/><span>Deny</span></button>
              </div>
            </div>
          ))}
        </div>
      }
    </div>
  );
};

// Print Queue Component
const PrintQueue: React.FC<{ records: PersonRecord[], onUpdate: () => void, currentUser: User }> = ({ records, onUpdate, currentUser }) => {
    const [selectedRecord, setSelectedRecord] = useState<PersonRecord | null>(null);
    const idCardRef = useRef<HTMLDivElement>(null);

    const handleExport = async (format: 'pdf' | 'png') => {
        if (!idCardRef.current || !selectedRecord) return;
        const canvas = await html2canvas(idCardRef.current, { scale: 2 });
        if (format === 'png') {
            const image = canvas.toDataURL('image/png');
            const link = document.createElement('a');
            link.href = image;
            link.download = `ID_${selectedRecord.id}.png`;
            link.click();
        } else {
            const imgData = canvas.toDataURL('image/jpeg', 0.9);
            const pdf = new jsPDF({ orientation: 'p', unit: 'px', format: [750, 500] });
            pdf.addImage(imgData, 'JPEG', 20, 20, 700, 440);
            pdf.save(`ID_${selectedRecord.id}.pdf`);
        }
        
        const recordToUpdate = db.getRecordById(selectedRecord.id);
        if (recordToUpdate) {
            recordToUpdate.status = RecordStatus.PRINTED;
            db.saveRecord(recordToUpdate);
            db.addAuditLog(currentUser, 'PRINT_ID', `Printed ID for record ${recordToUpdate.id}`);
            onUpdate();
            setSelectedRecord(null);
        }
    };
    
    if (selectedRecord) {
        return (
            <div className="bg-white p-6 rounded-lg shadow-md">
                <button onClick={() => setSelectedRecord(null)} className="mb-4 text-brand-dark-blue hover:underline">&larr; Back to Queue</button>
                <div className="flex justify-center flex-col items-center">
                    <div ref={idCardRef}><IDCard record={selectedRecord} /></div>
                    <div className="mt-4 flex space-x-2">
                        <button onClick={() => handleExport('pdf')} className="bg-blue-500 text-white px-4 py-2 rounded">Export PDF</button>
                        <button onClick={() => handleExport('png')} className="bg-green-500 text-white px-4 py-2 rounded">Export PNG</button>
                    </div>
                </div>
            </div>
        );
    }

    return (
      <div className="bg-white p-6 rounded-lg shadow-md">
        <h2 className="text-2xl font-bold text-brand-dark-blue mb-4">ID Print Queue</h2>
        {records.length === 0 ? <p>No records ready for printing.</p> :
            <ul className="space-y-2">
                {records.map(r => (
                    <li key={r.id} className="border p-2 rounded-md flex justify-between items-center">
                        <p>{r.firstName} {r.lastName} ({r.id})</p>
                        <button onClick={() => setSelectedRecord(r)} className="bg-brand-dark-blue text-white px-3 py-1 rounded flex items-center space-x-1"><PrintIcon/><span>Print ID</span></button>
                    </li>
                ))}
            </ul>
        }
      </div>
    );
};

export default RecordManager;
