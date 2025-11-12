
import React, { useState, createContext, useContext, useMemo, useEffect } from 'react';
import { HashRouter, Routes, Route, Link, Navigate, useLocation } from 'react-router-dom';
// FIX: Import `RequestStatus` and `RecordStatus` to resolve 'Cannot find name' errors.
import { User, Role, RequestStatus, RecordStatus } from './types';
import * as db from './services/database';
import RecordManager from './components/RecordManager';
import AdminPanel from './components/AdminPanel';
import { 
    LoginIcon, LogoutIcon, UserIcon, LockIcon, DashboardIcon, RegisterIcon, 
    SearchIcon, AdminIcon, PrintIcon, ApproveIcon, QueueIcon, ViewIcon
} from './components/Icons';

// --- Auth Context ---
interface AuthContextType {
  currentUser: User | null;
  login: (username: string, passwordHash: string) => boolean;
  logout: () => void;
}
const AuthContext = createContext<AuthContextType>(null!);
const useAuth = () => useContext(AuthContext);

const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const storedUser = sessionStorage.getItem('currentUser');
    return storedUser ? JSON.parse(storedUser) : null;
  });

  const login = (username: string, passwordHash: string): boolean => {
    const user = db.findUserByUsername(username);
    if (user && user.passwordHash === passwordHash) {
      setCurrentUser(user);
      sessionStorage.setItem('currentUser', JSON.stringify(user));
      db.addAuditLog(user, 'LOGIN_SUCCESS', `User ${username} logged in.`);
      return true;
    }
    const guestUser = {id:'guest', username: 'guest', role: Role.OPERATOR, station:'N/A', passwordHash:''};
    db.addAuditLog(guestUser, 'LOGIN_FAIL', `Failed login attempt for username: ${username}.`);
    return false;
  };

  const logout = () => {
    if(currentUser) {
      db.addAuditLog(currentUser, 'LOGOUT', `User ${currentUser.username} logged out.`);
    }
    setCurrentUser(null);
    sessionStorage.removeItem('currentUser');
  };

  const value = useMemo(() => ({ currentUser, login, logout }), [currentUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// --- App Component ---
const App: React.FC = () => {
  useEffect(() => {
    db.initializeData();
  }, []);

  return (
    <AuthProvider>
      <HashRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/*" element={<ProtectedRoute><MainLayout /></ProtectedRoute>} />
        </Routes>
      </HashRouter>
    </AuthProvider>
  );
};

// --- Protected Route ---
const ProtectedRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { currentUser } = useAuth();
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

// --- Login Page ---
const LoginPage: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const { login } = useAuth();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!login(username, password)) {
      setError('Invalid username or password.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-brand-dark-blue">
      <div className="w-full max-w-md bg-white rounded-lg shadow-xl p-8">
        <h1 className="text-3xl font-bold text-center text-brand-dark-blue mb-2">DocuLink Secure System</h1>
        <p className="text-center text-brand-gray mb-6">Vanderbijlpark Police Portal</p>
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && <p className="bg-red-100 text-red-700 p-3 rounded-md text-center">{error}</p>}
          <div className="relative">
            <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-gray" />
            <input type="text" placeholder="Username" value={username} onChange={e => setUsername(e.target.value)} required className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-light-blue" />
          </div>
          <div className="relative">
            <LockIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-gray" />
            <input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} required className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-light-blue" />
          </div>
          <button type="submit" className="w-full bg-brand-dark-blue hover:bg-brand-mid-blue text-white font-bold py-3 px-4 rounded-md transition duration-300 flex items-center justify-center space-x-2">
            <LoginIcon />
            <span>Secure Login</span>
          </button>
        </form>
      </div>
    </div>
  );
};

// --- Main Layout ---
const MainLayout: React.FC = () => {
  return (
    <div className="flex h-screen bg-brand-light-gray">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header />
        <main className="flex-1 overflow-x-hidden overflow-y-auto">
          <Routes>
            <Route path="/records" element={<RecordManagerWrapper />} />
            <Route path="/admin" element={<AdminPanelWrapper />} />
            <Route path="/*" element={<Dashboard />} />
          </Routes>
        </main>
      </div>
    </div>
  );
};

// Role-based wrappers for components
const RecordManagerWrapper = () => {
  const { currentUser } = useAuth();
  const allowedRoles = [Role.REGISTRAR, Role.POLICE, Role.COMMANDER, Role.VERIFIER, Role.OPERATOR, Role.ID_PRINTER];
  if (!currentUser || !allowedRoles.includes(currentUser.role)) return <Navigate to="/" />;
  return <RecordManager currentUser={currentUser} />;
}

const AdminPanelWrapper = () => {
  const { currentUser } = useAuth();
  if (!currentUser || currentUser.role !== Role.SUPER_ADMIN) return <Navigate to="/" />;
  return <AdminPanel />;
}

// --- Header ---
const Header: React.FC = () => {
  const { currentUser, logout } = useAuth();
  return (
    <header className="bg-white shadow-md p-4 flex justify-between items-center">
      <h1 className="text-xl font-semibold text-brand-dark-blue">Vanderbijlpark Police Portal</h1>
      <div className="flex items-center space-x-4">
        <div>
          <p className="font-semibold">{currentUser?.username}</p>
          <p className="text-sm text-brand-gray">{currentUser?.role}</p>
        </div>
        <button onClick={logout} className="p-2 rounded-full hover:bg-gray-200" title="Logout">
          <LogoutIcon className="text-red-500 w-6 h-6" />
        </button>
      </div>
    </header>
  );
};

// --- Sidebar ---
const Sidebar: React.FC = () => {
    const { currentUser } = useAuth();
    const location = useLocation();

    const navItems = [
        { path: '/', label: 'Dashboard', icon: DashboardIcon, roles: Object.values(Role) },
        { path: '/records', label: 'Record Manager', icon: SearchIcon, roles: [Role.REGISTRAR, Role.POLICE, Role.COMMANDER, Role.VERIFIER, Role.OPERATOR, Role.ID_PRINTER] },
        { path: '/admin', label: 'Admin Panel', icon: AdminIcon, roles: [Role.SUPER_ADMIN] },
    ];

    return (
        <aside className="w-64 bg-brand-dark-blue text-brand-light-gray flex flex-col">
            <div className="p-4 text-center border-b border-brand-mid-blue">
                <h2 className="text-2xl font-bold text-white">DocuLink</h2>
            </div>
            <nav className="flex-1 p-4 space-y-2">
                {navItems.map(item => item.roles.includes(currentUser!.role) && (
                    <Link
                        key={item.path}
                        to={item.path}
                        className={`flex items-center space-x-3 p-3 rounded-md transition-colors ${location.pathname.startsWith(item.path) && item.path !== '/' || location.pathname === '/' && item.path === '/' ? 'bg-brand-light-blue text-white' : 'hover:bg-brand-mid-blue'}`}
                    >
                        <item.icon className="w-5 h-5" />
                        <span>{item.label}</span>
                    </Link>
                ))}
            </nav>
        </aside>
    );
};

// --- Dashboard ---
const Dashboard: React.FC = () => {
  const { currentUser } = useAuth();
  
  const getRoleSpecificInfo = () => {
      if (!currentUser) return null;
      switch (currentUser.role) {
          case Role.COMMANDER:
              const pendingRequests = db.getRequests().filter(r => r.station === currentUser.station && r.status === RequestStatus.PENDING).length;
              return <div className="bg-yellow-100 p-4 rounded-lg"><p>You have {pendingRequests} pending approvals. <Link to="/records" className="font-bold underline">Go to queue.</Link></p></div>;
          case Role.ID_PRINTER:
              const printQueue = db.getRecords().filter(r => r.status === RecordStatus.READY_FOR_PRINTING).length;
              return <div className="bg-blue-100 p-4 rounded-lg"><p>There are {printQueue} IDs in the print queue. <Link to="/records" className="font-bold underline">Go to queue.</Link></p></div>;
          default:
              return <p>Select an option from the sidebar to begin.</p>;
      }
  }

  return (
    <div className="p-6">
      <div className="bg-white p-6 rounded-lg shadow-md">
        <h1 className="text-3xl font-bold text-brand-dark-blue">Welcome, {currentUser?.username}</h1>
        <p className="text-brand-gray mb-4">You are logged in as a {currentUser?.role}.</p>
        <div className="mt-6 text-lg">
            {getRoleSpecificInfo()}
        </div>
      </div>
    </div>
  );
};

export default App;
