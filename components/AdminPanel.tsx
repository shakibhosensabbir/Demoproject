
import React, { useState, useMemo } from 'react';
import { User, AuditLog } from '../types';
import * as db from '../services/database';
import { format } from 'date-fns';

const AdminPanel: React.FC = () => {
  const [view, setView] = useState<'users' | 'audit'>('users');
  const [users] = useState<User[]>(() => db.getUsers());
  const [logs] = useState<AuditLog[]>(() => db.getAuditLogs());
  const [logFilter, setLogFilter] = useState('');

  const filteredLogs = useMemo(() => {
      if (!logFilter) return logs;
      return logs.filter(log => 
          log.username.toLowerCase().includes(logFilter.toLowerCase()) ||
          log.action.toLowerCase().includes(logFilter.toLowerCase()) ||
          log.details.toLowerCase().includes(logFilter.toLowerCase())
      );
  }, [logs, logFilter]);
  
  const exportLogsToCSV = () => {
    const headers = ['Timestamp', 'Username', 'Action', 'Details'];
    const rows = filteredLogs.map(log => [
        `"${format(new Date(log.timestamp), 'yyyy-MM-dd HH:mm:ss')}"`,
        `"${log.username}"`,
        `"${log.action}"`,
        `"${log.details.replace(/"/g, '""')}"`
    ].join(','));
    
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "audit_log.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <div className="p-6">
      <div className="flex items-center space-x-4 mb-6">
        <button onClick={() => setView('users')} className={`px-4 py-2 rounded-md ${view === 'users' ? 'bg-brand-dark-blue text-white' : 'bg-white'}`}>User Management</button>
        <button onClick={() => setView('audit')} className={`px-4 py-2 rounded-md ${view === 'audit' ? 'bg-brand-dark-blue text-white' : 'bg-white'}`}>Audit Log</button>
      </div>

      <div className="bg-white p-6 rounded-lg shadow-md">
        {view === 'users' && (
          <div>
            <h2 className="text-2xl font-bold text-brand-dark-blue mb-4">System Users</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead><tr className="bg-gray-50"><th className="p-2">Username</th><th>Role</th><th>Station</th></tr></thead>
                <tbody>
                  {users.map(user => (
                    <tr key={user.id} className="border-b">
                      <td className="p-2">{user.username}</td>
                      <td>{user.role}</td>
                      <td>{user.station}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {view === 'audit' && (
          <div>
            <div className="flex justify-between items-center mb-4">
                 <h2 className="text-2xl font-bold text-brand-dark-blue">System Audit Log</h2>
                 <button onClick={exportLogsToCSV} className="bg-green-600 text-white px-4 py-2 rounded">Export CSV</button>
            </div>
            <input 
              type="text" 
              placeholder="Filter logs..." 
              value={logFilter} 
              onChange={e => setLogFilter(e.target.value)}
              className="w-full p-2 border rounded mb-4"
            />
             <div className="overflow-x-auto max-h-[60vh] overflow-y-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-gray-100">
                  <tr className="bg-gray-50"><th className="p-2">Timestamp</th><th>User</th><th>Action</th><th>Details</th></tr>
                </thead>
                <tbody>
                  {filteredLogs.map(log => (
                    <tr key={log.id} className="border-b">
                      <td className="p-2 font-mono whitespace-nowrap">{format(new Date(log.timestamp), 'yyyy-MM-dd HH:mm:ss')}</td>
                      <td>{log.username}</td>
                      <td className="font-semibold">{log.action}</td>
                      <td>{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminPanel;
