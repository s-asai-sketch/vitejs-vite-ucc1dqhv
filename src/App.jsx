import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Calendar as CalendarIcon,
  Filter,
  FileSpreadsheet,
  Printer,
  X,
  Clock,
  Briefcase,
  MessageSquare,
  Lock,
  Unlock,
  MapPin,
  Settings,
  ShieldAlert,
  Save,
  User,
  LogOut,
  KeyRound,
  FileDown,
  UserCog,
  Flag,
  Target,
  ArrowRight,
  GripVertical,
  UploadCloud,
  FileText,
} from 'lucide-react';

// Firebase Imports
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged,
  signInWithCustomToken,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  onSnapshot,
  updateDoc,
  arrayUnion,
  arrayRemove,
} from 'firebase/firestore';

// ====================================================================================
// 【重要】実運用への展開設定
// 1. Google Firebase (https://console.firebase.google.com/) でプロジェクトを作成してください。
// 2. 作成したプロジェクトの設定から「ウェブアプリ」を追加し、以下の config を取得して書き換えてください。
// ====================================================================================
const YOUR_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBn5-7iEk-MkkVENoH2cjvXR_RKaIk5J-c',
  authDomain: 'shift-board-4bd68.firebaseapp.com',
  projectId: 'shift-board-4bd68',
  storageBucket: 'shift-board-4bd68.firebasestorage.app',
  messagingSenderId: '1019051548193',
  appId: '1:1019051548193:web:e50ae2bf2e4be1d9338d60',
};

// データの保存場所を特定するID（このIDが同じであれば、全員が同じデータを見ることになります）
// 変更する場合は任意の文字列（例: "shift-board-2025"）にしてください。
const APP_ID_KEY = 'production-shift-board-v1';

// --- Firebase Initialization Logic ---
let app, auth, db, appId;

try {
  // まず、このプレビュー環境用の設定があるか確認します
  if (typeof __firebase_config !== 'undefined') {
    const config = JSON.parse(__firebase_config);
    app = initializeApp(config);
    appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
  } else {
    // 実運用環境（ご自身のサーバー等）ではこちらが使われます
    // YOUR_FIREBASE_CONFIG が正しく設定されている必要があります
    if (YOUR_FIREBASE_CONFIG.apiKey === 'YOUR_API_KEY') {
      console.warn(
        'Firebase設定がまだ完了していません。YOUR_FIREBASE_CONFIGを書き換えてください。'
      );
    }
    app = initializeApp(YOUR_FIREBASE_CONFIG);
    appId = APP_ID_KEY;
  }

  auth = getAuth(app);
  db = getFirestore(app);
} catch (error) {
  console.error('Firebase Initialization Error:', error);
}

// --- Constants & Types ---

const DEFAULT_PASSWORD = '777';
const DEFAULT_ADMIN_PASSWORD = 'admin';

// シフト定義
const SHIFT_TYPES = {
  EMPTY: {
    id: 'empty',
    label: '',
    short: '',
    color: 'bg-white text-slate-700',
    isWork: true,
  },
  MORNING: {
    id: 'morning',
    label: '早番',
    short: '早',
    color: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    isWork: true,
  },
  LATE: {
    id: 'late',
    label: '遅番',
    short: '遅',
    color: 'bg-blue-100 text-blue-800 border-blue-200',
    isWork: true,
  },
  TRAINING: {
    id: 'training',
    label: '研修',
    short: '研',
    color: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    isWork: true,
  },
  MEETING: {
    id: 'meeting',
    label: '会議',
    short: '会',
    color: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    isWork: true,
  },
  EARLY: {
    id: 'early',
    label: '早出',
    short: '早出',
    color: 'bg-amber-50 text-amber-700 border-amber-200 text-[10px]',
    isWork: true,
  },
  LATE_START: {
    id: 'late_start',
    label: '遅出',
    short: '遅出',
    color: 'bg-amber-50 text-amber-700 border-amber-200 text-[10px]',
    isWork: true,
  },
  OFF_PUBLIC: {
    id: 'off_public',
    label: '公休',
    short: '●',
    color: 'bg-slate-100 text-slate-900 font-extrabold',
    isWork: false,
  },
  OFF_REQUEST: {
    id: 'off_request',
    label: '希望休',
    short: '●',
    color: 'bg-red-50 text-red-600 font-extrabold',
    isWork: false,
  },
  PAID: {
    id: 'paid',
    label: '有給',
    short: '有',
    color: 'bg-pink-100 text-pink-700 border-pink-200',
    isWork: false,
  },
  SPECIAL_LEAVE: {
    id: 'special_leave',
    label: '特休',
    short: '特',
    color: 'bg-purple-100 text-purple-700 border-purple-200',
    isWork: false,
  },
  LEAVE_ABSENCE: {
    id: 'leave_absence',
    label: '休職',
    short: '休職',
    color: 'bg-slate-900 text-white border-slate-700',
    isWork: false,
  },
  ABSENCE: {
    id: 'absence',
    label: '欠勤',
    short: '欠',
    color: 'bg-gray-700 text-white',
    isWork: false,
  },
  SUPPORT: {
    id: 'support',
    label: '応援',
    short: '援',
    color: 'bg-orange-100 text-orange-800 border-orange-200',
    isWork: true,
  },
  EVENT: {
    id: 'event',
    label: 'イベント',
    short: 'イ',
    color: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    isWork: true,
  },
  LATE_ARRIVAL: {
    id: 'late_arrival',
    label: '遅刻',
    short: '遅刻',
    color: 'bg-gray-100 text-gray-700 border-gray-200 text-[10px]',
    isWork: true,
  },
  EARLY_LEAVE: {
    id: 'early_leave',
    label: '早退',
    short: '早退',
    color: 'bg-gray-100 text-gray-700 border-gray-200 text-[10px]',
    isWork: true,
  },
  OTHER: {
    id: 'other',
    label: 'その他',
    short: '他',
    color: 'bg-teal-50 text-teal-700 border-teal-200 text-[10px]',
    isWork: true,
  },
};

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

// 役職定義
const ROLES = [
  { id: '', label: '一般', color: 'bg-slate-100 text-slate-600', rank: 10 },
  {
    id: 'part_time',
    label: 'AP',
    color: 'bg-slate-50 text-slate-500 border-slate-200',
    rank: 11,
  },
  {
    id: 'manager',
    label: '店長',
    color: 'bg-yellow-100 text-yellow-700 border-yellow-200 font-bold',
    rank: 1,
  },
  {
    id: 'deputy_manager',
    label: '副店長',
    color: 'bg-slate-200 text-slate-700 border-slate-300 font-bold',
    rank: 2,
  },
  {
    id: 'chief',
    label: '主任',
    color: 'bg-blue-100 text-blue-700 border-blue-200 font-bold',
    rank: 3,
  },
  {
    id: 'section_chief',
    label: '係長',
    color: 'bg-green-100 text-green-700 border-green-200 font-bold',
    rank: 4,
  },
];

const HOLIDAYS = {
  '2025-01-01': '元日',
  '2025-01-13': '成人の日',
  '2025-02-11': '建国記念の日',
  '2025-02-23': '天皇誕生日',
  '2025-02-24': '振替休日',
  '2025-03-20': '春分の日',
  '2025-04-29': '昭和の日',
  '2025-05-03': '憲法記念日',
  '2025-05-04': 'みどりの日',
  '2025-05-05': 'こどもの日',
  '2025-05-06': '振替休日',
  '2025-07-21': '海の日',
  '2025-08-11': '山の日',
  '2025-09-15': '敬老の日',
  '2025-09-23': '秋分の日',
  '2025-10-13': 'スポーツの日',
  '2025-11-03': '文化の日',
  '2025-11-23': '勤労感謝の日',
  '2025-11-24': '振替休日',
  '2026-01-01': '元日',
  '2026-01-12': '成人の日',
  '2026-02-11': '建国記念の日',
  '2026-02-23': '天皇誕生日',
  '2026-03-20': '春分の日',
  '2026-04-29': '昭和の日',
  '2026-05-03': '憲法記念日',
  '2026-05-04': 'みどりの日',
  '2026-05-05': 'こどもの日',
  '2026-05-06': '振替休日',
  '2026-07-20': '海の日',
  '2026-08-11': '山の日',
  '2026-09-21': '敬老の日',
  '2026-09-22': '国民の休日',
  '2026-09-23': '秋分の日',
  '2026-10-12': 'スポーツの日',
  '2026-11-03': '文化の日',
  '2026-11-23': '勤労感謝の日',
};

const AREAS = [
  { id: 'west_owari', label: '西尾張', color: 'bg-pink-100 text-pink-700' },
  { id: 'nagoya_east', label: '名古屋東', color: 'bg-blue-100 text-blue-700' },
  { id: 'north_owari', label: '北尾張', color: 'bg-green-100 text-green-700' },
  { id: 'east_owari', label: '東尾張', color: 'bg-purple-100 text-purple-700' },
  { id: 'special', label: '特販', color: 'bg-orange-100 text-orange-700' },
  {
    id: 'manager',
    label: '管理者',
    color: 'bg-indigo-100 text-indigo-700 font-bold border-indigo-300',
  },
  { id: 'all', label: '全体' },
  {
    id: 'event',
    label: 'イベント',
    color: 'bg-emerald-100 text-emerald-700 font-bold border-emerald-300',
  },
];

const STORES = [
  {
    id: 'ushinodori',
    name: '① 牛野通',
    area: 'west_owari',
    keywords: ['牛野', '牛野通', '牛野通り'],
  },
  { id: 'bisai', name: '② 尾西', area: 'west_owari', keywords: ['尾西'] },
  { id: 'inazawa', name: '③ 稲沢', area: 'west_owari', keywords: ['稲沢'] },
  { id: 'togo', name: '④ 東郷', area: 'nagoya_east', keywords: ['東郷'] },
  { id: 'miyoshi', name: '⑤ 三好', area: 'nagoya_east', keywords: ['三好'] },
  { id: 'fuso', name: '⑥ 扶桑', area: 'north_owari', keywords: ['扶桑'] },
  {
    id: 'komakiyama',
    name: '⑦ 小牧山',
    area: 'north_owari',
    keywords: ['小牧', '小牧山'],
  },
  {
    id: 'kasugai',
    name: '⑧ 春日井',
    area: 'north_owari',
    keywords: ['春日井'],
  },
  {
    id: 'owariasahi',
    name: '⑨ 尾張旭',
    area: 'east_owari',
    keywords: ['尾張旭'],
  },
  {
    id: 'nagakute',
    name: '⑩ 長久手',
    area: 'east_owari',
    keywords: ['長久手'],
  },
  { id: 'seto', name: '⑪ 瀬戸', area: 'east_owari', keywords: ['瀬戸'] },
  { id: 'special_sales', name: '特販部', area: 'special', keywords: ['特販'] },
  {
    id: 'management',
    name: '本部・MG',
    area: 'all',
    keywords: [
      '愛知',
      '西尾張',
      '名古屋',
      '北尾張',
      '東尾張',
      '戦略',
      'トレーナー',
    ],
  },
];

const SPECIAL_MANAGERS = [
  '浅井',
  '野村',
  '藤田',
  '杉原',
  '通木',
  '岸田',
  '菱川',
  '岡本',
  '小川',
];

const AREA_SPECIFIC_DISPLAY_RULES = {
  west_owari: ['浅井', '野村真一', '菱川浩二'],
  nagoya_east: ['浅井', '藤田奈央', '菱川浩二'],
  north_owari: ['浅井', '杉原健大', '岡本彩香'],
  east_owari: ['浅井', '通木良輔', '岡本彩香'],
};

const EVENT_TARGET_STORES = [
  'ushinodori',
  'bisai',
  'inazawa',
  'togo',
  'miyoshi',
  'fuso',
  'komakiyama',
  'kasugai',
  'owariasahi',
  'nagakute',
  'seto',
];

// --- Helper Functions ---
const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
const formatDateKey = (year, month, day) =>
  `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(
    2,
    '0'
  )}`;
const isHoliday = (dateStr) => HOLIDAYS.hasOwnProperty(dateStr);

