import { doc, setDoc, getDoc, serverTimestamp } from "firebase/firestore";
import { db } from "./config";

/**
 * Creates a new user profile document in the "users" collection.
 * 
 * @param {Object} user - The Firebase user object returned from authentication
 * @param {string} name - The full name of the user
 * @returns {Object} result - Details of success or failure
 */
export const createUserProfile = async (user, name) => {
  if (!user) return { error: "No user provided" };

  try {
    const userRef = doc(db, "users", user.uid);
    const userSnap = await getDoc(userRef);

    // Prevent overwriting if the user document somehow already exists
    if (!userSnap.exists()) {
      await setDoc(userRef, {
        name: name,
        email: user.email,
        createdAt: serverTimestamp(),
        onboardingComplete: false
      });
    }

    return { error: null };
  } catch (error) {
    console.error("Error creating user profile:", error);
    return { error: error.message };
  }
};

/**
 * Retrieves a user profile document from the "users" collection.
 * 
 * @param {string} userId - The Firebase Auth UID
 * @returns {Object} result - Contains the user data or an error
 */
export const getUserProfile = async (userId) => {
  if (!userId) return { data: null, error: "No userId provided" };

  try {
    const userRef = doc(db, "users", userId);
    const userSnap = await getDoc(userRef);

    if (userSnap.exists()) {
      return { data: userSnap.data(), error: null };
    } else {
      return { data: null, error: "User profile does not exist" };
    }
  } catch (error) {
    console.error("Error fetching user profile:", error);
    return { data: null, error: error.message };
  }
};

/**
 * Updates the user profile with onboarding data.
 * 
 * @param {string} userId - The Firebase Auth UID
 * @param {Object} data - The onboarding data (studyGoal, dailyHours)
 * @returns {Object} result - Details of success or failure
 */
export const updateOnboarding = async (userId, data) => {
  if (!userId) return { error: "No userId provided" };

  try {
    const userRef = doc(db, "users", userId);
    await setDoc(userRef, {
      onboardingComplete: true,
      ...data
    }, { merge: true });

    return { error: null };
  } catch (error) {
    console.error("Error updating onboarding data:", error);
    return { error: error.message };
  }
};
