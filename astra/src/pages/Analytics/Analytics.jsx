import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { fetchUserAnalytics } from '../../services/firebase/sessionAnalyticsService';
import { getUserTasks } from '../../services/firebase/taskService';
import { 
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts';
import { 
  Loader2, 
  AlertCircle, 
  BarChart3, 
  PieChart as PieChartIcon,
  Timer,
  CheckCircle2,
  Zap,
  TrendingUp,
  Target
} from 'lucide-react';

const COLORS = ['#3B82F6', '#14B8A6', '#8B5CF6', '#F59E0B', '#EF4444', '#10B981', '#EC4899'];

export default function Analytics() {
  const { currentUser } = useAuth();
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [studyStats, setStudyStats] = useState(null);
  const [taskData, setTaskData] = useState({ completed: 0, pending: 0 });

  useEffect(() => {
    const fetchAnalyticsData = async () => {
      if (!currentUser) return;
      
      setLoading(true);
      try {
        const [statsRes, tasksRes] = await Promise.all([
          fetchUserAnalytics(currentUser.uid),
          getUserTasks(currentUser.uid)
        ]);
        
        if (statsRes.data) {
          setStudyStats(statsRes.data);
        }
        
        if (tasksRes.data) {
          const completed = tasksRes.data.filter(t => t.status === 'completed').length;
          const pending = tasksRes.data.filter(t => t.status === 'pending').length;
          setTaskData({ completed, pending });
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchAnalyticsData();
  }, [currentUser?.uid]);

  const formatStudyTime = (minutes) => {
    if (minutes < 60) return `${minutes}m`;
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
  };

  // Handle Loading & Error States
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin mb-4 text-primary" />
        <p>Analyzing your focus data...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px]">
        <div className="bg-red-50 text-red-600 p-4 rounded-xl flex items-center gap-3">
          <AlertCircle className="w-5 h-5" />
          <p>Error loading analytics: {error}</p>
        </div>
      </div>
    );
  }

  const noData = !studyStats || (studyStats.completedSessions === 0 && studyStats.totalMinutes === 0 && studyStats.completedTasks === 0);

  if (noData) {
    return (
      <div className="max-w-5xl mx-auto py-12 px-4">
         <div className="text-center mb-10">
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">Analytics</h1>
          <p className="text-slate-500 mt-2">Visualize your productivity and focus levels.</p>
        </div>

        <div className="bg-white dark:bg-slate-950 p-16 rounded-[2.5rem] shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col items-center text-center">
          <div className="p-6 bg-slate-50 dark:bg-slate-900 rounded-3xl mb-6">
            <BarChart3 className="w-16 h-16 text-slate-300" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-3">No sessions recorded yet</h2>
          <p className="text-slate-500 max-w-md mb-8 leading-relaxed">
            Your performance insights will appear here once you complete your first study session in the Focus Hub.
          </p>
        </div>
      </div>
    );
  }

  // --- Data Transformation Logic ---
  const completionPieData = [
    { name: 'Completed', value: taskData.completed },
    { name: 'Pending', value: taskData.pending }
  ];

  // Custom tooltips
  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white dark:bg-slate-900 p-3 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl">
          <p className="text-sm font-bold text-slate-900 dark:text-white mb-1">{payload[0].name || payload[0].payload.name}</p>
          <div className="flex items-center gap-2 text-sm text-primary font-bold">
            <TrendingUp className="w-4 h-4" />
            {payload[0].value} {payload[0].name === 'Completed' || payload[0].name === 'Pending' ? 'Tasks' : 'Minutes'}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="max-w-6xl mx-auto space-y-10 pb-12 px-4">
      
      {/* Header Summary */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">Productivity Insights</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">Deep dive into your focus habits and subject mastery.</p>
        </div>
        
        <div className="flex items-center gap-4 bg-primary/5 p-2 rounded-2xl border border-primary/10">
          <div className="px-4 py-2 text-center">
            <p className="text-[10px] font-bold text-primary uppercase tracking-widest">Global Focus</p>
            <p className="text-xl font-black text-slate-900 dark:text-white">{formatStudyTime(studyStats.totalMinutes)}</p>
          </div>
          <div className="w-px h-8 bg-primary/20"></div>
          <div className="px-4 py-2 text-center">
            <p className="text-[10px] font-bold text-primary uppercase tracking-widest">Streak</p>
            <p className="text-xl font-black text-slate-900 dark:text-white">{studyStats.currentStreak}d</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <StatCard 
            title="Total Time" 
            value={formatStudyTime(studyStats.totalMinutes)} 
            icon={<Timer className="w-5 h-5" />} 
            color="blue"
          />
          <StatCard 
            title="Tasks Done" 
            value={studyStats.completedTasks || 0} 
            icon={<CheckCircle2 className="w-5 h-5" />} 
            color="emerald"
          />
          <StatCard 
            title="Current Streak" 
            value={`${studyStats.currentStreak} Days`} 
            icon={<Zap className="w-5 h-5" />} 
            color="amber"
          />
          <StatCard 
            title="Top Focus" 
            value={studyStats.topSubject} 
            icon={<Target className="w-5 h-5" />} 
            color="purple"
          />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Subject Distribution Card */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-950 p-8 rounded-[2rem] shadow-sm border border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
               <div className="p-2.5 bg-blue-50 dark:bg-blue-900/20 text-blue-600 rounded-xl">
                 <BarChart3 className="w-5 h-5" />
               </div>
               <h2 className="text-lg font-bold text-slate-900 dark:text-white">Time Distribution</h2>
            </div>
          </div>
          
          <div className="h-[350px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={studyStats.subjectWiseMinutes} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" opacity={0.5} />
                <XAxis 
                  dataKey="name" 
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fontWeights: 600, fill: '#64748B' }}
                  dy={15}
                />
                <YAxis 
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: '#64748B' }}
                />
                <RechartsTooltip cursor={{fill: '#F1F5F9', opacity: 0.1}} content={<CustomTooltip />} />
                <Bar 
                  dataKey="value" 
                  fill="#3B82F6" 
                  radius={[8, 8, 8, 8]}
                  barSize={45}
                >
                  {studyStats.subjectWiseMinutes.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Task Completion Card */}
        <div className="bg-white dark:bg-slate-950 p-8 rounded-[2rem] shadow-sm border border-slate-100 dark:border-slate-800">
           <div className="flex items-center gap-3 mb-10">
               <div className="p-2.5 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 rounded-xl">
                 <Target className="w-5 h-5" />
               </div>
               <h2 className="text-lg font-bold text-slate-900 dark:text-white">Goal Completion</h2>
            </div>
          
          <div className="h-[250px] w-full flex items-center justify-center relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={completionPieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={70}
                  outerRadius={95}
                  paddingAngle={8}
                  dataKey="value"
                  stroke="none"
                >
                  <Cell fill="#10B981" /> 
                  <Cell fill="#F1F5F9" /> 
                </Pie>
                <RechartsTooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute flex flex-col items-center">
               <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Rate</p>
               <p className="text-3xl font-black text-slate-900 dark:text-white">
                 {taskData.completed + taskData.pending > 0 
                   ? Math.round((taskData.completed / (taskData.completed + taskData.pending)) * 100)
                   : 0}%
               </p>
            </div>
          </div>
          
          <div className="space-y-4 mt-8">
             <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                   <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                   <span className="text-sm font-bold text-slate-700 dark:text-slate-300">Completed</span>
                </div>
                <span className="text-sm font-black text-slate-900 dark:text-white">{taskData.completed}</span>
             </div>
             <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                   <div className="w-2 h-2 rounded-full bg-slate-200"></div>
                   <span className="text-sm font-bold text-slate-700 dark:text-slate-300">In Progress</span>
                </div>
                <span className="text-sm font-black text-slate-900 dark:text-white">{taskData.pending}</span>
             </div>
          </div>
        </div>

      </div>
    </div>
  );
}

function StatCard({ title, value, icon, color }) {
  const colorMap = {
    blue: 'bg-blue-50 text-blue-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    purple: 'bg-purple-50 text-purple-600'
  };

  return (
    <div className="bg-white dark:bg-slate-950 p-6 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800 transition-all hover:scale-[1.02]">
      <div className="flex items-center gap-4">
        <div className={`p-3 rounded-2xl ${colorMap[color] || colorMap.blue}`}>
          {icon}
        </div>
        <div>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{title}</p>
          <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">{value}</h3>
        </div>
      </div>
    </div>
  );
}
