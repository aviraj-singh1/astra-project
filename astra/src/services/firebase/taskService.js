import { 
  collection, 
  addDoc, 
  query, 
  where, 
  getDocs, 
  doc, 
  getDoc,
  updateDoc, 
  deleteDoc, 
  serverTimestamp,
  orderBy
} from "firebase/firestore";
import { db } from "./config";

const TASKS_COLLECTION = "tasks";

/**
 * Creates a new study task for the user
 * 
 * @param {Object} taskData - Contains userId, title, subject, duration
 * @returns {Object} result - Details of success or failure with the new task ID
 */
export const createTask = async (taskData) => {
  try {
    const docRef = await addDoc(collection(db, TASKS_COLLECTION), {
      ...taskData,
      status: "pending",
      createdAt: serverTimestamp()
    });
    return { data: docRef.id, error: null };
  } catch (error) {
    console.error("Error creating task:", error);
    return { data: null, error: error.message };
  }
};

/**
 * Fetches all tasks strictly belonging to a specific user
 * 
 * @param {string} userId - The Firebase Auth UID
 * @returns {Object} result - Contains array of tasks or an error
 */
export const getUserTasks = async (userId) => {
  if (!userId) return { data: [], error: "No user ID provided" };

  try {
    const q = query(
      collection(db, TASKS_COLLECTION), 
      where("userId", "==", userId)
      // Note: to use orderBy("createdAt", "desc") alongside where(), 
      // Firestore requires a composite index. We will sort locally to keep it simple and beginner-friendly without forcing the user to build Firebase indexes yet.
    );
    
    const querySnapshot = await getDocs(q);
    const tasks = querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    // Sort locally by timestamp (newest first)
    tasks.sort((a, b) => {
      const timeA = a.createdAt?.toMillis() || 0;
      const timeB = b.createdAt?.toMillis() || 0;
      return timeB - timeA; // Descending
    });

    return { data: tasks, error: null };
  } catch (error) {
    console.error("Error fetching user tasks:", error);
    return { data: [], error: error.message };
  }
};

/**
 * Updates a task's status (e.g. from "pending" to "completed")
 * 
 * @param {string} taskId - The ID of the task document
 * @param {string} status - "pending" or "completed"
 * @returns {Object} result - Details of success or failure
 */
export const updateTaskStatus = async (taskId, status) => {
  if (!taskId) return { error: "No task ID provided" };

  try {
    const taskRef = doc(db, TASKS_COLLECTION, taskId);
    const updates = {
      status: status,
      updatedAt: serverTimestamp()
    };
    
    // Specifically track when a task was finished for streak logic
    if (status === 'completed') {
      updates.completedAt = serverTimestamp();
    }
    
    await updateDoc(taskRef, updates);
    return { error: null };
  } catch (error) {
    console.error("Error updating task:", error);
    return { error: error.message };
  }
};

/**
 * Deletes a task document entirely
 * 
 * @param {string} taskId - The ID of the task document
 * @returns {Object} result - Details of success or failure
 */
export const deleteTask = async (taskId) => {
  if (!taskId) return { error: "No task ID provided" };

  try {
    const taskRef = doc(db, TASKS_COLLECTION, taskId);
    await deleteDoc(taskRef);
    return { error: null };
  } catch (error) {
    console.error("Error deleting task:", error);
    return { error: error.message };
  }
};
/**
 * Fetches a single task by ID
 * 
 * @param {string} taskId - The ID of the task document
 * @returns {Object} result - Contains the task data or an error
 */
export const getTaskById = async (taskId) => {
  if (!taskId) return { data: null, error: "No task ID provided" };

  try {
    const taskRef = doc(db, TASKS_COLLECTION, taskId);
    const docSnap = await getDoc(taskRef); 
    
    if (docSnap.exists()) {
      return { data: { id: docSnap.id, ...docSnap.data() }, error: null };
    } else {
      return { data: null, error: "Task not found" };
    }
  } catch (error) {
    console.error("Error fetching task:", error);
    return { data: null, error: error.message };
  }
};
