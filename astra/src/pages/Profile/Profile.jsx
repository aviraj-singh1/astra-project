import { useAuth } from '../../context/AuthContext';
import { 
  User, 
  Mail, 
  Target, 
  Settings, 
  LogOut, 
  Shield, 
  Bell,
  Palette
} from 'lucide-react';

export default function Profile() {
  const { currentUser, userProfile, logout } = useAuth();

  const handleLogout = async () => {
    try {
      await logout();
    } catch (err) {
      console.error("Failed to log out", err);
    }
  };

  return (
    <div className="max-w-4xl mx-auto pb-12 px-4">
      <div className="mb-10">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">Profile</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1">Personalize your Astra experience and manage account security.</p>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Side: Basic Info */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white dark:bg-slate-950 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm text-center">
            <div className="relative inline-block mb-6">
              <div className="w-24 h-24 rounded-[2rem] bg-primary/10 flex items-center justify-center border-4 border-white dark:border-slate-950 shadow-xl shadow-primary/20">
                <span className="text-3xl font-black text-primary">
                  {userProfile?.name?.charAt(0) || currentUser?.email?.charAt(0).toUpperCase() || 'U'}
                </span>
              </div>
              <div className="absolute -bottom-1 -right-1 w-8 h-8 bg-emerald-500 border-4 border-white dark:border-slate-950 rounded-full"></div>
            </div>
            
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">{userProfile?.name || 'Academic Student'}</h2>
            <p className="text-sm text-slate-500 mb-6">{currentUser?.email}</p>
            
            <button 
              onClick={handleLogout}
              className="flex items-center justify-center gap-2 w-full py-3.5 px-4 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-400 font-bold rounded-2xl hover:bg-red-50 hover:text-red-600 transition-all border border-slate-100 dark:border-slate-800"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>

          <div className="bg-primary p-8 rounded-[2.5rem] text-white shadow-xl shadow-primary/20">
            <div className="flex items-center gap-3 mb-4">
              <Target className="w-5 h-5 opacity-80" />
              <h3 className="font-bold">Current Focus Goal</h3>
            </div>
            <p className="text-primary-foreground text-sm leading-relaxed font-medium">
              {userProfile?.studyGoal || "Establish consistent study habits and master focus."}
            </p>
          </div>
        </div>

        {/* Right Side: Detailed Settings */}
        <div className="lg:col-span-2 space-y-8">
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <SettingCard 
              icon={<User className="w-5 h-5" />} 
              label="Account Details" 
              desc="Update your name and primary email information."
            />
            <SettingCard 
              icon={<Shield className="w-5 h-5" />} 
              label="Security" 
              desc="Manage password, 2FA and login security."
            />
            <SettingCard 
              icon={<Bell className="w-5 h-5" />} 
              label="Notifications" 
              desc="Configure alert sounds and browser push."
            />
            <SettingCard 
              icon={<Palette className="w-5 h-5" />} 
              label="Appearance" 
              desc="Toggle dark mode and theme accent colors."
            />
          </div>

          <div className="bg-white dark:bg-slate-950 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 p-8">
            <div className="flex items-center gap-3 mb-8">
              <Settings className="w-5 h-5 text-primary" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Account Preferences</h3>
            </div>
            
            <div className="space-y-6">
              <div className="flex items-center justify-between py-4 border-b border-slate-50 dark:border-slate-900">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">Stay Focused Mode</p>
                  <p className="text-xs text-slate-500">Auto-lock navigation during active sessions</p>
                </div>
                <div className="w-12 h-6 bg-primary rounded-full relative">
                  <div className="absolute right-1 top-1 w-4 h-4 bg-white rounded-full"></div>
                </div>
              </div>

              <div className="flex items-center justify-between py-4 border-b border-slate-50 dark:border-slate-900">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">Compact History</p>
                  <p className="text-xs text-slate-500">Minimize history items in the sidebar</p>
                </div>
                <div className="w-12 h-6 bg-slate-200 dark:bg-slate-800 rounded-full relative">
                  <div className="absolute left-1 top-1 w-4 h-4 bg-white rounded-full"></div>
                </div>
              </div>

              <div className="flex items-center justify-between py-4">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">Gemini Insights</p>
                  <p className="text-xs text-slate-500">Allow AI to analyze session patterns</p>
                </div>
                <div className="w-12 h-6 bg-primary rounded-full relative">
                  <div className="absolute right-1 top-1 w-4 h-4 bg-white rounded-full"></div>
                </div>
              </div>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}

function SettingCard({ icon, label, desc }) {
  return (
    <div className="bg-white dark:bg-slate-950 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm hover:border-primary/30 transition-all group cursor-pointer">
      <div className="p-3 bg-slate-50 dark:bg-slate-900 text-slate-500 group-hover:bg-primary group-hover:text-white rounded-2xl w-fit transition-all mb-4">
        {icon}
      </div>
      <h4 className="font-bold text-slate-900 dark:text-white mb-1">{label}</h4>
      <p className="text-xs text-slate-500 leading-relaxed">{desc}</p>
    </div>
  );
}
