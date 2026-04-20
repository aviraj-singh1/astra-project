import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { createTask, getUserTasks, updateTaskStatus, deleteTask } from '../../services/firebase/taskService';
import { cleanupSessionsForTask } from '../../services/firebase/sessionService';
import { Loader2, Plus, CheckCircle2, Circle, Trash2, Clock, BookOpen, AlertCircle } from 'lucide-react';

export default function Planner() {
  const { currentUser } = useAuth();
  
  // Data States
  const [tasks, setTasks] = useState([]);
  const [loadingTasks, setLoadingTasks] = useState(true);
  
  // Form States
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [duration, setDuration] = useState('');
  
  // Action States
  const [formLoading, setFormLoading] = useState(false);
  const [error, setError] = useState('');

  // 1. Fetch tasks when component mounts or user changes
  const fetchTasks = async () => {
    if (!currentUser) return;
    setLoadingTasks(true);
    
    const { data, error } = await getUserTasks(currentUser.uid);
    if (!error) {
      setTasks(data);
    } else {
      setError(error);
    }
    setLoadingTasks(false);
  };

  useEffect(() => {
    fetchTasks();
  }, [currentUser]);

  // 2. Handle creating a new task
  const handleCreateTask = async (e) => {
    e.preventDefault();
    setError('');

    if (!title || !subject || !duration) {
      return setError("Please fill in all task fields.");
    }

    const parsedDuration = parseInt(duration);
    if (isNaN(parsedDuration) || parsedDuration <= 0) {
      return setError("Duration must be a positive number.");
    }

    setFormLoading(true);

    const taskData = {
      userId: currentUser.uid,
      title: title.trim(),
      subject: subject.trim(),
      duration: parsedDuration,
    };

    const { error: submitError } = await createTask(taskData);
    
    if (submitError) {
      setError(submitError);
    } else {
      // Clear form and refresh list
      setTitle('');
      setSubject('');
      setDuration('');
      await fetchTasks();
    }
    
    setFormLoading(false);
  };

  // 3. Handle marking a task as complete
  const handleCompleteTask = async (taskId) => {
    const { error: updateError } = await updateTaskStatus(taskId, "completed");
    if (!updateError) {
      // CLEANUP: Close any open focus sessions for this task
      await cleanupSessionsForTask(currentUser.uid, taskId);
      await fetchTasks(); // Refresh to show completed state
    } else {
      console.error(updateError);
    }
  };

  // 4. Handle deleting a task
  const handleDeleteTask = async (taskId) => {
    if (!window.confirm("Are you sure you want to delete this task?")) return;
    
    const { error: deleteError } = await deleteTask(taskId);
    if (!deleteError) {
      await fetchTasks();
    } else {
      console.error(deleteError);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      
      {/* Header Summary */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Study Planner</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1">Organize your assignments and track your daily progress.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Create Task Form */}
        <div className="lg:col-span-1">
          <div className="bg-white dark:bg-slate-950 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <Plus className="w-5 h-5 text-primary" />
              Add New Task
            </h2>

            {error && (
              <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-3 rounded-xl text-sm mb-4 border border-red-100 dark:border-red-900/30 flex gap-2 items-start">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <p>{error}</p>
              </div>
            )}

            <form onSubmit={handleCreateTask} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Task Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all text-sm"
                  placeholder="e.g., Read Chapter 4"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Subject</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all text-sm"
                  placeholder="e.g., Biology"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Est. Duration (minutes)</label>
                <input
                  type="number"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all text-sm"
                  placeholder="e.g., 45"
                  min="1"
                  required
                />
              </div>

              <button 
                type="submit" 
                disabled={formLoading}
                className="w-full bg-slate-900 hover:bg-slate-800 dark:bg-primary dark:hover:bg-blue-600 text-white font-medium flex items-center justify-center py-2.5 rounded-xl transition-colors disabled:opacity-70 mt-2 text-sm"
              >
                {formLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Create Task"}
              </button>
            </form>
          </div>
        </div>

        {/* Right Column: Task List */}
        <div className="lg:col-span-2">
          <div className="bg-white dark:bg-slate-950 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 min-h-[400px]">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-6">Your Tasks</h2>

            {loadingTasks ? (
              <div className="flex flex-col items-center justify-center h-48 text-slate-500">
                <Loader2 className="w-8 h-8 animate-spin mb-4 text-primary" />
                <p>Loading tasks...</p>
              </div>
            ) : tasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-slate-500 dark:text-slate-400 text-center px-4">
                <BookOpen className="w-12 h-12 mb-4 opacity-20" />
                <p>No tasks yet. Create your first study task to get started!</p>
              </div>
            ) : (
              <div className="space-y-3">
                {tasks.map(task => (
                  <div 
                    key={task.id} 
                    className={`p-4 rounded-xl border transition-all ${
                      task.status === 'completed' 
                        ? 'border-slate-100 bg-slate-50 dark:border-slate-800/50 dark:bg-slate-900/50 opacity-60' 
                        : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950 hover:border-primary/30'
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      {/* Status Toggle Button */}
                      <button 
                        onClick={() => task.status === 'pending' && handleCompleteTask(task.id)}
                        disabled={task.status === 'completed'}
                        className={`mt-0.5 shrink-0 transition-colors ${
                          task.status === 'completed' 
                            ? 'text-teal-500 cursor-default' 
                            : 'text-slate-300 hover:text-primary dark:text-slate-600 dark:hover:text-primary'
                        }`}
                        title={task.status === 'pending' ? "Mark as complete" : "Completed"}
                      >
                        {task.status === 'completed' ? <CheckCircle2 className="w-6 h-6" /> : <Circle className="w-6 h-6" />}
                      </button>

                      {/* Task Info */}
                      <div className="flex-1 min-w-0">
                        <h3 className={`font-medium truncate ${
                          task.status === 'completed' 
                            ? 'text-slate-500 line-through dark:text-slate-400' 
                            : 'text-slate-900 dark:text-white'
                        }`}>
                          {task.title}
                        </h3>
                        <div className="flex items-center gap-4 mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                          <span className="flex items-center gap-1.5">
                            <BookOpen className="w-4 h-4" />
                            {task.subject}
                          </span>
                          <span className="flex items-center gap-1.5">
                            <Clock className="w-4 h-4" />
                            {task.duration} min
                          </span>
                        </div>
                      </div>

                      {/* Delete Button */}
                      <button 
                        onClick={() => handleDeleteTask(task.id)}
                        className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors shrink-0"
                        title="Delete task"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
