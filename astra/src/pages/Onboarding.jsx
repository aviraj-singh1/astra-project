import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { updateOnboarding } from '../services/firebase/userService';
import { Loader2 } from 'lucide-react';

export default function Onboarding() {
  const [studyGoal, setStudyGoal] = useState('');
  const [dailyHours, setDailyHours] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  
  const { currentUser, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!studyGoal || !dailyHours) {
      return setError("Please fill in all fields.");
    }

    const parsedHours = Number(dailyHours);
    if (isNaN(parsedHours) || parsedHours <= 0 || parsedHours > 24) {
      return setError("Please enter a valid number of daily study hours (1-24).");
    }

    setError('');
    setLoading(true);

    const { error: updateError } = await updateOnboarding(currentUser.uid, {
      studyGoal,
      dailyHours: parsedHours
    });
    
    if (updateError) {
      setError(updateError);
      setLoading(false);
    } else {
      // Refresh the context to know onboarding is complete, then navigate
      await refreshProfile();
      navigate('/dashboard');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900 transition-colors duration-200 p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-950 p-8 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800">
        <div className="flex justify-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center">
            <span className="text-white font-bold text-2xl">A</span>
          </div>
        </div>
        <h1 className="text-2xl font-bold text-center text-slate-900 dark:text-white mb-2">Welcome to Astra!</h1>
        <p className="text-center text-slate-500 dark:text-slate-400 mb-8">Let's set up your profile to personalize your experience.</p>
        
        {error && (
          <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-3 rounded-lg text-sm mb-6 border border-red-100 dark:border-red-900/30">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">What is your main study goal?</label>
            <input
              type="text"
              value={studyGoal}
              onChange={(e) => setStudyGoal(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              placeholder="e.g., Pass my biology exam"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Daily Study Hours Goal</label>
            <input
              type="number"
              min="1"
              max="24"
              value={dailyHours}
              onChange={(e) => setDailyHours(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              placeholder="e.g., 2"
              required
            />
          </div>

          <button 
            type="submit" 
            disabled={loading}
            className="w-full bg-primary hover:bg-blue-600 text-white font-medium flex items-center justify-center py-2.5 rounded-xl transition-colors disabled:opacity-70 mt-4"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Complete Setup"}
          </button>
        </form>
      </div>
    </div>
  );
}
