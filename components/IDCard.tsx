
import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { PersonRecord } from '../types';
import { format } from 'date-fns';

interface IDCardProps {
  record: PersonRecord;
}

const IDCard: React.FC<IDCardProps> = ({ record }) => {
  return (
    <div className="font-sans">
      {/* Front */}
      <div className="w-[350px] h-[220px] bg-white rounded-xl shadow-lg p-4 flex flex-col justify-between border-2 border-brand-mid-blue relative overflow-hidden">
        <div className="absolute -top-10 -left-10 w-28 h-28 bg-brand-light-blue rounded-full opacity-50"></div>
        <div className="absolute -bottom-12 -right-8 w-32 h-32 bg-brand-mid-blue rounded-full opacity-40"></div>
        
        <div className="flex justify-between items-start z-10">
          <div>
            <h1 className="text-sm font-bold text-brand-dark-blue">VANDERBIJLPARK POLICE SERVICE</h1>
            <p className="text-xs text-brand-gray">IDENTIFICATION RECORD</p>
          </div>
          <div className="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center text-brand-dark-blue font-bold text-xs">SAPS</div>
        </div>

        <div className="flex items-end space-x-4 z-10">
          <img src={record.photoBase64} alt="Person" className="w-20 h-24 rounded-md object-cover border-2 border-brand-light-blue" />
          <div className="text-xs">
            <p className="text-brand-gray">ID Number</p>
            <p className="font-mono font-bold text-brand-dark-blue">{record.idNumber}</p>
            <p className="text-brand-gray mt-1">Full Name</p>
            <p className="font-bold text-brand-dark-blue text-sm">{`${record.firstName} ${record.lastName}`}</p>
            <p className="text-brand-gray mt-1">Date of Birth</p>
            <p className="font-mono font-bold text-brand-dark-blue">{format(new Date(record.dateOfBirth), 'yyyy-MM-dd')}</p>
          </div>
        </div>
      </div>

      {/* Back */}
      <div className="w-[350px] h-[220px] bg-white rounded-xl shadow-lg p-4 flex flex-col justify-between mt-4 border-2 border-brand-mid-blue relative">
        <div className="w-full h-8 bg-brand-dark-blue absolute top-0 left-0"></div>
        <div className="w-full h-1 bg-black absolute top-12 left-0"></div>

        <div className="flex justify-between items-center pt-14">
          <div className="text-xs text-brand-dark-blue w-2/3">
            <p><span className="font-bold">Record ID:</span> {record.id}</p>
            <p><span className="font-bold">Issued:</span> {format(new Date(record.registrationDate), 'yyyy-MM-dd')}</p>
            <p><span className="font-bold text-red-600">Expires:</span> <span className="font-mono text-red-600">{format(new Date(record.expirationDate), 'yyyy-MM-dd')}</span></p>
            <p className="mt-2 text-[10px] italic">This card is the property of the South African Police Service. If found, please return to the nearest police station.</p>
          </div>
          <div className="flex flex-col items-center">
             <QRCodeSVG value={record.id} size={80} level="H" />
          </div>
        </div>
        <p className="text-[8px] text-center text-brand-gray font-mono">{record.fingerprintHash.substring(0,48)}...</p>
      </div>
    </div>
  );
};

export default IDCard;