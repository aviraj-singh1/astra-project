import { getUserSessions, getUnfinishedSessions } from "./sessionService";
import { getUserTasks } from "./taskService";

/**
 * Calculates study analytics based on session data
 * Includes both completed and ALL unfinished sessions
 */
export const fetchUserAnalytics = async (userId) => {
  if (!userId) return { data: null, error: "No user ID" };

  try {
    const [historyRes, unfinishedRes, tasksRes] = await Promise.all([
      getUserSessions(userId),
      getUnfinishedSessions(userId),
      getUserTasks(userId)
    ]);

    if (historyRes.error) throw new Error(historyRes.error);

    const historySessions = historyRes.data || [];
    const unfinishedSessions = unfinishedRes.data || [];

    // 1. Initial State from History
    let totalMinutes = historySessions.reduce((acc, curr) => acc + (curr.actualDuration || 0), 0);
    const completedSessions = historySessions.length;
    
    // Count tasks completed in Planner
    const completedTasks = tasksRes.data ? tasksRes.data.filter(t => t.status === 'completed').length : 0;
    
    const subjectMap = {};

    // Map completed sessions
    historySessions.forEach(s => {
      const sub = s.subject || 'Other';
      subjectMap[sub] = (subjectMap[sub] || 0) + (s.actualDuration || 0);
    });

    // 2. Add time from ALL unfinished sessions (if > 60 seconds)
    unfinishedSessions.forEach(s => {
      if (s.elapsedSeconds >= 60) {
        const mins = Math.floor(s.elapsedSeconds / 60);
        totalMinutes += mins;
        
        const sub = s.subject || 'Other';
        subjectMap[sub] = (subjectMap[sub] || 0) + mins;
      }
    });

    if (totalMinutes === 0 && completedSessions === 0) {
      return {
        data: {
          totalMinutes: 0,
          completedSessions: 0,
          subjectWiseMinutes: [],
          currentStreak: 0,
          topSubject: 'None'
        },
        error: null
      };
    }

    const subjectWiseMinutes = Object.entries(subjectMap).map(([name, value]) => ({
      name,
      value
    })).sort((a, b) => b.value - a.value);

    const topSubject = subjectWiseMinutes.length > 0 ? subjectWiseMinutes[0].name : 'None';

    // 3. Streak Logic (Now based on Task Completion dates)
    const currentStreak = calculateStreak(tasksRes.data || []);

    return {
      data: {
        totalMinutes,
        completedSessions,
        completedTasks,
        subjectWiseMinutes,
        currentStreak,
        topSubject
      },
      error: null
    };
  } catch (err) {
    console.error("Analytics Error:", err);
    return { data: null, error: err.message };
  }
};

/**
 * Calculates current consecutive study days based on Task Completion
 */
function calculateStreak(tasks) {
  if (!tasks || tasks.length === 0) return 0;

  // 1. Get unique normalized "YYYY-MM-DD" timestamps for completed tasks
  const completionDates = tasks
    .filter(t => t.status === 'completed')
    .map(t => {
      // Use completedAt if available, fallback to updatedAt for old tasks
      const ts = t.completedAt || t.updatedAt || t.createdAt;
      if (!ts) return null;
      
      const d = ts.toDate ? ts.toDate() : new Date();
      return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    })
    .filter(t => t !== null);

  const uniqueSortedTimes = [...new Set(completionDates)].sort((a, b) => b - a);
  
  if (uniqueSortedTimes.length === 0) return 0;

  // 2. Define "Today" and "Yesterday" at midnight for reference
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterdayMidnight = todayMidnight - (24 * 60 * 60 * 1000);

  // 3. If no completion today AND no completion yesterday, streak is broken
  const latestCompletionTime = uniqueSortedTimes[0];
  if (latestCompletionTime < yesterdayMidnight) {
    return 0;
  }

  // 4. Count backwards
  let streak = 0;
  let expectedTime = latestCompletionTime;

  for (let i = 0; i < uniqueSortedTimes.length; i++) {
    // If the date matches our expectation, increment streak and look for the previous day
    if (uniqueSortedTimes[i] === expectedTime) {
      streak++;
      expectedTime -= (24 * 60 * 60 * 1000); 
    } else if (uniqueSortedTimes[i] > expectedTime) {
      // Skip duplicate dates within the same day (already handled by Set, but safe-guard)
      continue;
    } else {
      // Gap found
      break;
    }
  }

  return streak;
}