const parseShift = (shiftValue) => {
  if (!shiftValue) return SHIFT_TYPES.EMPTY;
  if (typeof shiftValue === 'object') return SHIFT_TYPES.EMPTY;

  let typeId = shiftValue;
  let extra = '';

  if (shiftValue.includes(':')) {
    const parts = shiftValue.split(':');
    typeId = parts[0];
    extra = parts.slice(1).join(':');
  }

  let type = Object.values(SHIFT_TYPES).find((t) => t.id === typeId);
  if (!type) {
    if (['early', 'late_start', 'support', 'event', 'other'].includes(typeId)) {
      type = Object.values(SHIFT_TYPES).find((t) => t.id === typeId);
    }
  }
  return type ? { ...type, extra } : SHIFT_TYPES.EMPTY;
};

const cleanStaffName = (rawName) => {
  if (!rawName) return '';
  let name = rawName.toString().trim();
  name = name.replace(/　/g, ' ');
  name = name.replace(/店長|副店長|主任|係長|MG|トレーナー|法務課|社員/g, '');
  name = name.replace(/^[*＊]/, '');
  return name.trim();
};

const getTenureStatus = (joinDateStr) => {
  if (!joinDateStr) return null;
  const joinDate = new Date(joinDateStr);
  const now = new Date();
  const diffMonths =
    (now.getFullYear() - joinDate.getFullYear()) * 12 +
    (now.getMonth() - joinDate.getMonth());
  if (diffMonths < 3)
    return { label: '新人', icon: '🔰', color: 'text-green-600' };
  if (diffMonths < 12)
    return { label: '1年目', icon: '🌱', color: 'text-emerald-500' };
  return null;
};

// --- Components ---

// 確認用モーダル
const ConfirmModal = ({
  isOpen,
  onClose,
  onConfirm,
  message,
  isDanger = false,
  confirmText = 'OK',
}) => {
  if (!isOpen) return null;
  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`p-4 border-b ${
            isDanger
              ? 'bg-red-50 border-red-100'
              : 'bg-slate-50 border-slate-100'
          } flex justify-between items-center`}
        >
          <h3
            className={`font-bold flex items-center gap-2 ${
              isDanger ? 'text-red-800' : 'text-slate-800'
            }`}
          >
            {isDanger ? <AlertTriangle size={18} /> : <ShieldAlert size={18} />}{' '}
            確認
          </h3>
          <button onClick={onClose} type="button">
            <X size={20} className="text-slate-400" />
          </button>
        </div>
        <div className="p-6">
          <p className="text-sm text-slate-700 whitespace-pre-wrap mb-6 leading-relaxed">
            {message}
          </p>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              type="button"
              className="flex-1 py-2 border border-slate-300 rounded text-slate-600 hover:bg-slate-50 font-bold"
            >
              キャンセル
            </button>
            <button
              onClick={() => {
                onConfirm();
                onClose();
              }}
              type="button"
              className={`flex-1 py-2 rounded text-white font-bold ${
                isDanger
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-indigo-600 hover:bg-indigo-700'
              }`}
            >
              {confirmText}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const LoginScreen = ({ onLogin, currentTeamPassword }) => {
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (
      password === currentTeamPassword ||
      password === DEFAULT_ADMIN_PASSWORD
    ) {
      onLogin();
    } else {
      setError(true);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-xl shadow-lg w-full max-w-sm">
        <div className="flex justify-center mb-6">
          <div className="bg-indigo-100 p-4 rounded-full">
            <Lock size={32} className="text-indigo-600" />
          </div>
        </div>
        <h2 className="text-xl font-bold text-center text-slate-800 mb-2">
          シフト管理ボード
        </h2>
        <p className="text-sm text-slate-500 text-center mb-6">
          チームパスワードを入力してください
        </p>

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <input
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError(false);
              }}
              className="w-full px-4 py-3 rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all text-center text-lg tracking-widest"
              placeholder="PASS"
              autoFocus
            />
            {error && (
              <p className="text-red-500 text-xs mt-2 text-center font-bold">
                パスワードが間違っています
              </p>
            )}
          </div>
          <button
            type="submit"
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-lg transition-colors flex items-center justify-center gap-2"
          >
            <KeyRound size={18} />
            ログイン
          </button>
        </form>
      </div>
    </div>
  );
};

const AdminAuthModal = ({ isOpen, onClose, onSuccess, adminPassword }) => {
  const [inputPass, setInputPass] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setInputPass('');
      setError('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (inputPass === adminPassword) {
      onSuccess();
      onClose();
    } else {
      setError('パスワードが間違っています');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-red-50 p-4 border-b border-red-100 flex justify-between items-center">
          <h3 className="font-bold text-red-800 flex items-center gap-2">
            <ShieldAlert size={18} /> 管理者認証
          </h3>
          <button onClick={onClose} type="button">
            <X size={20} className="text-slate-400" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6">
          <p className="text-sm text-slate-600 mb-4">
            ロックを解除するには管理者パスワードを入力してください。
          </p>
          <input
            type="password"
            value={inputPass}
            onChange={(e) => {
              setInputPass(e.target.value);
              setError('');
            }}
            className="w-full border border-slate-300 rounded p-2 text-center tracking-widest mb-4"
            placeholder="Admin Password"
            autoFocus
          />
          {error && (
            <p className="text-xs text-red-500 font-bold text-center mb-4">
              {error}
            </p>
          )}
          <button
            type="submit"
            className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-2 rounded transition-colors"
          >
            ロック解除
          </button>
        </form>
      </div>
    </div>
  );
};

