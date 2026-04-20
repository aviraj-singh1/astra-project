import { createContext, useContext, useEffect, useState } from 'react';
import { 
  signUpWithEmail, 
  loginWithEmail, 
  logoutUser, 
  observeAuthState 
} from '../services/firebase/authService';

import { createUserProfile, getUserProfile } from '../services/firebase/userService';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const [userProfile, setUserProfile] = useState(null);

  const refreshProfile = async (uid) => {
    const { data } = await getUserProfile(uid);
    setUserProfile(data);
  };

  useEffect(() => {
    const unsubscribe = observeAuthState(async (user) => {
      setCurrentUser(user);
      if (user) {
        await refreshProfile(user.uid);
      } else {
        setUserProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signup = async (email, password, name) => {
    const result = await signUpWithEmail(email, password);
    
    // If auth succeeds, create the Firestore document
    if (!result.error && result.user) {
      await createUserProfile(result.user, name);
    }
    
    return result;
  };

  const login = async (email, password) => {
    return await loginWithEmail(email, password);
  };

  const logout = async () => {
    return await logoutUser();
  };

  const value = {
    currentUser,
    userProfile,
    loading,
    signup,
    login,
    logout,
    refreshProfile: () => currentUser && refreshProfile(currentUser.uid),
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
