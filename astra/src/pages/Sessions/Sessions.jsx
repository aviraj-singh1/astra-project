import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getUserTasks, updateTaskStatus } from '../../services/firebase/taskService';
import { 
  createSession, 
  getUserSessions, 
  getUnfinishedSessions,
  updateSession,
  completeSession,
  cleanupSessionsForTask 
} from '../../services/firebase/sessionService';
import { 
  Play, 
  Pause, 
  Square, 
  Clock, 
  Calendar, 
  BookOpen,
  TrendingUp,
  History,
  AlertCircle,
  Loader2,
  Timer,
  ChevronDown,
  Maximize2,
  CheckCircle2
} from 'lucide-react';

export default function Sessions() {
  const { currentUser } = useAuth();
  
  // App State
  const [tasks, setTasks] = useState([]);
  const [history, setHistory] = useState([]);
  const [unfinishedSessions, setUnfinishedSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Session Orchestration
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [selectedTaskData, setSelectedTaskData] = useState(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [isActive, setIsActive] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [showFocusOverlay, setShowFocusOverlay] = useState(false);
  const [pendingSwitchId, setPendingSwitchId] = useState(null);
  
  // Refs for background processes and auto-pause
  const timerRef = useRef(null);
  const syncRef = useRef(null);
  const stateRef = useRef({ activeSessionId: null, elapsedTime: 0, isActive: false });

  // Update ref whenever state changes so beforeunload can access it
  useEffect(() => {
    stateRef.current = { activeSessionId, elapsedTime, isActive };
  }, [activeSessionId, elapsedTime, isActive]);

  // Initial Load
  useEffect(() => {
    if (currentUser) {
      loadData();
    }
    
    // Auto-pause on tab close/nav away
    const handleBeforeUnload = (e) => {
      const { activeSessionId, elapsedTime, isActive } = stateRef.current;
      if (activeSessionId && isActive) {
        updateSession(activeSessionId, { status: 'paused', elapsedSeconds: elapsedTime });
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      clearInterval(timerRef.current);
      clearInterval(syncRef.current);
    };
  }, [currentUser?.uid]);

  const loadData = async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      const [tasksRes, historyRes, unfinishedRes] = await Promise.all([
        getUserTasks(currentUser.uid),
        getUserSessions(currentUser.uid),
        getUnfinishedSessions(currentUser.uid)
      ]);
      
      if (tasksRes.data) {
        setTasks(tasksRes.data.filter(t => t.status !== 'completed'));
      }
      if (historyRes.data) {
        setHistory(historyRes.data);
      }
      if (unfinishedRes.data) {
        setUnfinishedSessions(unfinishedRes.data);
      }
  
      // Re-hydrate the most recent unfinished session if exists
      // getUnfinishedSessions is now sorted by updatedAt DESC
      const latestUnfinished = unfinishedRes.data && unfinishedRes.data.length > 0 
        ? unfinishedRes.data[0] 
        : null;
      
      if (latestUnfinished) {
        // PROTECTION: If we just switched to a specific session, don't let a generic loadData
        // overwrite it with potentially stale Firestore data until we're sure.
        if (pendingSwitchId && pendingSwitchId !== latestUnfinished.id) {
          console.log("[Sessions] Ignoring stale loadData restoration for:", latestUnfinished.id);
          return;
        }

        setActiveSessionId(latestUnfinished.id);
        setSelectedTaskData({
          id: latestUnfinished.taskId,
          title: latestUnfinished.taskTitle,
          subject: latestUnfinished.subject,
          duration: latestUnfinished.plannedDuration || 30
        });

        // RECONCILIATION: Compare Firestore time vs Local Storage Backup
        const firestoreTime = latestUnfinished.elapsedSeconds || 0;
        const localBackup = localStorage.getItem(`astra_session_${latestUnfinished.id}`);
        const localTime = localBackup ? parseInt(localBackup, 10) : 0;
        
        // Take the maximum of both to ensure we don't lose time
        setElapsedTime(Math.max(firestoreTime, localTime));
        
        setIsActive(latestUnfinished.status === 'active');
        setShowFocusOverlay(false);
      } else {
        setActiveSessionId(null);
        setSelectedTaskData(null);
        setIsActive(false);
        setElapsedTime(0);
      }
    } catch (err) {
      console.error("[Sessions] Load error:", err);
    } finally {
      setLoading(false);
    }
  };

  // Timer Logic
  useEffect(() => {
    if (isActive) {
      timerRef.current = setInterval(() => {
        setElapsedTime(prev => prev + 1);
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [isActive]);

  // Sync Logic (Throttled to Firestore every 10s)
  useEffect(() => {
    if (activeSessionId) {
      syncRef.current = setInterval(async () => {
        const currentBatchTime = stateRef.current.elapsedTime;
        await updateSession(activeSessionId, { 
          elapsedSeconds: currentBatchTime 
        });
      }, 10000);
    } else {
      clearInterval(syncRef.current);
    }
    return () => clearInterval(syncRef.current);
  }, [activeSessionId]);

  // LOCAL BACKUP (Every 2 seconds - Lightweight secondary persistence)
  useEffect(() => {
    let backupRef;
    if (activeSessionId && isActive) {
      backupRef = setInterval(() => {
        localStorage.setItem(`astra_session_${activeSessionId}`, stateRef.current.elapsedTime);
      }, 2000);
    }
    return () => clearInterval(backupRef);
  }, [activeSessionId, isActive]);

  const formatTime = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Handlers
  const handleStartSession = async (task) => {
    setIsSyncing(true);
    
    // 1. Check if we already have an unfinished (paused) session for THIS SPECIFIC task
    const existingSession = unfinishedSessions.find(s => s.taskId === task.id);
    
    if (existingSession) {
      // Use the master switch logic
      await handleSwitchSession(existingSession);
      setIsSyncing(false);
      return;
    }

    // 2. Auto-pause existing session if one exists elsewhere
    if (activeSessionId) {
       await updateSession(activeSessionId, { status: 'paused', elapsedSeconds: elapsedTime });
       setIsActive(false);
    }

    const sessionData = {
      userId: currentUser.uid,
      taskId: task.id,
      taskTitle: task.title,
      subject: task.subject,
      plannedDuration: task.duration || 30
    };

    const { data, error } = await createSession(sessionData);
    if (data) {
      setActiveSessionId(data.id);
      setSelectedTaskData(task);
      setElapsedTime(0);
      setIsActive(true);
      setShowFocusOverlay(true);
      
      // Update local unfinished list so UI knows about it
      setUnfinishedSessions(prev => [data, ...prev]);
    } else {
      alert("Failed to start session: " + error);
    }
    setIsSyncing(false);
  };

  const handleResumeTask = (task) => {
    // If it's the current task, just open overlay
    if (selectedTaskData?.id === task.id) {
      setIsActive(true);
      setShowFocusOverlay(true);
      updateSession(activeSessionId, { status: 'active' });
      return;
    }
    
    // Otherwise, find the session and switch
    const session = unfinishedSessions.find(s => s.taskId === task.id);
    if (session) handleSwitchSession(session);
  };

  /**
   * THE MASTER SWITCH: Safely transitions from current focus to a target session record
   */
  const handleSwitchSession = async (targetSession) => {
    if (isSyncing) return;
    setIsSyncing(true);
    setPendingSwitchId(targetSession.id);

    try {
      // 1. SYNC SHIELD: Stop all timers immediately before writing
      clearInterval(timerRef.current);
      clearInterval(syncRef.current);

      // 2. If switching AWAY from an active session
      if (activeSessionId && activeSessionId !== targetSession.id) {
        await updateSession(activeSessionId, { 
          status: 'paused', 
          elapsedSeconds: elapsedTime 
        });
      }

      // 3. Optimistic UI Update
      setActiveSessionId(targetSession.id);
      setSelectedTaskData({
        id: targetSession.taskId,
        title: targetSession.taskTitle,
        subject: targetSession.subject,
        duration: targetSession.plannedDuration || 30
      });
      setElapsedTime(targetSession.elapsedSeconds || 0);
      setIsActive(true);
      setShowFocusOverlay(true);

      // 4. Persistence write
      await updateSession(targetSession.id, { status: 'active' });

      // 5. Cleanup with a small buffer for Firestore indexing
      setTimeout(async () => {
        await loadData();
        setPendingSwitchId(null);
      }, 1200);
    } catch (err) {
      console.error("[Sessions] Switch error:", err);
      setPendingSwitchId(null);
    } finally {
      setIsSyncing(false);
    }
  };

  const handlePauseResume = async () => {
    if (isSyncing) return;
    const newStatus = isActive ? 'paused' : 'active';
    const oldElapsedTime = elapsedTime; 
    
    setIsActive(!isActive); 
    setIsSyncing(true);
    const { error } = await updateSession(activeSessionId, {
      status: newStatus,
      elapsedSeconds: oldElapsedTime
    });

    if (error) {
      console.error("[Sessions] Sync error:", error);
    } else {
      // PROACTIVE REFRESH: Ensures the 'Last Active' order updates in the sidebar immediately
      await loadData();
    }
    setIsSyncing(false);
  };

  const handleFinishSession = async () => {
    const confirmFinish = window.confirm("Ready to finish? This will finalize your time.");
    if (!confirmFinish) return;

    setIsActive(false);
    setIsSyncing(true);
    const finalElapsed = elapsedTime;
    const currentTaskId = selectedTaskData.id;
    
    // 1. Complete the main session record
    const { error } = await completeSession(activeSessionId, finalElapsed);
    
    if (!error) {
      const shouldCompleteTask = window.confirm("Mark task as completed in Planner?");
      if (shouldCompleteTask) {
        await updateTaskStatus(currentTaskId, 'completed');
      }

      // 2. CLEANUP: Finalize ANY other open sessions for this specific task
      await cleanupSessionsForTask(currentUser.uid, currentTaskId);

      // 3. STORAGE CLEANUP: Remove local backup
      localStorage.removeItem(`astra_session_${activeSessionId}`);

      // INSTANT STATE CLEARING
      setActiveSessionId(null);
      setSelectedTaskData(null);
      setElapsedTime(0);
      setShowFocusOverlay(false);
      
      // Refresh list
      await loadData();
    } else {
      alert("Error finalizing: " + error);
    }
    setIsSyncing(false);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
        <p className="text-slate-500 font-medium">Loading focus hub...</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto pb-12 px-4 relative">
      
      {/* FULL SCREEN FOCUS OVERLAY */}
      {showFocusOverlay && selectedTaskData && (
        <div className="fixed inset-0 z-[100] bg-white dark:bg-slate-950 flex flex-col animate-in fade-in zoom-in duration-300">
          <div className="flex items-center justify-between p-6 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3">
               <div className="p-2 bg-primary rounded-xl text-white">
                 <Timer className="w-5 h-5" />
               </div>
               <div>
                  <h3 className="font-bold text-slate-900 dark:text-white">{selectedTaskData.title}</h3>
                  <p className="text-xs text-slate-500">{selectedTaskData.subject}</p>
               </div>
            </div>
            <button 
              onClick={() => setShowFocusOverlay(false)}
              className="p-3 hover:bg-slate-100 dark:hover:bg-slate-900 rounded-full transition-all text-slate-500 hover:text-slate-900 dark:hover:text-white"
              title="Minimize to Grid"
            >
              <ChevronDown className="w-6 h-6" />
            </button>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <div className={`mb-4 px-4 py-1.5 rounded-full text-xs font-bold tracking-widest ${isActive ? 'bg-primary/10 text-primary' : 'bg-amber-100 text-amber-700'}`}>
              {isActive ? 'SESSION ACTIVE' : 'SESSION PAUSED'}
            </div>

            <div className={`text-[12vw] md:text-[8rem] font-black font-mono mb-12 tracking-tight transition-all duration-700 ${isActive ? 'text-slate-900 dark:text-white scale-100' : 'text-slate-300 dark:text-slate-700 scale-95'}`}>
              {formatTime(elapsedTime)}
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-6 w-full max-w-md">
              <button
                onClick={handlePauseResume}
                disabled={isSyncing}
                className={`w-full flex items-center justify-center gap-3 py-6 rounded-[2rem] font-bold text-lg transition-all shadow-xl active:scale-95 disabled:opacity-50 ${
                  isActive 
                    ? 'bg-amber-100 text-amber-700 hover:bg-amber-200' 
                    : 'bg-primary text-white hover:bg-blue-600 shadow-primary/30'
                }`}
              >
                {isSyncing ? <Loader2 className="w-6 h-6 animate-spin" /> : (isActive ? <Pause className="fill-current w-6 h-6" /> : <Play className="fill-current w-6 h-6" />)}
                {isActive ? 'PAUSE FOCUS' : 'RESUME FOCUS'}
              </button>
              
              <button
                onClick={handleFinishSession}
                disabled={isSyncing}
                className="w-full flex items-center justify-center gap-3 py-6 bg-slate-900 dark:bg-white text-white dark:text-slate-950 rounded-[2rem] font-bold text-lg hover:bg-red-600 hover:text-white dark:hover:bg-red-600 dark:hover:text-white transition-all shadow-xl active:scale-95 disabled:opacity-50"
              >
                <Square className="fill-current w-5 h-5" />
                FINISH SESSION
              </button>
            </div>
          </div>

          <div className="p-8 text-center bg-slate-50/50 dark:bg-slate-900/30">
            <p className="text-xs text-slate-400 flex items-center justify-center gap-2">
              <AlertCircle className="w-4 h-4 text-emerald-500" />
              Focus session automatically syncs to your account.
            </p>
          </div>
        </div>
      )}

      {/* REGULAR GRID VIEW */}
      <div className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">Focus Sessions</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">Manage your deep work and switch between focus goals.</p>
        </div>
        
        {activeSessionId && (
          <button 
            onClick={() => setShowFocusOverlay(true)}
            className="flex items-center gap-3 bg-primary/5 dark:bg-primary/10 border border-primary/20 p-3 rounded-2xl animate-in fade-in slide-in-from-right-4 duration-500 hover:bg-primary/10 transition-all shadow-sm"
          >
             <div className="p-2 bg-primary rounded-xl text-white">
               <Maximize2 className="w-5 h-5" />
             </div>
             <div className="text-left pr-4">
               <p className="text-[10px] font-bold text-primary uppercase tracking-widest">Active Focus</p>
               <p className="text-sm font-bold text-slate-900 dark:text-white">{selectedTaskData?.title}</p>
             </div>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        
        {/* Main Column: Task Selection */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-primary" />
              Your Tasks
            </h3>
            <span className="text-[10px] font-bold text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md uppercase tracking-wider">{tasks.length} AVAILABLE</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {tasks.map(task => {
              const unfinishedSession = unfinishedSessions.find(s => s.taskId === task.id);
              const isThisTaskActive = !!unfinishedSession;
              const isFullyActive = isThisTaskActive && (unfinishedSession.id === activeSessionId && isActive);
              
              return (
                <div 
                  key={task.id} 
                  className={`bg-white dark:bg-slate-950 border-2 rounded-3xl p-6 transition-all duration-500 shadow-sm relative overflow-hidden group ${
                    isFullyActive 
                      ? 'border-primary shadow-lg shadow-primary/10' 
                      : (isThisTaskActive ? 'border-primary/40 shadow-sm' : 'border-slate-100 dark:border-slate-800 hover:border-primary/40')
                  }`}
                >
                  <div className="flex justify-between items-start mb-6">
                    <div className={`p-3 rounded-2xl transition-colors ${isThisTaskActive ? 'bg-primary text-white' : 'bg-slate-50 dark:bg-slate-900 text-slate-400'}`}>
                      {isFullyActive ? <Timer className="w-6 h-6 animate-spin-slow" /> : <BookOpen className="w-6 h-6" />}
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{task.duration || 30}m Goal</span>
                      {isThisTaskActive && (
                        <span className={`flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${isFullyActive ? 'bg-primary/10 text-primary' : 'bg-amber-100 text-amber-700'}`}>
                          {isFullyActive ? 'ACTIVE' : 'PAUSED'}
                        </span>
                      )}
                    </div>
                  </div>

                  <h4 className={`text-xl font-bold mb-1 transition-colors ${isThisTaskActive ? 'text-primary' : 'text-slate-900 dark:text-white'}`}>
                    {task.title}
                  </h4>
                  <p className="text-sm text-slate-500 font-medium mb-8">
                    {task.subject}
                  </p>

                  {isThisTaskActive ? (
                    <button
                      onClick={isFullyActive ? handlePauseResume : () => handleStartSession(task)}
                      disabled={isSyncing}
                      className={`w-full py-4 rounded-2xl font-bold transition-all flex items-center justify-center gap-2 shadow-lg ${
                        isFullyActive 
                          ? 'bg-amber-100 text-amber-700 hover:bg-amber-200 shadow-amber-100' 
                          : 'bg-primary text-white hover:bg-blue-600 shadow-primary/20'
                      }`}
                    >
                      {isFullyActive ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                      {isFullyActive ? 'PAUSE FOCUS' : 'RESUME FOCUS'}
                    </button>
                  ) : (
                    <button
                      onClick={() => handleStartSession(task)}
                      disabled={isSyncing}
                      className="w-full py-4 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-300 hover:bg-primary hover:text-white border border-slate-100 dark:border-slate-800 font-bold rounded-2xl transition-all flex items-center justify-center gap-2 group-hover:scale-[1.02]"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      START NEW
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Sidebar: History */}
        <div className="space-y-8">
          {/* ONGOING SECTION */}
          <div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-4">
              <Timer className="w-5 h-5 text-primary" />
              Ongoing Focus
            </h3>
            <div className="space-y-3">
              {unfinishedSessions.length > 0 ? (
                unfinishedSessions.map(session => {
                  const isThisCurrent = session.id === activeSessionId;
                  const displayTime = isThisCurrent ? elapsedTime : session.elapsedSeconds;
                  const displayIsActive = isThisCurrent ? isActive : session.status === 'active';

                  return (
                    <button 
                      key={session.id} 
                      onClick={() => handleSwitchSession(session)}
                      disabled={isSyncing}
                      className={`w-full text-left p-5 rounded-2xl shadow-sm transition-all border-2 group/item ${
                        isThisCurrent 
                          ? 'bg-primary/5 dark:bg-primary/10 border-primary/20 animate-pulse' 
                          : 'bg-white dark:bg-slate-950 border-slate-100 dark:border-slate-800 hover:border-primary/40 hover:translate-x-1 cursor-pointer'
                      }`}
                    >
                      <div className="flex justify-between items-start mb-2">
                        <h5 className={`font-bold text-sm truncate max-w-[140px] ${isThisCurrent ? 'text-primary' : 'text-slate-900 dark:text-white group-hover/item:text-primary'}`}>{session.taskTitle}</h5>
                        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${displayIsActive ? 'bg-primary text-white' : 'bg-amber-100 text-amber-700'}`}>
                          {displayIsActive ? 'FOCUSED' : 'PAUSED'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>{session.subject}</span>
                        <span className={`font-mono font-bold ${isThisCurrent ? 'text-primary' : 'text-slate-600 dark:text-slate-400 group-hover/item:text-primary'}`}>{formatTime(displayTime || 0)}</span>
                      </div>
                    </button>
                  );
                })
              ) : (
                <p className="text-xs text-slate-400 italic py-2">No active sessions.</p>
              )}
            </div>
          </div>

          {/* HISTORY SECTION */}
          <div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-4">
              <History className="w-5 h-5 text-slate-400" />
              Recent History
            </h3>
            <div className="space-y-3">
              {history.length > 0 ? (
                history.map(session => (
                  <div key={session.id} className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl shadow-sm hover:translate-x-1 transition-all">
                    <div className="flex justify-between items-start mb-2">
                      <h5 className="font-bold text-sm text-slate-900 dark:text-white truncate max-w-[140px]">{session.taskTitle}</h5>
                      <span className="text-[10px] font-bold text-green-500 bg-green-50 dark:bg-green-500/10 px-2.5 py-1 rounded-full">{session.actualDuration}m</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>{session.subject}</span>
                      <span className="flex items-center gap-1 opacity-70">
                        <History className="w-3 h-3" />
                        {session.endedAt?.toDate().toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-10 opacity-50 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                  <p className="text-xs font-medium">No completions yet.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
