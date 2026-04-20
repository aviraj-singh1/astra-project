import { 
  collection, 
  addDoc, 
  query, 
  where, 
  getDocs, 
  doc, 
  updateDoc, 
  serverTimestamp,
  orderBy,
  limit,
  writeBatch
} from "firebase/firestore";
import { db } from "./config";
import { getTaskById } from "./taskService";

const SESSIONS_COLLECTION = "sessions";

/**
 * Creates a new study session
 */
export const createSession = async (sessionData) => {
  try {
    const docRef = await addDoc(collection(db, SESSIONS_COLLECTION), {
      ...sessionData,
      status: "active",
      elapsedSeconds: 0,
      actualDuration: 0,
      completed: false,
      startedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      endedAt: null
    });
    return { data: { id: docRef.id, ...sessionData, status: "active", elapsedSeconds: 0 }, error: null };
  } catch (error) {
    console.error("Error creating session:", error);
    return { data: null, error: error.message };
  }
};

/**
 * Cleanup ALL sessions for a specific task (Finalizes them)
 */
export const cleanupSessionsForTask = async (userId, taskId) => {
  if (!userId || !taskId) return { error: "Missing parameters" };

  try {
    const q = query(
      collection(db, SESSIONS_COLLECTION),
      where("userId", "==", userId),
      where("taskId", "==", taskId),
      where("completed", "==", false)
    );
    
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) return { error: null };

    const batch = writeBatch(db);
    querySnapshot.docs.forEach((sessionDoc) => {
      batch.update(sessionDoc.ref, {
        status: "cleaned",
        completed: true,
        updatedAt: serverTimestamp(),
        endedAt: serverTimestamp()
      });
    });

    await batch.commit();
    return { error: null };
  } catch (error) {
    console.error("Error cleaning up task sessions:", error);
    return { error: error.message };
  }
};

/**
 * Fetches the most recent active or paused session for a user.
 * CROSS-CHECKS TASK STATUS TO PREVENT GHOST SESSIONS.
 */
export const getCurrentSession = async (userId) => {
  if (!userId) return { data: null, error: "No user ID provided" };

  try {
    const q = query(
      collection(db, SESSIONS_COLLECTION),
      where("userId", "==", userId),
      where("completed", "==", false),
      limit(20) 
    );
    
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) return { data: null, error: null };

    // Filter statuses locally
    const sessions = querySnapshot.docs
      .map(doc => ({ id: doc.id, ...doc.data() }))
      .filter(s => s.status === "active" || s.status === "paused")
      .sort((a, b) => {
        const timeA = a.updatedAt?.toMillis() || a.startedAt?.toMillis() || 0;
        const timeB = b.updatedAt?.toMillis() || b.startedAt?.toMillis() || 0;
        return timeB - timeA;
      });

    if (sessions.length === 0) return { data: null, error: null };

    const session = sessions[0];

    // SAFETY CHECK: Verify if the associated task is actually still pending
    // This kills the "ghost Vectors" bug if a task was finished but a zombie session remains.
    const { data: task } = await getTaskById(session.taskId);
    if (task && task.status === 'completed') {
       console.log("[sessionService] Found a zombie session for a completed task. Cleaning up...");
       await cleanupSessionsForTask(userId, session.taskId);
       return { data: null, error: null };
    }

    return { data: session, error: null };
  } catch (error) {
    console.error("Error fetching current session:", error);
    return { data: null, error: error.message };
  }
};

/**
 * Fetches ALL unfinished sessions for a user (Active or Paused)
 */
export const getUnfinishedSessions = async (userId) => {
  if (!userId) return { data: [], error: "No user ID provided" };

  try {
    const q = query(
      collection(db, SESSIONS_COLLECTION),
      where("userId", "==", userId),
      where("completed", "==", false),
      limit(20) 
    );
    
    const querySnapshot = await getDocs(q);
    const sessions = querySnapshot.docs
      .map(doc => ({ id: doc.id, ...doc.data() }))
      .filter(s => s.status === "active" || s.status === "paused")
      .sort((a, b) => {
        const timeA = a.updatedAt?.toMillis() || a.startedAt?.toMillis() || 0;
        const timeB = b.updatedAt?.toMillis() || b.startedAt?.toMillis() || 0;
        return timeB - timeA;
      });

    return { data: sessions, error: null };
  } catch (error) {
    console.error("Error fetching unfinished sessions:", error);
    return { data: [], error: error.message };
  }
};

/**
 * Fetches session history (completed ones)
 */
export const getUserSessions = async (userId) => {
  if (!userId) return { data: [], error: "No user ID provided" };

  try {
    const q = query(
      collection(db, SESSIONS_COLLECTION),
      where("userId", "==", userId),
      where("completed", "==", true),
      limit(30)
    );
    
    const querySnapshot = await getDocs(q);
    const sessions = querySnapshot.docs
      .map(doc => {
        const data = doc.data();
        // Ignore cleaned sessions or unintentional clicks (under 10 seconds)
        if (data.status !== "completed" || (data.elapsedSeconds || 0) < 10) return null; 

        // Safe timestamp conversion helper
        const getTime = (ts) => ts?.toMillis ? ts.toMillis() : (ts?.seconds ? ts.seconds * 1000 : 0);
        
        return { 
          id: doc.id, 
          ...data,
          _sortTime: getTime(data.endedAt) || getTime(data.updatedAt) || getTime(data.startedAt) || Date.now()
        };
      })
      .filter(s => s !== null) // Remove filtered items
      .sort((a, b) => b._sortTime - a._sortTime);

    return { data: sessions, error: null };
  } catch (error) {
    console.error("Error fetching user sessions:", error);
    return { data: [], error: error.message };
  }
};

/**
 * General update for a session
 */
export const updateSession = async (sessionId, updates) => {
  if (!sessionId) return { error: "No session ID provided" };

  try {
    const sessionRef = doc(db, SESSIONS_COLLECTION, sessionId);
    await updateDoc(sessionRef, {
      ...updates,
      updatedAt: serverTimestamp()
    });
    return { error: null };
  } catch (error) {
    console.error("Error updating session:", error);
    return { error: error.message };
  }
};

/**
 * Finalizes a study session
 */
export const completeSession = async (sessionId, elapsedSeconds) => {
  if (!sessionId) return { error: "No session ID provided" };

  try {
    const actualDuration = Math.ceil(elapsedSeconds / 60);
    const sessionRef = doc(db, SESSIONS_COLLECTION, sessionId);
    await updateDoc(sessionRef, {
      status: "completed",
      elapsedSeconds,
      actualDuration,
      completed: true,
      updatedAt: serverTimestamp(),
      endedAt: serverTimestamp()
    });
    return { error: null };
  } catch (error) {
    console.error("Error completing session:", error);
    return { error: error.message };
  }
};