const SettingsModal = ({
  isOpen,
  onClose,
  currentTeamPassword,
  currentAdminPassword,
  onSave,
}) => {
  const [activeTab, setActiveTab] = useState('team');
  const [newTeamPassword, setNewTeamPassword] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [inputAdminPass, setInputAdminPass] = useState('');
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setNewTeamPassword('');
      setNewAdminPassword('');
      setInputAdminPass('');
      setAuthError('');
      setActiveTab('team');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSaveTeamPass = () => {
    if (inputAdminPass !== currentAdminPassword) {
      setAuthError('管理者パスワードが違います');
      return;
    }
    if (!newTeamPassword) return;
    onSave('team', newTeamPassword);
    onClose();
  };

  const handleSaveAdminPass = () => {
    if (inputAdminPass !== currentAdminPassword) {
      setAuthError('現在の管理者パスワードが違います');
      return;
    }
    if (!newAdminPassword) return;
    onSave('admin', newAdminPassword);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[150] flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-slate-50 p-4 border-b border-slate-100 flex justify-between items-center">
          <h3 className="font-bold text-slate-800 flex items-center gap-2">
            <Settings size={18} /> 設定・パスワード変更
          </h3>
          <button onClick={onClose} type="button">
            <X size={20} className="text-slate-400" />
          </button>
        </div>

        <div className="flex border-b border-slate-100">
          <button
            type="button"
            className={`flex-1 py-3 text-sm font-bold ${
              activeTab === 'team'
                ? 'text-indigo-600 border-b-2 border-indigo-600'
                : 'text-slate-500'
            }`}
            onClick={() => setActiveTab('team')}
          >
            チームPASS
          </button>
          <button
            type="button"
            className={`flex-1 py-3 text-sm font-bold ${
              activeTab === 'admin'
                ? 'text-red-600 border-b-2 border-red-600'
                : 'text-slate-500'
            }`}
            onClick={() => setActiveTab('admin')}
          >
            管理者PASS
          </button>
        </div>

        <div className="p-6">
          <div className="mb-6">
            <label className="block text-xs font-bold text-slate-500 mb-1">
              新しい{activeTab === 'team' ? 'チーム' : '管理者'}PASS
            </label>
            <input
              type="text"
              value={activeTab === 'team' ? newTeamPassword : newAdminPassword}
              onChange={(e) =>
                activeTab === 'team'
                  ? setNewTeamPassword(e.target.value)
                  : setNewAdminPassword(e.target.value)
              }
              className={`w-full border-2 rounded p-2 text-center text-lg font-bold tracking-widest outline-none ${
                activeTab === 'team'
                  ? 'border-indigo-100 focus:border-indigo-500'
                  : 'border-red-100 focus:border-red-500'
              }`}
              placeholder="NEW PASS"
            />
          </div>

          <div className="border-t border-slate-100 pt-4 mt-2">
            <label className="block text-xs font-bold text-slate-700 mb-2">
              <span className="flex items-center gap-1">
                <ShieldAlert size={12} /> 承認用：管理者パスワード
              </span>
            </label>
            <input
              type="password"
              value={inputAdminPass}
              onChange={(e) => {
                setInputAdminPass(e.target.value);
                setAuthError('');
              }}
              className="w-full border border-slate-300 rounded p-2 text-center tracking-widest mb-2"
              placeholder="Current Admin Pass"
            />
            {authError && (
              <p className="text-xs text-red-500 font-bold text-center mb-2">
                {authError}
              </p>
            )}

            <button
              type="button"
              onClick={
                activeTab === 'team' ? handleSaveTeamPass : handleSaveAdminPass
              }
              disabled={
                activeTab === 'team' ? !newTeamPassword : !newAdminPassword
              }
              className={`w-full text-white font-bold py-2 rounded transition-colors disabled:opacity-50
                ${
                  activeTab === 'team'
                    ? 'bg-indigo-600 hover:bg-indigo-700'
                    : 'bg-red-600 hover:bg-red-700'
                }
              `}
            >
              変更を実行
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const EventEditModal = ({
  isOpen,
  onClose,
  storeName,
  year,
  month,
  day,
  currentData,
  onSave,
}) => {
  const [location, setLocation] = useState('');
  const [goal, setGoal] = useState('');
  const [result, setResult] = useState('');
  const [endDate, setEndDate] = useState('');

  useEffect(() => {
    if (isOpen) {
      setLocation(currentData?.location || '');
      setGoal(currentData?.goal || '');
      setResult(currentData?.result || '');
      const startDateStr = formatDateKey(year, month, day);
      setEndDate(startDateStr);
    }
  }, [isOpen, currentData, year, month, day]);

  if (!isOpen) return null;

  const handleSave = () => {
    onSave({ location, goal, result }, endDate);
    onClose();
  };

  const startDateStr = formatDateKey(year, month, day);

  return (
    <div
      className="fixed inset-0 z-[150] flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-emerald-50 p-4 border-b border-emerald-100 flex justify-between items-center">
          <div>
            <h3 className="font-bold text-emerald-800 text-lg flex items-center gap-1">
              <Flag size={18} /> イベント登録
            </h3>
            <p className="text-xs text-emerald-600 font-bold">{storeName}</p>
          </div>
          <button onClick={onClose} type="button">
            <X size={20} className="text-slate-400" />
          </button>
        </div>
        <div className="p-4 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">
              期間
            </label>
            <div className="flex items-center gap-2">
              <div className="bg-slate-100 px-3 py-2 rounded text-sm font-bold text-slate-700 border border-slate-200">
                {month + 1}/{day}
              </div>
              <ArrowRight size={16} className="text-slate-400" />
              <input
                type="date"
                value={endDate}
                min={startDateStr}
                onChange={(e) => setEndDate(e.target.value)}
                className="border rounded p-2 text-sm font-bold text-slate-700 focus:border-emerald-500 outline-none"
              />
            </div>
            <p className="text-[10px] text-slate-400 mt-1">
              ※終了日を指定すると期間一括登録になります
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">
              場所・イベント名
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full border rounded p-2 text-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
              placeholder="例: イオンモール○○"
              autoFocus
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1 flex items-center gap-1">
                <Target size={12} /> 目標
              </label>
              <input
                type="text"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                className="w-full border rounded p-2 text-sm text-center"
                placeholder="件数/売上"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1 flex items-center gap-1">
                <FileSpreadsheet size={12} /> 結果
              </label>
              <input
                type="text"
                value={result}
                onChange={(e) => setResult(e.target.value)}
                className="w-full border rounded p-2 text-sm text-center"
                placeholder="実績"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              onClick={handleSave}
              type="button"
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-2 rounded font-bold transition-colors"
            >
              保存
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const StaffEditModal = ({
  isOpen,
  onClose,
  staff,
  onSave,
  onDelete,
  year,
  month,
}) => {
  const [name, setName] = useState('');
  const [storeId, setStoreId] = useState('');
  const [role, setRole] = useState('');
  const [joinDate, setJoinDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // 削除モード管理 (logical: 表示終了, physical: 完全削除)
  const [deleteMode, setDeleteMode] = useState(null);

  useEffect(() => {
    if (isOpen && staff) {
      setName(staff.name);
      setStoreId(staff.storeId);
      setRole(staff.role || '');
      setJoinDate(staff.joinDate || '');
      setEndDate(staff.endDate || '');
      setDeleteMode(null); // Reset
    }
  }, [isOpen, staff]);

  if (!isOpen || !staff) return null;

  const handleSave = () => {
    onSave({ ...staff, name, storeId, role, joinDate, endDate });
    onClose();
  };

  const executeLogicalDelete = () => {
    // 論理削除（表示終了日を設定）
    const prevMonthEnd = new Date(year, month, 0);
    const endDateStr = formatDateKey(
      prevMonthEnd.getFullYear(),
      prevMonthEnd.getMonth(),
      prevMonthEnd.getDate()
    );
    onSave({ ...staff, endDate: endDateStr });
    onClose();
  };

  const executePhysicalDelete = () => {
    onDelete(staff.id);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[150] flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-slate-50 p-4 border-b border-slate-100 flex justify-between items-center">
          <h3 className="font-bold text-slate-800">スタッフ情報編集</h3>
          <button onClick={onClose} type="button">
            <X size={20} className="text-slate-400" />
          </button>
        </div>
        <div className="p-4 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">
              名前
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border rounded p-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">
              所属店舗
            </label>
            <select
              value={storeId}
              onChange={(e) => setStoreId(e.target.value)}
              className="w-full border rounded p-2 text-sm"
            >
              {STORES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">
              役職
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full border rounded p-2 text-sm"
            >
              <option value="">(なし)</option>
              {ROLES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">
                入社日 (表示開始)
              </label>
              <input
                type="date"
                value={joinDate}
                onChange={(e) => setJoinDate(e.target.value)}
                className="w-full border rounded p-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">
                退職日 (表示終了)
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full border rounded p-2 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-4">
            <button
              onClick={handleSave}
              type="button"
              className="w-full bg-indigo-600 text-white px-4 py-2 rounded text-sm font-bold flex items-center justify-center gap-2 mb-2"
            >
              <Save size={16} /> 保存
            </button>

            {/* 削除セクション: モード切替UI */}
            {deleteMode === 'logical' ? (
              <div className="bg-red-50 p-2 rounded border border-red-200 animate-in fade-in slide-in-from-top-1">
                <p className="text-xs text-red-600 font-bold mb-2">
                  表示を終了しますか？
                  <br />
                  <span className="font-normal text-[10px]">
                    ※過去のシフト表には名前が残ります。
                  </span>
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={executeLogicalDelete}
                    type="button"
                    className="flex-1 bg-red-600 text-white px-2 py-1 rounded text-xs font-bold hover:bg-red-700"
                  >
                    はい (実行)
                  </button>
                  <button
                    onClick={() => setDeleteMode(null)}
                    type="button"
                    className="flex-1 bg-white border border-slate-300 text-slate-600 px-2 py-1 rounded text-xs font-bold hover:bg-slate-50"
                  >
                    いいえ
                  </button>
                </div>
              </div>
            ) : deleteMode === 'physical' ? (
              <div className="bg-gray-100 p-2 rounded border border-gray-300 animate-in fade-in slide-in-from-top-1">
                <p className="text-xs text-gray-700 font-bold mb-2">
                  ⚠ 完全にデータを消去しますか？
                  <br />
                  <span className="font-normal text-[10px]">
                    ※過去の履歴も含めて全て消えます。
                  </span>
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={executePhysicalDelete}
                    type="button"
                    className="flex-1 bg-gray-700 text-white px-2 py-1 rounded text-xs font-bold hover:bg-gray-800"
                  >
                    消去する
                  </button>
                  <button
                    onClick={() => setDeleteMode(null)}
                    type="button"
                    className="flex-1 bg-white border border-slate-300 text-slate-600 px-2 py-1 rounded text-xs font-bold hover:bg-slate-50"
                  >
                    キャンセル
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2">
                <button
                  onClick={() => setDeleteMode('logical')}
                  type="button"
                  className="flex-1 border border-red-200 bg-red-50 text-red-600 px-3 py-2 rounded text-xs font-bold flex items-center justify-center gap-1 hover:bg-red-100 transition-colors"
                >
                  <LogOut size={14} /> 削除 (表示終了)
                </button>
                <button
                  onClick={() => setDeleteMode('physical')}
                  type="button"
                  className="flex-none text-gray-400 px-3 py-2 rounded text-xs hover:text-red-500 hover:bg-gray-50 transition-colors"
                  title="完全に削除"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const ShiftSelectorModal = ({
  isOpen,
  onClose,
  staffName,
  dateStr,
  year,
  month,
  day,
  currentShift,
  onSelect,
  onRangeSelect,
}) => {
  const [supportLoc, setSupportLoc] = useState('');
  const [eventLoc, setEventLoc] = useState('');
  const [otherText, setOtherText] = useState('');
  const [earlyTime, setEarlyTime] = useState('0.5');
  const [lateTime, setLateTime] = useState('0.5');

  // 期間登録用ステート
  const [rangeEndDate, setRangeEndDate] = useState('');
  const [rangeShiftType, setRangeShiftType] = useState('leave_absence');

  useEffect(() => {
    if (isOpen) {
      setSupportLoc(
        currentShift.id === 'support' ? currentShift.extra || '' : ''
      );
      setEventLoc(currentShift.id === 'event' ? currentShift.extra || '' : '');
      setOtherText(currentShift.id === 'other' ? currentShift.extra || '' : '');
      if (currentShift.id === 'early')
        setEarlyTime(currentShift.extra || '0.5');
      if (currentShift.id === 'late_start')
        setLateTime(currentShift.extra || '0.5');

      const startDateStr = formatDateKey(year, month, day);
      setRangeEndDate(startDateStr);
    }
  }, [isOpen, currentShift, year, month, day]);

  if (!isOpen) return null;

  const startDateStr = formatDateKey(year, month, day);

  const handleRangeSave = () => {
    onRangeSelect(rangeShiftType, rangeEndDate);
  };

  const renderButton = (type) => (
    <button
      key={type.id}
      onClick={() => onSelect(type.id)}
      className={`p-2 rounded border text-sm font-bold hover:brightness-95 transition-all
            ${type.color} 
            ${
              currentShift.id === type.id
                ? 'ring-2 ring-offset-1 ring-slate-400 shadow-md transform scale-105'
                : ''
            }
        `}
    >
      {type.label}
    </button>
  );

  return (
    <div
      className="fixed inset-0 z-[150] flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-slate-50 p-4 border-b border-slate-100 flex justify-between items-center shrink-0">
          <div>
            <h3 className="font-bold text-slate-800 text-lg">{staffName}</h3>
            <p className="text-sm text-slate-500">{dateStr}のシフト登録</p>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-200"
          >
            <X size={20} />
          </button>
        </div>
        <div className="p-4 overflow-y-auto">
          <div className="mb-6">
            <h4 className="text-xs font-bold text-slate-400 mb-2 uppercase tracking-wider">
              勤務・休暇
            </h4>
            <div className="grid grid-cols-4 gap-2">
              <button
                onClick={() => onSelect('empty')}
                className={`p-2 rounded border border-slate-200 text-sm font-bold bg-white text-slate-600 hover:bg-slate-50 ${
                  currentShift.id === 'empty' ? 'ring-2 ring-indigo-500' : ''
                }`}
              >
                出勤
              </button>
              {renderButton(SHIFT_TYPES.MORNING)}
              {renderButton(SHIFT_TYPES.LATE)}
              {renderButton(SHIFT_TYPES.LEAVE_ABSENCE)} {/* 休職ボタンを追加 */}
              {renderButton(SHIFT_TYPES.OFF_PUBLIC)}
              {renderButton(SHIFT_TYPES.OFF_REQUEST)}
              {renderButton(SHIFT_TYPES.PAID)}
              {renderButton(SHIFT_TYPES.SPECIAL_LEAVE)}
              {renderButton(SHIFT_TYPES.ABSENCE)}
            </div>
          </div>

          <div className="mb-6">
            <h4 className="text-xs font-bold text-slate-400 mb-2 uppercase tracking-wider">
              業務・その他
            </h4>
            <div className="grid grid-cols-4 gap-2">
              {renderButton(SHIFT_TYPES.TRAINING)}
              {renderButton(SHIFT_TYPES.MEETING)}
              {renderButton(SHIFT_TYPES.LATE_ARRIVAL)}
              {renderButton(SHIFT_TYPES.EARLY_LEAVE)}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 mb-6">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-amber-50 p-3 rounded-lg border border-amber-100">
                <div className="flex items-center gap-1 mb-2 text-amber-800 font-bold text-sm">
                  <Clock size={14} /> 早出
                </div>
                <div className="flex gap-1">
                  <select
                    value={earlyTime}
                    onChange={(e) => setEarlyTime(e.target.value)}
                    className="w-full text-sm border-amber-200 rounded p-1 bg-white"
                  >
                    {[0.5, 1, 1.5, 2, 2.5, 3].map((t) => (
                      <option key={t} value={t}>
                        {t}h
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => onSelect(`early:${earlyTime}`)}
                    className="bg-amber-500 text-white px-2 rounded text-xs font-bold whitespace-nowrap"
                  >
                    決定
                  </button>
                </div>
              </div>
              <div className="bg-amber-50 p-3 rounded-lg border border-amber-100">
                <div className="flex items-center gap-1 mb-2 text-amber-800 font-bold text-sm">
                  <Clock size={14} /> 遅出
                </div>
                <div className="flex gap-1">
                  <select
                    value={lateTime}
                    onChange={(e) => setLateTime(e.target.value)}
                    className="w-full text-sm border-amber-200 rounded p-1 bg-white"
                  >
                    {[0.5, 1, 1.5, 2, 2.5, 3].map((t) => (
                      <option key={t} value={t}>
                        {t}h
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => onSelect(`late_start:${lateTime}`)}
                    className="bg-amber-500 text-white px-2 rounded text-xs font-bold whitespace-nowrap"
                  >
                    決定
                  </button>
                </div>
              </div>
            </div>
            <div className="bg-orange-50 p-3 rounded-lg border border-orange-100">
              <div className="flex items-center gap-1 mb-2 text-orange-800 font-bold text-sm">
                <Briefcase size={14} /> 他店応援
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={supportLoc}
                  onChange={(e) => setSupportLoc(e.target.value)}
                  placeholder="応援先店舗名"
                  className="flex-1 text-sm border border-orange-200 rounded px-2 py-1 focus:outline-none focus:border-orange-500"
                />
                <button
                  onClick={() => onSelect(`support:${supportLoc || '未定'}`)}
                  className="bg-orange-500 text-white px-3 rounded text-xs font-bold"
                >
                  決定
                </button>
              </div>
            </div>
            {/* ... */}
          </div>

          {/* 期間一括登録セクション */}
          <div className="border-t border-slate-200 pt-4 mt-4">
            <h4 className="text-xs font-bold text-slate-600 mb-2 uppercase tracking-wider flex items-center gap-1">
              <CalendarIcon size={12} /> 期間一括登録 (休職など)
            </h4>
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <select
                    value={rangeShiftType}
                    onChange={(e) => setRangeShiftType(e.target.value)}
                    className="border rounded p-1 text-sm flex-1"
                  >
                    <option value="leave_absence">休職 (黒色)</option>
                    <option value="absence">欠勤</option>
                    <option value="special_leave">特別休暇</option>
                    <option value="paid">有給休暇</option>
                  </select>
                  <span className="text-xs text-slate-400">を</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold bg-white border px-2 py-1 rounded">
                    {month + 1}/{day}
                  </span>
                  <span className="text-slate-400">〜</span>
                  <input
                    type="date"
                    value={rangeEndDate}
                    min={startDateStr}
                    onChange={(e) => setRangeEndDate(e.target.value)}
                    className="border rounded p-1 text-sm flex-1"
                  />
                  <span className="text-xs text-slate-400">まで</span>
                </div>
                <button
                  onClick={handleRangeSave}
                  className="bg-slate-700 text-white py-2 rounded text-sm font-bold hover:bg-slate-800 transition-colors"
                >
                  一括登録
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default function ShiftBoard() {
  const [user, setUser] = useState(null);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [staffList, setStaffList] = useState([]);
  const [shifts, setShifts] = useState({});
  const [loading, setLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [confirmModalState, setConfirmModalState] = useState({
    isOpen: false,
    message: '',
    onConfirm: () => {},
  });

  // ファイルドラッグ状態の管理
  const [isFileDragging, setIsFileDragging] = useState(false);

  const [isAppAuthenticated, setIsAppAuthenticated] = useState(false);
  const [teamPassword, setTeamPassword] = useState(DEFAULT_PASSWORD);
  const [adminPassword, setAdminPassword] = useState(DEFAULT_ADMIN_PASSWORD);

  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffStore, setNewStaffStore] = useState(STORES[0].id);
  const [newStaffRole, setNewStaffRole] = useState('');
  const [newStaffJoinDate, setNewStaffJoinDate] = useState('');
  const [currentArea, setCurrentArea] = useState('west_owari');
  const [currentStoreFilter, setCurrentStoreFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [staffEditOpen, setStaffEditOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [eventModalOpen, setEventModalOpen] = useState(false);

  const [selectedCell, setSelectedCell] = useState(null);
  const [editingStaff, setEditingStaff] = useState(null);
  const [selectedEventCell, setSelectedEventCell] = useState(null);

  // DnD State
  const [draggedStaffId, setDraggedStaffId] = useState(null);

  // SheetJS Load Status
  const [isSheetJSLoaded, setSheetJSLoaded] = useState(false);

  const fileInputRef = useRef(null);
  const scrollContainerRef = useRef(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const daysInMonth = getDaysInMonth(year, month);
  const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;

  // Initialize SheetJS with load check
  useEffect(() => {
    if (window.XLSX) {
      setSheetJSLoaded(true);
      return;
    }
    const script = document.createElement('script');
    script.src =
      'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
    script.async = true;
    script.onload = () => setSheetJSLoaded(true);
    script.onerror = () => console.error('Failed to load SheetJS');
    document.body.appendChild(script);
  }, []);

  useEffect(() => {
    const authStatus = localStorage.getItem('sb_auth');
    if (authStatus === 'true') setIsAppAuthenticated(true);
  }, []);

  useEffect(() => {
    if (!auth) return;
    const initAuth = async () => {
      try {
        if (
          typeof __initial_auth_token !== 'undefined' &&
          __initial_auth_token
        ) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (error) {
        console.error('Auth error:', error);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, setUser);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user || !db) return;
    const staffRef = doc(
      db,
      'artifacts',
      appId,
      'public',
      'data',
      'app_data',
      'staff_list'
    );
    const unsubStaff = onSnapshot(staffRef, (docSnap) => {
      if (docSnap.exists()) setStaffList(docSnap.data().list || []);
      else setDoc(staffRef, { list: [] });
    });

    const shiftsRef = doc(
      db,
      'artifacts',
      appId,
      'public',
      'data',
      'shifts',
      monthKey
    );
    const unsubShifts = onSnapshot(shiftsRef, (docSnap) => {
      if (docSnap.exists()) {
        setShifts(docSnap.data().data || {});
        setIsLocked(!!docSnap.data().isLocked);
      } else {
        setShifts({});
        setIsLocked(false);
      }
      setLoading(false);
    });

    const settingsRef = doc(
      db,
      'artifacts',
      appId,
      'public',
      'data',
      'settings',
      'config'
    );
    const unsubSettings = onSnapshot(settingsRef, (docSnap) => {
      if (docSnap.exists()) {
        setTeamPassword(docSnap.data().password || DEFAULT_PASSWORD);
        setAdminPassword(
          docSnap.data().adminPassword || DEFAULT_ADMIN_PASSWORD
        );
      } else {
        setDoc(
          settingsRef,
          { password: DEFAULT_PASSWORD, adminPassword: DEFAULT_ADMIN_PASSWORD },
          { merge: true }
        );
        setTeamPassword(DEFAULT_PASSWORD);
        setAdminPassword(DEFAULT_ADMIN_PASSWORD);
      }
    });

    return () => {
      unsubStaff();
      unsubShifts();
      unsubSettings();
    };
  }, [user, monthKey]);

  useEffect(() => setCurrentStoreFilter('all'), [currentArea]);

  // Scroll logic
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    let isDown = false;
    let startX;
    let scrollLeft;
    const onMouseDown = (e) => {
      if (
        e.target.closest('button') ||
        e.target.closest('select') ||
        e.target.closest('input')
      )
        return;
      isDown = true;
      el.classList.add('active');
      el.style.cursor = 'grabbing';
      startX = e.pageX - el.offsetLeft;
      scrollLeft = el.scrollLeft;
    };
    const onMouseLeave = () => {
      isDown = false;
      el.classList.remove('active');
      el.style.cursor = 'grab';
    };
    const onMouseUp = () => {
      isDown = false;
      el.classList.remove('active');
      el.style.cursor = 'grab';
    };
    const onMouseMove = (e) => {
      if (!isDown) return;
      e.preventDefault();
      const x = e.pageX - el.offsetLeft;
      const walk = (x - startX) * 2;
      el.scrollLeft = scrollLeft - walk;
    };
    el.addEventListener('mousedown', onMouseDown);
    el.addEventListener('mouseleave', onMouseLeave);
    el.addEventListener('mouseup', onMouseUp);
    el.addEventListener('mousemove', onMouseMove);
    return () => {
      el.removeEventListener('mousedown', onMouseDown);
      el.removeEventListener('mouseleave', onMouseLeave);
      el.removeEventListener('mouseup', onMouseUp);
      el.removeEventListener('mousemove', onMouseMove);
    };
  }, [loading, currentArea, isAppAuthenticated]);

  // File Drag & Drop Logic
  useEffect(() => {
    const handleDragEnter = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.dataTransfer.types.includes('Files')) {
        setIsFileDragging(true);
      }
    };

    const handleDragLeave = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.target.id === 'drag-overlay') {
        setIsFileDragging(false);
      }
    };

    const handleDragOver = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };

    const handleDrop = (e) => {
      e.preventDefault();
      e.stopPropagation();
      setIsFileDragging(false);
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        const file = e.dataTransfer.files[0];
        const eventMock = { target: { files: [file] } };
        handleFileUpload(eventMock);
      }
    };

    window.addEventListener('dragenter', handleDragEnter);
    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('dragleave', handleDragLeave);
    window.addEventListener('drop', handleDrop);

    return () => {
      window.removeEventListener('dragenter', handleDragEnter);
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('dragleave', handleDragLeave);
      window.removeEventListener('drop', handleDrop);
    };
  }, [isSheetJSLoaded]);

  const handleAppLogin = () => {
    setIsAppAuthenticated(true);
    localStorage.setItem('sb_auth', 'true');
  };
  const handleAppLogout = () => {
    setIsAppAuthenticated(false);
    localStorage.removeItem('sb_auth');
  };
  const updatePasswords = async (type, newPass) => {
    if (!user) return;
    try {
      const settingsRef = doc(
        db,
        'artifacts',
        appId,
        'public',
        'data',
        'settings',
        'config'
      );
      const updateData =
        type === 'team' ? { password: newPass } : { adminPassword: newPass };
      await setDoc(settingsRef, updateData, { merge: true });
      alert(
        type === 'team'
          ? 'チームパスワードを変更しました'
          : '管理者パスワードを変更しました'
      );
    } catch (e) {
      console.error('Failed to update password', e);
      alert('パスワードの変更に失敗しました');
    }
  };

  const filteredStores = useMemo(() => {
    if (currentArea === 'all') return STORES;
    if (currentArea === 'manager') return STORES;
    if (currentArea === 'event')
      return STORES.filter((s) => EVENT_TARGET_STORES.includes(s.id));
    return STORES.filter((store) => store.area === currentArea);
  }, [currentArea]);

  const displayedStaff = useMemo(() => {
    if (currentArea === 'event') return [];

    const specificBottomNames = AREA_SPECIFIC_DISPLAY_RULES[currentArea] || [];
    let regularStaff = [];
    let bottomPinnedStaff = [];

    const targetMonthStart = new Date(year, month, 1);
    const targetMonthEnd = new Date(year, month + 1, 0);

    staffList.forEach((s) => {
      if (s.joinDate) {
        const joinD = new Date(s.joinDate);
        if (joinD > targetMonthEnd) return;
      }
      if (s.endDate) {
        const endD = new Date(s.endDate);
        if (endD < targetMonthStart) return;
      }

      const normalizedName = s.name.replace(/\s/g, '');
      const pinnedIndex = specificBottomNames.findIndex((name) =>
        normalizedName.includes(name.replace('MG', '').replace(/\s/g, ''))
      );

      if (currentArea === 'manager') {
        const isRanked = ['manager', 'deputy_manager', 'chief'].includes(
          s.role
        );
        const isSpecialMember = SPECIAL_MANAGERS.some((name) =>
          s.name.includes(name)
        );
        if (isRanked || isSpecialMember) regularStaff.push(s);
        return;
      }

      if (pinnedIndex !== -1 && s.storeId === 'management') {
        bottomPinnedStaff.push({ ...s, sortIndex: pinnedIndex });
        return;
      }

      if (currentArea === 'all') {
        regularStaff.push(s);
        return;
      }
      if (currentArea === 'special' && s.storeId === 'special_sales') {
        regularStaff.push(s);
        return;
      }

      const areaStoreIds = STORES.filter((st) => st.area === currentArea).map(
        (st) => st.id
      );
      if (areaStoreIds.includes(s.storeId)) regularStaff.push(s);
    });

    if (currentStoreFilter !== 'all') {
      regularStaff = regularStaff.filter(
        (s) => s.storeId === currentStoreFilter
      );
      bottomPinnedStaff = [];
    }

    regularStaff.sort((a, b) => {
      if (a.order !== undefined && b.order !== undefined)
        return a.order - b.order;
      const storeAIndex = STORES.findIndex((s) => s.id === a.storeId);
      const storeBIndex = STORES.findIndex((s) => s.id === b.storeId);
      if (storeAIndex !== storeBIndex) return storeAIndex - storeBIndex;
      const roleA = ROLES.find((r) => r.id === a.role) || { rank: 99 };
      const roleB = ROLES.find((r) => r.id === b.role) || { rank: 99 };
      if (roleA.rank !== roleB.rank) return roleA.rank - roleB.rank;
      return a.name.localeCompare(b.name, 'ja');
    });

    bottomPinnedStaff.sort((a, b) => a.sortIndex - b.sortIndex);

    return [...regularStaff, ...bottomPinnedStaff];
  }, [staffList, currentArea, currentStoreFilter, year, month]);

  const handleDragStart = (e, staffId) => {
    if (isLocked) {
      e.preventDefault();
      return;
    }
    setDraggedStaffId(staffId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e) => {
    if (isLocked) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = async (e, targetStaffId) => {
    if (isLocked || !draggedStaffId || draggedStaffId === targetStaffId) return;
    e.preventDefault();

    const fromIndex = displayedStaff.findIndex((s) => s.id === draggedStaffId);
    const toIndex = displayedStaff.findIndex((s) => s.id === targetStaffId);

    if (fromIndex === -1 || toIndex === -1) return;

    const newOrderedStaff = [...displayedStaff];
    const [movedItem] = newOrderedStaff.splice(fromIndex, 1);
    newOrderedStaff.splice(toIndex, 0, movedItem);

    const updatedStaffList = [...staffList];

    newOrderedStaff.forEach((staff, index) => {
      const newOrder = (index + 1) * 100;
      const listIndex = updatedStaffList.findIndex((s) => s.id === staff.id);
      if (listIndex !== -1) {
        updatedStaffList[listIndex] = {
          ...updatedStaffList[listIndex],
          order: newOrder,
        };
      }
    });

    setStaffList(updatedStaffList);
    setDraggedStaffId(null);

    try {
      const staffRef = doc(
        db,
        'artifacts',
        appId,
        'public',
        'data',
        'app_data',
        'staff_list'
      );
      await setDoc(staffRef, { list: updatedStaffList });
    } catch (err) {
      console.error('Failed to update order', err);
    }
  };

  const handlePrevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const handleNextMonth = () => setCurrentDate(new Date(year, month + 1, 1));
  const handlePrint = () => window.print();

  const handleExportCSV = () => {
    const header = ['名前', '役職', '店舗', '入社状況'];
    for (let i = 1; i <= daysInMonth; i++) header.push(`${i}日`);
    header.push('公休数', '土日祝休', '長期休暇');
    const rows = [header.join(',')];
    displayedStaff.forEach((staff) => {
      const row = [];
      const roleObj = ROLES.find((r) => r.id === staff.role);
      const store = STORES.find((s) => s.id === staff.storeId);
      const tenure = getTenureStatus(staff.joinDate);
      row.push(`"${staff.name}"`);
      row.push(`"${roleObj ? roleObj.label : ''}"`);
      row.push(`"${store ? store.name : ''}"`);
      row.push(`"${tenure ? tenure.label : ''}"`);
      const stats = calculateStaffStats(staff);
      for (let day = 1; day <= daysInMonth; day++) {
        const dateKey = formatDateKey(year, month, day);
        const shiftValue = shifts[`${staff.id}_${dateKey}`];
        const shiftObj = parseShift(shiftValue);
        let label = shiftObj.short || shiftObj.label || '';
        if (shiftObj.extra) label += `(${shiftObj.extra})`;
        if (staff.joinDate) {
          const d = new Date(year, month, day);
          if (d < new Date(staff.joinDate)) label = '-';
        }
        row.push(`"${label}"`);
      }
      row.push(stats.publicHolidayCount);
      row.push(stats.weekendHolidayCount);
      row.push(stats.hasLongVacation ? '有' : '');
      rows.push(row.join(','));
    });
    const csvContent = '\uFEFF' + rows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `shift_export_${year}_${month + 1}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportExcel = () => {
    if (!window.XLSX) {
      alert('Excel機能の準備中です...少々お待ちください');
      return;
    }
    const header = ['名前', '役職', '店舗', '入社状況'];
    for (let i = 1; i <= daysInMonth; i++) header.push(`${i}日`);
    header.push('公休数', '土日祝休', '長期休暇');
    const data = [header];
    displayedStaff.forEach((staff) => {
      const row = [];
      const roleObj = ROLES.find((r) => r.id === staff.role);
      const store = STORES.find((s) => s.id === staff.storeId);
      const tenure = getTenureStatus(staff.joinDate);
      row.push(staff.name);
      row.push(roleObj ? roleObj.label : '');
      row.push(store ? store.name : '');
      row.push(tenure ? tenure.label : '');
      const stats = calculateStaffStats(staff);
      for (let day = 1; day <= daysInMonth; day++) {
        const dateKey = formatDateKey(year, month, day);
        const shiftValue = shifts[`${staff.id}_${dateKey}`];
        const shiftObj = parseShift(shiftValue);
        let label = shiftObj.short || shiftObj.label || '';
        if (shiftObj.extra) label += `(${shiftObj.extra})`;
        if (staff.joinDate) {
          const d = new Date(year, month, day);
          if (d < new Date(staff.joinDate)) label = '-';
        }
        row.push(label);
      }
      row.push(stats.publicHolidayCount);
      row.push(stats.weekendHolidayCount);
      row.push(stats.hasLongVacation ? '有' : '');
      data.push(row);
    });
    const wb = window.XLSX.utils.book_new();
    const ws = window.XLSX.utils.aoa_to_sheet(data);
    window.XLSX.utils.book_append_sheet(wb, ws, 'ShiftData');
    window.XLSX.writeFile(wb, `shift_data_${year}_${month + 1}.xlsx`);
  };

  const updateLockState = async (newState) => {
    try {
      const shiftsRef = doc(
        db,
        'artifacts',
        appId,
        'public',
        'data',
        'shifts',
        monthKey
      );
      await setDoc(shiftsRef, { isLocked: newState }, { merge: true });
      setIsLocked(newState);
      // alert(newState ? "ロックしました。" : "ロックを解除しました。");
    } catch (e) {
      console.error('Error toggling lock:', e);
      alert('ロック状態の変更に失敗しました。');
    }
  };

  const toggleLock = async () => {
    if (!user) return;

    if (isLocked) {
      setAuthModalOpen(true);
      return;
    }

    setConfirmModalState({
      isOpen: true,
      message:
        '編集をロックしますか？\n解除には管理者パスワードが必要になります。',
      onConfirm: () => updateLockState(true),
    });
  };

  const openShiftMenu = (staff, day) => {
    if (isLocked) {
      alert(
        '現在、シフト表はロックされており編集できません。\n管理者に問い合わせてください。'
      );
      return;
    }
    if (staff.joinDate) {
      const targetDate = new Date(year, month, day);
      const joinDate = new Date(staff.joinDate);
      if (targetDate < joinDate) return;
    }
    setSelectedCell({
      staffId: staff.id,
      day,
      staffName: staff.name,
      dateStr: `${month + 1}月${day}日`,
    });
    setModalOpen(true);
  };

  const openEventMenu = (store, day) => {
    if (isLocked) {
      alert('ロック中は編集できません。');
      return;
    }
    setSelectedEventCell({
      storeId: store.id,
      day,
      storeName: store.name,
      dateStr: `${month + 1}月${day}日`,
      year: year,
      month: month,
    });
    setEventModalOpen(true);
  };

  const handleShiftSelect = async (shiftValue) => {
    if (!user || !selectedCell || isLocked) return;
    const { staffId, day } = selectedCell;
    const dateKey = formatDateKey(year, month, day);
    const key = `${staffId}_${dateKey}`;
    setShifts((prev) => ({ ...prev, [key]: shiftValue }));
    setModalOpen(false);
    try {
      const shiftsRef = doc(
        db,
        'artifacts',
        appId,
        'public',
        'data',
        'shifts',
        monthKey
      );
      await setDoc(shiftsRef, { data: { [key]: shiftValue } }, { merge: true });
    } catch (e) {
      console.error('Error', e);
    }
  };

  const handleRangeShiftSave = async (shiftType, endDate) => {
    if (!user || !selectedCell || isLocked) return;
    const { staffId, day } = selectedCell;
    const currentMonth = month;
    const currentYear = year;

    const startDate = new Date(currentYear, currentMonth, day);
    const end = endDate ? new Date(endDate) : startDate;

    const updates = {};
    for (let d = new Date(startDate); d <= end; d.setDate(d.getDate() + 1)) {
      if (d.getMonth() !== currentMonth) continue;
      const dateKey = formatDateKey(d.getFullYear(), d.getMonth(), d.getDate());
      const key = `${staffId}_${dateKey}`;
      updates[key] = shiftType;
    }

    setShifts((prev) => ({ ...prev, ...updates }));
    setModalOpen(false);

    try {
      const shiftsRef = doc(
        db,
        'artifacts',
        appId,
        'public',
        'data',
        'shifts',
        monthKey
      );
      await setDoc(shiftsRef, { data: updates }, { merge: true });
    } catch (e) {
      console.error('Error', e);
    }
  };

  const handleEventSave = async (eventData, endDate) => {
    if (!user || !selectedEventCell || isLocked) return;
    const { storeId, day, year: evtYear, month: evtMonth } = selectedEventCell;

    const updates = {};
    const startDate = new Date(evtYear, evtMonth, day);
    const end = endDate ? new Date(endDate) : startDate;

    for (let d = new Date(startDate); d <= end; d.setDate(d.getDate() + 1)) {
      if (d.getMonth() !== evtMonth) continue;
      const dateKey = formatDateKey(d.getFullYear(), d.getMonth(), d.getDate());
      const key = `event_${storeId}_${dateKey}`;
      updates[key] = eventData;
    }

    setShifts((prev) => ({ ...prev, ...updates }));
    setEventModalOpen(false);

    try {
      const shiftsRef = doc(
        db,
        'artifacts',
        appId,
        'public',
        'data',
        'shifts',
        monthKey
      );
      await setDoc(shiftsRef, { data: updates }, { merge: true });
    } catch (e) {
      console.error('Error', e);
    }
  };

  const addStaff = async () => {
    if (isLocked) {
      alert('ロック中はスタッフを追加できません。');
      return;
    }
    if (!newStaffName.trim() || !user) return;

    const defaultJoinDate = newStaffJoinDate
      ? newStaffJoinDate
      : formatDateKey(year, month, 1);

    const newStaff = {
      id: crypto.randomUUID(),
      name: newStaffName.trim(),
      storeId: newStaffStore,
      role: newStaffRole,
      joinDate: defaultJoinDate,
      createdAt: new Date().toISOString(),
      order: 99999,
    };

    try {
      const staffRef = doc(
        db,
        'artifacts',
        appId,
        'public',
        'data',
        'app_data',
        'staff_list'
      );
      await updateDoc(staffRef, { list: arrayUnion(newStaff) });
      setNewStaffName('');
      setNewStaffRole('');
      setNewStaffJoinDate('');
      // alert(`${newStaff.name}さんを追加しました。`);
    } catch (e) {
      const staffRef = doc(
        db,
        'artifacts',
        appId,
        'public',
        'data',
        'app_data',
        'staff_list'
      );
      await setDoc(staffRef, { list: [newStaff] }, { merge: true });
      setNewStaffName('');
      setNewStaffRole('');
      setNewStaffJoinDate('');
      // alert(`${newStaff.name}さんを追加しました。`);
    }
  };

  const updateStaff = async (updatedStaff) => {
    if (isLocked) {
      alert('ロック中は編集できません。');
      return;
    }
    if (!user) return;
    try {
      const newList = staffList.map((s) =>
        s.id === updatedStaff.id ? updatedStaff : s
      );
      const staffRef = doc(
        db,
        'artifacts',
        appId,
        'public',
        'data',
        'app_data',
        'staff_list'
      );
      await setDoc(staffRef, { list: newList });
      setStaffEditOpen(false);
      // alert("スタッフ情報を更新しました。");
    } catch (e) {
      console.error('Error updating staff:', e);
      alert('更新に失敗しました。');
    }
  };

  const removeStaff = async (staffId) => {
    if (isLocked) {
      alert('ロック中は削除できません。');
      return;
    }
    if (!user) return;

    const staffToRemove = staffList.find((s) => s.id === staffId);
    if (!staffToRemove) return;

    try {
      const newList = staffList.filter((s) => s.id !== staffId);
      const staffRef = doc(
        db,
        'artifacts',
        appId,
        'public',
        'data',
        'app_data',
        'staff_list'
      );
      await setDoc(staffRef, { list: newList });
      setStaffEditOpen(false);
      // alert(`${staffToRemove.name}さんを削除しました。`);
    } catch (e) {
      console.error('Error removing staff:', e);
      alert('削除に失敗しました。');
    }
  };

  const processImportData = async (rows) => {
    if (isLocked) {
      alert('ロック中はインポートできません。');
      return;
    }
    let currentStoreId = null;
    const newStaffList = [];
    const existingStaffMap = new Map(staffList.map((s) => [s.name, s]));
    let orderCounter = 0;

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (!row || row.length === 0) continue;
      const colA = row[0] ? String(row[0]).trim() : '';
      const colC = row[2] ? String(row[2]).trim() : '';
      const colD = row[3] ? String(row[3]).trim() : '';

      const normalizedColA = colA.replace(/[\s　]+/g, '');

      const foundStore = STORES.find(
        (s) =>
          s.keywords.some((k) => normalizedColA.includes(k)) &&
          s.id !== 'special_sales' &&
          s.id !== 'management'
      );
      if (foundStore) currentStoreId = foundStore.id;

      let staffData = null;

      if (currentStoreId && colA && !foundStore) {
        if (colA.includes('店長') && colA.length < 5 && !colA.includes(' ')) {
        } else if (colA !== '名前' && colA !== '氏名') {
          const name = cleanStaffName(colA);
          if (name) {
            staffData = {
              id: crypto.randomUUID(),
              name,
              storeId: currentStoreId,
              updatedAt: new Date().toISOString(),
              order: orderCounter++,
            };
          }
        }
      }

      if (colC) {
        let targetStoreId = null;
        if (colC.includes('特販')) targetStoreId = 'special_sales';
        else if (
          [
            '愛知',
            '西尾張',
            '名古屋',
            '北尾張',
            '東尾張',
            '戦略',
            'トレーナー',
          ].some((k) => colC.includes(k))
        )
          targetStoreId = 'management';
        if (targetStoreId && colD) {
          const name = cleanStaffName(colD);
          if (name) {
            if (!staffData || staffData.name !== name) {
              staffData = {
                id: crypto.randomUUID(),
                name,
                storeId: targetStoreId,
                updatedAt: new Date().toISOString(),
                order: orderCounter++,
              };
            }
          }
        }
      }

      if (staffData) {
        if (existingStaffMap.has(staffData.name)) {
          const existing = existingStaffMap.get(staffData.name);
          staffData = { ...existing, ...staffData, id: existing.id };
        }
        if (!newStaffList.find((s) => s.name === staffData.name)) {
          newStaffList.push(staffData);
        }
      }
    }

    if (newStaffList.length > 0) {
      try {
        const staffRef = doc(
          db,
          'artifacts',
          appId,
          'public',
          'data',
          'app_data',
          'staff_list'
        );
        await setDoc(staffRef, { list: newStaffList });
        alert(
          `${newStaffList.length}名のスタッフ情報を読み込みました。\n名簿の順序で表示されます。`
        );
      } catch (error) {
        console.error(error);
        alert('更新に失敗しました。');
      }
    } else
      alert(
        '有効なデータが見つかりませんでした。\nExcelのフォーマットを確認してください。\n(A列に店舗名や氏名が含まれている必要があります)'
      );
    setIsUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    // Excelライブラリのロードチェック
    const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');
    if (isExcel && !window.XLSX) {
      alert(
        'Excel読み込み機能の準備がまだ完了していません。\n数秒待ってから再度お試しください。'
      );
      return;
    }

    setIsUploading(true);
    const reader = new FileReader();

    if (isExcel) {
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target.result);
          if (!window.XLSX) throw new Error('XLSX library not loaded');
          const workbook = window.XLSX.read(data, { type: 'array' });
          const json = window.XLSX.utils.sheet_to_json(
            workbook.Sheets[workbook.SheetNames[0]],
            { header: 1 }
          );
          processImportData(json);
        } catch (err) {
          console.error(err);
          alert(
            'ファイルの読み込みに失敗しました。\n正しいExcelファイルか確認してください。'
          );
          setIsUploading(false);
        }
      };
      reader.readAsArrayBuffer(file);
    } else {
      reader.onload = (e) =>
        processImportData(
          e.target.result.split(/\r\n|\n/).map((line) => line.split(','))
        );
      reader.readAsText(file);
    }
  };

  const dailyCoverage = useMemo(() => {
    const counts = Array(daysInMonth)
      .fill(0)
      .map(() => ({ morning: 0, day: 0, late: 0, night: 0, total: 0 }));
    displayedStaff.forEach((staff) => {
      for (let day = 1; day <= daysInMonth; day++) {
        const dateKey = formatDateKey(year, month, day);
        const shiftObj = parseShift(shifts[`${staff.id}_${dateKey}`]);
        let isJoined = true;
        if (staff.joinDate) {
          const d = new Date(year, month, day);
          if (d < new Date(staff.joinDate)) isJoined = false;
        }
        if (isJoined && shiftObj.isWork) {
          counts[day - 1].total++;
          if (shiftObj.id === 'morning') counts[day - 1].morning++;
          if (shiftObj.id === 'late') counts[day - 1].late++;
        }
      }
    });
    return counts;
  }, [shifts, displayedStaff, daysInMonth, year, month]);

  const renderStoreEventRow = () => {
    if (currentStoreFilter === 'all') return null;

    const targetStore = STORES.find((s) => s.id === currentStoreFilter);
    if (!targetStore) return null;

    return (
      <tr className="bg-emerald-50/50 border-b-2 border-emerald-100">
        <td className="p-2 sticky left-0 z-30 bg-emerald-50/90 border-r border-emerald-200 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] print:border print:bg-white">
          <div className="flex items-center gap-2 text-emerald-800 font-bold text-xs pl-2">
            <Flag size={14} />
            <span>{targetStore.name} イベント</span>
          </div>
        </td>
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const day = i + 1;
          const dateKey = formatDateKey(year, month, day);
          const eventKey = `event_${targetStore.id}_${dateKey}`;
          const eventData = shifts[eventKey];

          return (
            <td
              key={day}
              className="border-l border-b border-emerald-100 p-1 text-xs align-top bg-emerald-50/30 print:border"
            >
              {eventData?.location && (
                <div className="bg-emerald-100 text-emerald-800 rounded p-1 text-[8px] leading-tight mb-1 shadow-sm">
                  <div className="font-bold truncate">
                    {String(eventData.location)}
                  </div>
                  {eventData.goal && <div>G:{String(eventData.goal)}</div>}
                  {eventData.result && <div>R:{String(eventData.result)}</div>}
                </div>
              )}
            </td>
          );
        })}
        <td
          colSpan={3}
          className="bg-emerald-50/30 border-l border-emerald-100"
        ></td>
      </tr>
    );
  };

  if (!user && !isAppAuthenticated)
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50 text-gray-500">
        Connecting...
      </div>
    );
  if (!isAppAuthenticated)
    return (
      <LoginScreen
        onLogin={handleAppLogin}
        currentTeamPassword={teamPassword}
      />
    );

  return (
    <div
      className={`min-h-screen flex flex-col font-sans text-slate-800 print:bg-white ${
        isLocked ? 'bg-slate-100' : 'bg-slate-50'
      }`}
    >
      {/* File Drop Overlay */}
      {isFileDragging && (
        <div
          id="drag-overlay"
          className="fixed inset-0 z-[200] bg-indigo-500/90 flex flex-col items-center justify-center text-white backdrop-blur-sm transition-opacity"
        >
          <UploadCloud size={80} className="mb-4 animate-bounce" />
          <h2 className="text-3xl font-bold mb-2">
            ファイルをドロップして読み込み
          </h2>
          <p className="text-indigo-100">
            ExcelまたはCSVファイルをここにドロップしてください
          </p>
        </div>
      )}

      {/* Header */}
      <header className="bg-white border-b border-slate-200 shadow-sm sticky top-0 z-[100] print:hidden">
        {isLocked && (
          <div className="bg-red-500 text-white text-xs font-bold text-center py-1 flex items-center justify-center gap-1">
            <Lock size={12} /> <span>現在、編集はロックされています</span>
          </div>
        )}
        <div className="max-w-full mx-auto px-4 py-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-2">
              <div
                className={`p-2 rounded-lg transition-colors ${
                  isLocked ? 'bg-slate-500' : 'bg-indigo-600'
                }`}
              >
                <CalendarIcon className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-800 tracking-tight leading-none">
                  チームシフトボード
                </h1>
                <p className="text-xs text-slate-400 mt-1">
                  全12拠点 統合管理システム
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="hidden md:flex gap-2">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  accept=".csv, .xlsx, .xls"
                  className="hidden"
                />
                <button
                  onClick={() => setSettingsModalOpen(true)}
                  className="p-2 text-slate-400 hover:text-slate-600 rounded-md hover:bg-slate-100 transition-colors"
                  title="設定"
                >
                  <Settings size={18} />
                </button>
                <button
                  onClick={toggleLock}
                  className={`flex items-center gap-2 px-3 py-2 rounded-md text-xs font-bold border ${
                    isLocked
                      ? 'bg-red-50 text-red-600 border-red-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  {isLocked ? <Lock size={16} /> : <Unlock size={16} />}
                  {isLocked ? 'ロック中' : '編集可'}
                </button>

                {/* Excel保存ボタン */}
                <button
                  onClick={handleExportExcel}
                  className="flex items-center gap-2 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-700 rounded-md text-xs font-bold shadow-sm transition-all"
                >
                  <FileText size={16} />
                  Excel保存
                </button>

                {/* CSV出力ボタン (既存) */}
                <button
                  onClick={handleExportCSV}
                  className="flex items-center gap-2 px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-md text-xs font-bold"
                >
                  <FileDown size={16} /> CSV出力
                </button>

                {/* Excel読み込みボタン */}
                <button
                  onClick={() => {
                    if (!isSheetJSLoaded) {
                      alert('Excel機能の準備中です...少々お待ちください');
                      return;
                    }
                    fileInputRef.current.click();
                  }}
                  disabled={isUploading || isLocked}
                  className={`flex items-center gap-2 px-3 py-2 border rounded-md text-xs font-bold ${
                    isLocked
                      ? 'bg-slate-50 text-slate-300 border-slate-100 cursor-not-allowed'
                      : 'bg-green-50 hover:bg-green-100 text-green-700 border-green-200'
                  }`}
                >
                  {isUploading ? (
                    <span className="animate-spin">⌛</span>
                  ) : (
                    <FileSpreadsheet size={16} />
                  )}
                  Excel読込
                </button>

                <button
                  onClick={handleAppLogout}
                  className="flex items-center gap-2 px-3 py-2 bg-slate-50 hover:bg-slate-100 text-slate-500 rounded-md text-xs font-bold border border-transparent hover:border-slate-200"
                >
                  <LogOut size={16} /> ログアウト
                </button>
              </div>
              <div className="flex items-center gap-4 bg-slate-100 p-1 rounded-lg">
                <button
                  onClick={handlePrevMonth}
                  className="p-2 hover:bg-white rounded-md text-slate-600"
                >
                  <ChevronLeft size={20} />
                </button>
                <span className="text-lg font-bold w-32 text-center tabular-nums">
                  {year}年 {month + 1}月
                </span>
                <button
                  onClick={handleNextMonth}
                  className="p-2 hover:bg-white rounded-md text-slate-600"
                >
                  <ChevronRight size={20} />
                </button>
              </div>
            </div>
          </div>

          {/* Mobile Actions */}
          <div className="md:hidden flex flex-wrap gap-2 mb-2">
            <button
              onClick={toggleLock}
              className={`flex-1 flex items-center justify-center p-2 rounded-md text-xs font-bold ${
                isLocked
                  ? 'bg-red-100 text-red-600'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {isLocked ? 'ロック中' : '編集可'}
            </button>
            <button
              onClick={() => setSettingsModalOpen(true)}
              className="p-2 bg-slate-100 text-slate-600 rounded-md"
            >
              <Settings size={16} />
            </button>
            <button
              onClick={handlePrint}
              className="p-2 bg-slate-100 text-slate-600 rounded-md"
            >
              <Printer size={16} />
            </button>
            {/* モバイル用Excel読み込みボタン追加 */}
            <button
              onClick={() => fileInputRef.current.click()}
              disabled={isUploading || isLocked}
              className="p-2 bg-green-50 text-green-600 rounded-md"
            >
              <FileSpreadsheet size={16} />
            </button>
          </div>

          <div className="flex overflow-x-auto pb-1 gap-1 no-scrollbar items-end">
            {AREAS.map((area) => (
              <button
                key={area.id}
                onClick={() => setCurrentArea(area.id)}
                className={`px-4 py-2 rounded-t-lg text-sm font-bold whitespace-nowrap border-b-2 transition-colors ${
                  currentArea === area.id
                    ? `bg-white text-indigo-600 border-indigo-600`
                    : 'bg-slate-50 text-slate-500 border-transparent hover:bg-slate-100'
                } ${area.id === 'manager' ? 'text-indigo-700' : ''} ${
                  area.id === 'event' ? 'text-emerald-700' : ''
                }`}
              >
                {area.id === 'manager' && (
                  <UserCog size={14} className="inline mr-1 -mt-0.5" />
                )}
                {area.id === 'event' && (
                  <Flag size={14} className="inline mr-1 -mt-0.5" />
                )}
                {area.label}
              </button>
            ))}
          </div>
          <div className="py-2 bg-white border-t border-slate-100 flex flex-wrap items-center gap-3">
            {currentArea !== 'event' && (
              <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 rounded-md text-sm border border-slate-200">
                <Filter size={14} className="text-slate-500" />
                <select
                  value={currentStoreFilter}
                  onChange={(e) => setCurrentStoreFilter(e.target.value)}
                  className="bg-transparent border-none focus:ring-0 text-slate-700 font-medium cursor-pointer outline-none min-w-[120px]"
                >
                  <option value="all">
                    {currentArea === 'all'
                      ? '全店舗を表示'
                      : currentArea === 'manager'
                      ? '全店舗を表示'
                      : `${
                          AREAS.find((a) => a.id === currentArea)?.label
                        } - 全店`}
                  </option>
                  {filteredStores.map((store) => (
                    <option key={store.id} value={store.id}>
                      {store.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="text-xs text-slate-400 ml-auto font-mono">
              Staff: {displayedStaff.length}
            </div>
          </div>
        </div>
      </header>
      <div className="hidden print:block p-4 text-center">
        <h1 className="text-xl font-bold">
          {year}年 {month + 1}月 シフト表
        </h1>
        <p className="text-sm text-slate-500">
          エリア: {AREAS.find((a) => a.id === currentArea)?.label}{' '}
          {currentStoreFilter !== 'all' &&
            ` / ${STORES.find((s) => s.id === currentStoreFilter)?.name}`}
        </p>
      </div>

      <main className="flex-1 overflow-hidden print:overflow-visible flex flex-col p-4 print:p-0">
        {/* ... (Shift types rendering) ... */}
        {currentArea !== 'event' && (
          <div className="flex flex-wrap gap-2 mb-4 text-xs sm:text-sm print:mb-2 print:text-[10px]">
            {Object.values(SHIFT_TYPES)
              .filter(
                (t) =>
                  t.id !== 'empty' &&
                  t.id !== 'early' &&
                  t.id !== 'late_start' &&
                  t.id !== 'other' &&
                  t.id !== 'support' &&
                  t.id !== 'event'
              )
              .map((type) => (
                <div
                  key={type.id}
                  className={`flex items-center px-2 py-1 rounded-full border ${type.color}`}
                >
                  <span className="font-bold">{type.short || type.label}</span>
                </div>
              ))}
            <div
              className={`flex items-center px-2 py-1 rounded-full border ${SHIFT_TYPES.EARLY.color}`}
            >
              <span className="font-bold">早出</span>
            </div>
            <div
              className={`flex items-center px-2 py-1 rounded-full border ${SHIFT_TYPES.LATE_START.color}`}
            >
              <span className="font-bold">遅出</span>
            </div>
            <div
              className={`flex items-center px-2 py-1 rounded-full border ${SHIFT_TYPES.EVENT.color}`}
            >
              <span className="font-bold">イ</span>
            </div>
            <div
              className={`flex items-center px-2 py-1 rounded-full border ${SHIFT_TYPES.OTHER.color}`}
            >
              <span className="font-bold">他</span>
            </div>
          </div>
        )}

        <div
          className={`bg-white rounded-xl shadow-sm border border-slate-200 flex-1 overflow-hidden flex flex-col relative print:shadow-none print:border-none print:overflow-visible ${
            isLocked ? 'ring-2 ring-red-100' : ''
          }`}
        >
          {/* ... (Loading and Locked indicators) ... */}
          {loading && (
            <div className="absolute inset-0 z-50 bg-white/80 flex items-center justify-center print:hidden">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
            </div>
          )}
          {isLocked && !loading && (
            <div className="absolute top-2 right-2 z-20 opacity-10 pointer-events-none print:hidden">
              <Lock size={120} />
            </div>
          )}

          <div
            ref={scrollContainerRef}
            className="overflow-auto flex-1 pb-20 print:pb-0 print:overflow-visible cursor-grab active:cursor-grabbing select-none scroll-smooth"
          >
            <table className="w-full border-collapse print:text-[10px]">
              <thead className="bg-slate-50 shadow-sm print:relative print:shadow-none">
                <tr>
                  <th className="p-2 text-left min-w-[180px] sticky left-0 top-0 bg-slate-50 z-[60] border-b border-slate-200 text-slate-500 font-medium text-sm print:border print:bg-white print:text-[10px] shadow-[2px_2px_5px_-2px_rgba(0,0,0,0.1)]">
                    {currentArea === 'event'
                      ? '店舗 / 項目'
                      : `スタッフ (${displayedStaff.length})`}
                  </th>
                  {Array.from({ length: daysInMonth }).map((_, i) => {
                    const d = new Date(year, month, i + 1);
                    const isSunday = d.getDay() === 0;
                    const isSat = d.getDay() === 6;
                    const isHoli = isHoliday(formatDateKey(year, month, i + 1));
                    const headerBg =
                      isSunday || isHoli
                        ? 'bg-red-50'
                        : isSat
                        ? 'bg-blue-50'
                        : 'bg-slate-50';
                    const textColor =
                      isSunday || isHoli
                        ? 'text-red-600'
                        : isSat
                        ? 'text-blue-600'
                        : 'text-slate-600';

                    return (
                      <th
                        key={i}
                        className={`p-1 min-w-[34px] text-center border-l border-b border-slate-200 text-xs font-medium print:border sticky top-0 z-40 ${headerBg} ${textColor}`}
                      >
                        <div className="flex flex-col items-center py-1">
                          <span>{i + 1}</span>
                          <span className="text-[9px] opacity-70">
                            {WEEKDAYS[d.getDay()]}
                          </span>
                        </div>
                      </th>
                    );
                  })}
                  {currentArea !== 'event' && (
                    <>
                      <th className="p-1 min-w-[40px] text-center border-l border-b border-slate-200 text-xs font-bold text-slate-700 bg-slate-50 print:border sticky top-0 z-40">
                        公休
                      </th>
                      <th className="p-1 min-w-[40px] text-center border-l border-b border-slate-200 text-xs font-bold text-slate-700 bg-slate-50 print:border sticky top-0 z-40">
                        土祝
                      </th>
                      <th className="p-1 min-w-[40px] text-center border-l border-b border-slate-200 text-xs font-bold text-slate-700 bg-slate-50 print:border sticky top-0 z-40">
                        連休
                      </th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {/* 店舗別イベント行 (通常ビューでのみ表示) */}
                {renderStoreEventRow()}

                {currentArea === 'event'
                  ? // イベント用テーブルボディ (filteredStores map)
                    filteredStores.map((store) => (
                      <tr
                        key={store.id}
                        className="hover:bg-slate-50 transition-colors"
                      >
                        <td className="p-2 sticky left-0 z-30 border-b border-slate-100 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] bg-white print:shadow-none print:border">
                          <div className="font-bold text-slate-700 pl-2">
                            {store.name}
                          </div>
                        </td>
                        {Array.from({ length: daysInMonth }).map((_, i) => {
                          const day = i + 1;
                          const dateKey = formatDateKey(year, month, day);
                          const eventData =
                            shifts[`event_${store.id}_${dateKey}`] || {};
                          const d = new Date(year, month, day);
                          const isSunday = d.getDay() === 0;
                          const isSat = d.getDay() === 6;
                          const isHoli = isHoliday(dateKey);
                          let cellBgColor = 'bg-white';
                          if (isSunday || isHoli) cellBgColor = 'bg-red-50';
                          else if (isSat) cellBgColor = 'bg-blue-50';

                          return (
                            <td
                              key={day}
                              className={`border-l border-b border-slate-100 p-0 relative print:border print:border-slate-300 ${cellBgColor} align-top`}
                            >
                              <button
                                onClick={() => openEventMenu(store, day)}
                                className="w-full h-16 flex flex-col items-stretch p-1 hover:bg-black/5 transition-colors text-left"
                              >
                                {eventData.location ? (
                                  <>
                                    <div className="text-[10px] font-bold text-emerald-700 bg-emerald-100 rounded px-1 mb-0.5 truncate">
                                      {String(eventData.location)}
                                    </div>
                                    {(eventData.goal || eventData.result) && (
                                      <div className="flex flex-col text-[8px] leading-tight text-slate-500 pl-1">
                                        {eventData.goal && (
                                          <span>
                                            G:{String(eventData.goal)}
                                          </span>
                                        )}
                                        {eventData.result && (
                                          <span>
                                            R:{String(eventData.result)}
                                          </span>
                                        )}
                                      </div>
                                    )}
                                  </>
                                ) : (
                                  <div className="w-full h-full"></div>
                                )}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  : // 通常スタッフテーブルボディ
                    displayedStaff.map((staff) => {
                      let store = STORES.find((s) => s.id === staff.storeId);
                      if (staff.storeId === 'management')
                        store = { name: '★本部', area: 'all' };
                      if (staff.storeId === 'special_sales')
                        store = { name: '特販', area: 'special' };
                      const area =
                        store &&
                        store.area !== 'all' &&
                        store.area !== 'special'
                          ? AREAS.find((a) => a.id === store.area)
                          : null;
                      const isManagement = staff.storeId === 'management';
                      const isSpecial = staff.storeId === 'special_sales';
                      // Re-calculating stats inline to ensure correctness with current `shifts` state
                      const calculateStaffStats = (staff) => {
                        let publicHolidayCount = 0;
                        let weekendHolidayCount = 0;
                        let currentConsecutive = 0;
                        let hasLongVacation = false;
                        const VACATION_TYPES = [
                          'off_public',
                          'off_request',
                          'paid',
                          'special_leave',
                        ];
                        const isTargetForWeekendCount =
                          staff.storeId !== 'management' &&
                          staff.storeId !== 'special_sales';
                        for (let day = 1; day <= daysInMonth; day++) {
                          const dateKey = formatDateKey(year, month, day);
                          const shiftValue = shifts[`${staff.id}_${dateKey}`];
                          const shiftObj = parseShift(shiftValue);
                          const d = new Date(year, month, day);
                          const isWeekend =
                            d.getDay() === 0 || d.getDay() === 6;
                          const isHoli = isHoliday(dateKey);
                          let isJoined = true;
                          if (staff.joinDate) {
                            if (d < new Date(staff.joinDate)) isJoined = false;
                          }
                          if (isJoined) {
                            if (shiftObj.id === 'off_public')
                              publicHolidayCount++;
                            if (
                              isTargetForWeekendCount &&
                              (isWeekend || isHoli) &&
                              !shiftObj.isWork
                            )
                              weekendHolidayCount++;
                            if (VACATION_TYPES.includes(shiftObj.id))
                              currentConsecutive++;
                            else {
                              if (currentConsecutive >= 4)
                                hasLongVacation = true;
                              currentConsecutive = 0;
                            }
                          }
                        }
                        if (currentConsecutive >= 4) hasLongVacation = true;
                        return {
                          publicHolidayCount,
                          weekendHolidayCount,
                          hasLongVacation,
                        };
                      };
                      const stats = calculateStaffStats(staff);
                      const roleObj = ROLES.find((r) => r.id === staff.role);
                      const tenure = getTenureStatus(staff.joinDate);

                      return (
                        <tr
                          key={staff.id}
                          className={`group hover:bg-slate-50 transition-colors ${
                            isManagement ? 'bg-indigo-50/50' : ''
                          } ${isSpecial ? 'bg-orange-50/30' : ''}`}
                          draggable={!isLocked}
                          onDragStart={(e) => handleDragStart(e, staff.id)}
                          onDragOver={handleDragOver}
                          onDrop={(e) => handleDrop(e, staff.id)}
                        >
                          <td
                            className={`p-2 sticky left-0 z-30 border-b border-slate-100 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] print:shadow-none print:border print:bg-white ${
                              isManagement ? 'bg-indigo-50/90' : 'bg-white'
                            } ${isSpecial ? 'bg-orange-50/90' : ''}`}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2 w-full">
                                {/* Drag Handle */}
                                {!isLocked && (
                                  <div className="cursor-grab active:cursor-grabbing text-slate-300 hover:text-slate-500 p-1">
                                    <GripVertical size={14} />
                                  </div>
                                )}
                                <div
                                  className="flex flex-col justify-center gap-0.5 w-full cursor-pointer hover:opacity-70"
                                  onClick={() => {
                                    if (!isLocked) {
                                      setEditingStaff(staff);
                                      setStaffEditOpen(true);
                                    }
                                  }}
                                >
                                  <div className="flex items-center gap-2">
                                    {!isManagement && !isSpecial && (
                                      <div
                                        className={`w-5 h-5 rounded-md flex items-center justify-center text-[9px] font-bold text-white shadow-sm flex-shrink-0 ${
                                          area
                                            ? area.color
                                                .replace('text-', 'bg-')
                                                .replace(
                                                  'bg-',
                                                  'bg-opacity-80 '
                                                )
                                            : 'bg-gray-400'
                                        }`}
                                      >
                                        {store
                                          ? store.name.substring(0, 1)
                                          : '?'}
                                      </div>
                                    )}
                                    <span
                                      className={`font-medium text-sm truncate ${
                                        isManagement
                                          ? 'text-indigo-700 font-bold'
                                          : 'text-slate-700'
                                      }`}
                                    >
                                      {staff.name}
                                    </span>
                                    {tenure && (
                                      <span
                                        className={`${tenure.color} text-xs ml-1`}
                                        title={tenure.label}
                                      >
                                        {tenure.icon}
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-1 ml-7">
                                    {roleObj && roleObj.id && (
                                      <span
                                        className={`text-[9px] px-1 rounded ${roleObj.color}`}
                                      >
                                        {roleObj.label}
                                      </span>
                                    )}
                                    <div className="text-[9px] text-slate-400 truncate max-w-[100px]">
                                      {store ? store.name : ''}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </td>
                          {Array.from({ length: daysInMonth }).map((_, i) => {
                            const day = i + 1;
                            const dateKey = formatDateKey(year, month, day);
                            const shiftValue = shifts[`${staff.id}_${dateKey}`];
                            const shiftObj = parseShift(shiftValue);
                            const d = new Date(year, month, day);
                            const isSunday = d.getDay() === 0;
                            const isSat = d.getDay() === 6;
                            const isHoli = isHoliday(dateKey);
                            let cellBgColor = 'bg-white';
                            if (isSunday || isHoli) cellBgColor = 'bg-red-50';
                            else if (isSat) cellBgColor = 'bg-blue-50';
                            let isJoined = true;
                            if (staff.joinDate) {
                              if (d < new Date(staff.joinDate))
                                isJoined = false;
                            }
                            return (
                              <td
                                key={day}
                                className={`border-l border-b border-slate-100 p-0 relative print:border print:border-slate-300 ${cellBgColor} ${
                                  !isJoined ? 'bg-gray-200' : ''
                                }`}
                              >
                                {isJoined ? (
                                  <button
                                    onClick={() => openShiftMenu(staff, day)}
                                    className={`w-full h-11 sm:h-12 flex flex-col items-center justify-center text-xs sm:text-sm font-bold transition-all print:h-8 print:text-[10px] print:border-none ${
                                      shiftObj.id === 'empty'
                                        ? 'bg-transparent hover:bg-black/5'
                                        : `${shiftObj.color} hover:brightness-95`
                                    } ${
                                      isLocked
                                        ? 'cursor-not-allowed opacity-90'
                                        : ''
                                    }`}
                                  >
                                    {shiftObj.id === 'early' && (
                                      <span className="text-[9px] leading-tight">
                                        早出
                                      </span>
                                    )}
                                    {shiftObj.id === 'late_start' && (
                                      <span className="text-[9px] leading-tight">
                                        遅出
                                      </span>
                                    )}
                                    <span className="leading-none">
                                      {shiftObj.id === 'early' ||
                                      shiftObj.id === 'late_start'
                                        ? shiftObj.extra
                                        : shiftObj.short || shiftObj.label}
                                    </span>
                                    {(shiftObj.id === 'support' ||
                                      shiftObj.id === 'other' ||
                                      shiftObj.id === 'event') &&
                                      shiftObj.extra && (
                                        <span className="text-[8px] font-normal truncate max-w-full px-1">
                                          {shiftObj.extra}
                                        </span>
                                      )}
                                  </button>
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs select-none bg-gray-100/50 diagonally-striped">
                                    -
                                  </div>
                                )}
                              </td>
                            );
                          })}
                          <td className="border-l border-b border-slate-100 text-center text-xs font-bold text-slate-600 print:border">
                            {stats.publicHolidayCount}
                          </td>
                          <td className="border-l border-b border-slate-100 text-center text-xs font-bold text-slate-600 print:border">
                            {!isManagement && !isSpecial
                              ? stats.weekendHolidayCount
                              : '-'}
                          </td>
                          <td className="border-l border-b border-slate-100 text-center text-xs font-bold print:border">
                            {stats.hasLongVacation ? (
                              <span className="bg-purple-100 text-purple-700 px-1 py-0.5 rounded text-[10px]">
                                有
                              </span>
                            ) : (
                              <span className="text-slate-300">-</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}

                {/* Add Staff Row (Normal View Only) */}
                {currentArea !== 'event' && !isLocked && (
                  <tr className="bg-slate-50 print:hidden">
                    <td className="p-3 sticky left-0 bg-slate-50 z-30 border-b border-slate-200 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                      <div className="flex flex-col gap-2">
                        <div className="flex gap-1">
                          <select
                            value={newStaffStore}
                            onChange={(e) => setNewStaffStore(e.target.value)}
                            className="w-1/2 text-xs p-1.5 border border-slate-300 rounded"
                          >
                            {STORES.map((store) => (
                              <option key={store.id} value={store.id}>
                                {store.name}
                              </option>
                            ))}
                          </select>
                          <select
                            value={newStaffRole}
                            onChange={(e) => setNewStaffRole(e.target.value)}
                            className="w-1/2 text-xs p-1.5 border border-slate-300 rounded"
                          >
                            <option value="">役職なし</option>
                            {ROLES.filter((r) => r.id).map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <input
                          type="date"
                          value={newStaffJoinDate}
                          onChange={(e) => setNewStaffJoinDate(e.target.value)}
                          className="w-full text-xs p-1.5 border border-slate-300 rounded"
                          placeholder="入社日"
                        />
                        <div className="flex gap-1">
                          <input
                            type="text"
                            value={newStaffName}
                            onChange={(e) => setNewStaffName(e.target.value)}
                            placeholder="名前追加..."
                            className="w-full text-sm px-2 py-1.5 border border-slate-300 rounded"
                            onKeyDown={(e) => e.key === 'Enter' && addStaff()}
                          />
                          <button
                            onClick={addStaff}
                            disabled={!newStaffName.trim()}
                            className="bg-indigo-600 text-white p-1.5 rounded hover:bg-indigo-700 transition-colors"
                          >
                            <Plus size={16} />
                          </button>
                        </div>
                      </div>
                    </td>
                    <td
                      colSpan={daysInMonth + 3}
                      className="bg-slate-50 border-b border-slate-200 p-4 text-xs text-slate-400 text-center border-l border-dashed"
                    >
                      <div className="flex flex-col items-center justify-center h-full gap-2">
                        <User size={24} className="opacity-20" />
                        <span>
                          ここからスタッフを手動追加、またはCSV/Excelで一括登録できます
                        </span>
                      </div>
                    </td>
                  </tr>
                )}

                {/* Summary Row (Normal View Only) */}
                {currentArea !== 'event' && (
                  <tr className="font-bold text-xs bg-indigo-50 border-t-2 border-indigo-100 print:bg-gray-100 print:border-gray-300">
                    <td className="p-3 text-right text-indigo-900 sticky left-0 bg-indigo-50 z-30 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] print:bg-gray-100 print:shadow-none print:border">
                      <div className="flex flex-col items-end">
                        <span>エリア合計</span>
                        <span className="text-[9px] font-normal text-indigo-500">
                          (表示中のみ)
                        </span>
                      </div>
                    </td>
                    {dailyCoverage.map((count, i) => (
                      <td
                        key={i}
                        className="text-center py-2 border-l border-indigo-100 print:border-gray-300"
                      >
                        <div
                          className={`inline-flex items-center justify-center w-6 h-6 rounded-full font-bold ${
                            count.total === 0
                              ? 'bg-red-100 text-red-600'
                              : 'bg-white text-indigo-700 shadow-sm'
                          }`}
                        >
                          {count.total}
                        </div>
                        <div className="mt-1 flex flex-col items-center gap-[1px] opacity-70 text-[8px]">
                          {count.morning > 0 && (
                            <span className="text-yellow-700 bg-yellow-50 px-1 rounded">
                              早{count.morning}
                            </span>
                          )}
                          {count.late > 0 && (
                            <span className="text-blue-700 bg-blue-50 px-1 rounded">
                              遅{count.late}
                            </span>
                          )}
                        </div>
                      </td>
                    ))}
                    <td
                      colSpan={3}
                      className="border-l border-indigo-100 bg-indigo-50 print:border"
                    ></td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Modals */}
      {selectedCell && (
        <ShiftSelectorModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          staffName={selectedCell.staffName}
          dateStr={selectedCell.dateStr}
          year={year}
          month={month}
          day={selectedCell.day}
          currentShift={parseShift(
            shifts[
              `${selectedCell.staffId}_${formatDateKey(
                year,
                month,
                selectedCell.day
              )}`
            ]
          )}
          onSelect={handleShiftSelect}
          onRangeSelect={handleRangeShiftSave}
        />
      )}
      {selectedEventCell && (
        <EventEditModal
          isOpen={eventModalOpen}
          onClose={() => setEventModalOpen(false)}
          storeName={selectedEventCell.storeName}
          year={selectedEventCell.year}
          month={selectedEventCell.month}
          day={selectedEventCell.day}
          currentData={
            shifts[
              `event_${selectedEventCell.storeId}_${formatDateKey(
                year,
                month,
                selectedEventCell.day
              )}`
            ]
          }
          onSave={handleEventSave}
        />
      )}
      {editingStaff && (
        <StaffEditModal
          isOpen={staffEditOpen}
          onClose={() => setStaffEditOpen(false)}
          staff={editingStaff}
          onSave={updateStaff}
          onDelete={removeStaff}
          year={year}
          month={month}
        />
      )}
      {authModalOpen && (
        <AdminAuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onSuccess={() => updateLockState(false)}
          adminPassword={adminPassword}
        />
      )}
      {confirmModalState.isOpen && (
        <ConfirmModal
          isOpen={confirmModalState.isOpen}
          onClose={() =>
            setConfirmModalState((prev) => ({ ...prev, isOpen: false }))
          }
          onConfirm={confirmModalState.onConfirm}
          message={confirmModalState.message}
          isDanger={confirmModalState.isDanger}
          confirmText={confirmModalState.confirmText}
        />
      )}
      <SettingsModal
        isOpen={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        currentTeamPassword={teamPassword}
        currentAdminPassword={adminPassword}
        onSave={updatePasswords}
      />

      <style>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        .diagonally-striped { background-image: linear-gradient(45deg, #f3f4f6 25%, transparent 25%, transparent 50%, #f3f4f6 50%, #f3f4f6 75%, transparent 75%, transparent); background-size: 10px 10px; }
        
        @media print {
          @page { size: landscape; }
          body { -webkit-print-color-adjust: exact; }
          /* 印刷時はスクロールコンテナを強制的に展開 */
          div[class*="overflow-auto"] { overflow: visible !important; height: auto !important; display: block !important; }
          /* ヘッダー固定の解除（紙面では固定不要） */
          th { position: static !important; }
        }
      `}</style>
    </div>
  );
}
