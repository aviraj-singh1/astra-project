import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getUserTasks } from '../../services/firebase/taskService';
import { getCurrentSession } from '../../services/firebase/sessionService';
import { fetchUserAnalytics } from '../../services/firebase/sessionAnalyticsService';
import { 
  Loader2, 
  BookOpen, 
  CheckCircle2, 
  Clock, 
  BarChart3, 
  AlertCircle,
  Timer,
  ArrowRight,
  Play,
  Zap,
  Star
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

export default function Dashboard() {
  const { currentUser, userProfile } = useAuth();
  const location = useLocation();
  
  const [tasks, setTasks] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [studyStats, setStudyStats] = useState({
    totalMinutes: 0,
    completedSessions: 0,
    currentStreak: 0,
    topSubject: 'None'
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  const timerRef = useRef(null);

  useEffect(() => {
    const fetchDashboardData = async () => {
      if (!currentUser) return;
      
      setLoading(true);
      try {
        const [tasksRes, sessionRes, analyticsRes] = await Promise.all([
          getUserTasks(currentUser.uid),
          getCurrentSession(currentUser.uid),
          fetchUserAnalytics(currentUser.uid)
        ]);
        
        if (tasksRes.data) {
          setTasks(tasksRes.data);
        }
        
        if (analyticsRes.data) {
          setStudyStats(analyticsRes.data);
        }
        
        if (sessionRes.data && !sessionRes.data.completed && (sessionRes.data.status === 'active' || sessionRes.data.status === 'paused')) {
          const session = sessionRes.data;
          setActiveSession(session);
          setElapsedTime(session.elapsedSeconds || 0);
        } else {
          setActiveSession(null);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [currentUser, location.key]); // Re-fetch whenever user navigates back to Dashboard

  // Handle live timer for active session
  useEffect(() => {
    if (activeSession && activeSession.status === 'active') {
      timerRef.current = setInterval(() => {
        setElapsedTime(prev => prev + 1);
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [activeSession]);

  const formatTime = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const formatStudyTime = (minutes) => {
    if (minutes < 60) return `${minutes}m`;
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
  };

  // Calculations
  const totalTasks = tasks.length;
  const recentTasks = tasks.slice(0, 5);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin mb-4 text-primary" />
        <p>Loading your dashboard...</p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      
      {/* Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
            Welcome back, {userProfile?.name?.split(' ')[0] || 'Student'}!
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">
            {userProfile?.studyGoal ? `Focus Goal: ${userProfile.studyGoal}` : "Track your progress and stay productive."}
          </p>
        </div>

        {/* Active Session Notification Widget */}
        {activeSession && (
          <Link 
            to="/sessions"
            className={`flex items-center gap-4 p-4 rounded-3xl border-2 transition-all hover:scale-[1.02] shadow-sm ${
              activeSession.status === 'active' 
                ? 'bg-primary/5 border-primary/20 ring-4 ring-primary/5' 
                : 'bg-amber-50 border-amber-200 dark:bg-amber-900/10 dark:border-amber-800'
            }`}
          >
            <div className={`p-3 rounded-2xl ${activeSession.status === 'active' ? 'bg-primary text-white animate-pulse' : 'bg-amber-500 text-white'}`}>
              <Timer className="w-6 h-6" />
            </div>
            <div className="pr-4">
              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-bold uppercase tracking-widest ${activeSession.status === 'active' ? 'text-primary' : 'text-amber-600'}`}>
                  {activeSession.status === 'active' ? 'Focusing' : 'Paused'}
                </span>
                <span className="w-1 h-1 rounded-full bg-slate-300"></span>
                <span className="text-xs font-mono font-bold text-slate-900 dark:text-white">{formatTime(elapsedTime)}</span>
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate max-w-[120px]">{activeSession.taskTitle}</h4>
            </div>
            <ArrowRight className="w-5 h-5 text-slate-400" />
          </Link>
        )}
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Focus Time */}
        <div className="bg-white dark:bg-slate-950 p-6 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Total Focus</p>
              <h3 className="text-3xl font-black text-slate-900 dark:text-white mt-2">
                {formatStudyTime(studyStats.totalMinutes)}
              </h3>
            </div>
            <div className="p-3 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-2xl">
              <Timer className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Sessions Completed */}
        <div className="bg-white dark:bg-slate-950 p-6 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Completions</p>
              <h3 className="text-3xl font-black text-slate-900 dark:text-white mt-2">{studyStats.completedTasks || 0}</h3>
            </div>
            <div className="p-3 bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 rounded-2xl">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Streak */}
        <div className="bg-white dark:bg-slate-950 p-6 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Streak</p>
              <h3 className="text-3xl font-black text-slate-900 dark:text-white mt-2">{studyStats.currentStreak}d</h3>
            </div>
            <div className="p-3 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 rounded-2xl">
              <Zap className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Top Subject */}
        <div className="bg-white dark:bg-slate-950 p-6 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Top Focus</p>
              <h3 className="text-xl font-black text-slate-900 dark:text-white mt-3 truncate max-w-[120px]">
                {studyStats.topSubject}
              </h3>
            </div>
            <div className="p-3 bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 rounded-2xl">
              <Star className="w-5 h-5" />
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Recent Tasks */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-950 p-8 rounded-[2rem] shadow-sm border border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Recent Planner Tasks</h2>
            <Link to="/planner" className="text-sm font-bold text-primary hover:bg-primary/5 px-4 py-2 rounded-xl transition-all">
              Go to Planner
            </Link>
          </div>

          {totalTasks === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-slate-500">
              <BookOpen className="w-16 h-16 mb-4 opacity-10" />
              <p className="font-medium">No tasks found. Start your journey today.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {recentTasks.map(task => (
                <div 
                  key={task.id} 
                  className={`p-5 rounded-3xl border transition-all ${
                    task.status === 'completed' 
                      ? 'border-slate-50 bg-slate-50/50 dark:border-slate-800/30 dark:bg-slate-900/30 opacity-60' 
                      : 'border-slate-100 bg-white dark:border-slate-800/50 dark:bg-slate-900/50'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <div className={`shrink-0 ${task.status === 'completed' ? 'text-emerald-500' : 'text-slate-300 dark:text-slate-600'}`}>
                      {task.status === 'completed' ? <CheckCircle2 className="w-6 h-6" /> : <Loader2 className="w-6 h-6 animate-spin-slow" />}
                    </div>

                    <div className="flex-1 min-w-0">
                      <h3 className={`font-bold truncate ${task.status === 'completed' ? 'text-slate-400 line-through' : 'text-slate-900 dark:text-white'}`}>
                        {task.title}
                      </h3>
                      <div className="flex items-center gap-3 mt-1 text-xs text-slate-500 font-medium">
                        <span className="text-primary">{task.subject}</span>
                        <span className="w-1 h-1 rounded-full bg-slate-300"></span>
                        <span>{task.duration} mins focus</span>
                      </div>
                    </div>
                    
                    <Link 
                      to="/sessions" 
                      className={`shrink-0 p-2.5 rounded-xl transition-all ${
                        task.status === 'completed' 
                          ? 'bg-slate-100 text-slate-400 dark:bg-slate-800 cursor-not-allowed pointer-events-none' 
                          : activeSession?.taskId === task.id
                            ? 'bg-primary text-white shadow-lg shadow-primary/20 scale-110'
                            : 'bg-primary/5 text-primary hover:bg-primary hover:text-white'
                      }`}
                    >
                      {activeSession?.taskId === task.id && activeSession.status === 'active' 
                        ? <Timer className="w-4 h-4 animate-spin-slow" /> 
                        : <Play className="w-4 h-4 fill-current" />
                      }
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Focus Mode Quick Actions (Right Sidebar) */}
        <div className="space-y-6">
           <div className="bg-slate-900 dark:bg-white p-8 rounded-[2rem] text-white dark:text-slate-900 shadow-xl shadow-primary/10">
              <h3 className="text-xl font-bold mb-2">Deep Focus</h3>
              <p className="text-slate-400 dark:text-slate-500 text-sm mb-8 leading-relaxed">Boost your productivity with timed study sessions and streak tracking.</p>
              <Link 
                to="/sessions" 
                className="flex items-center justify-center gap-2 w-full py-4 bg-primary text-white rounded-2xl font-bold hover:bg-blue-600 transition-all active:scale-95"
              >
                <Timer className="w-5 h-5" />
                Go to Sessions
              </Link>
           </div>
           
           <div className="bg-white dark:bg-slate-950 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800 text-center">
              <p className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-2">Did you know?</p>
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300 italic">"The best way to get started is to quit talking and begin doing."</p>
           </div>
        </div>

      </div>
    </div>
  );
}
