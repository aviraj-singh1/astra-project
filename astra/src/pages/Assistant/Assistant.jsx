import { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { generateAssistantResponse } from '../../services/ai/aiService';
import { getUserTasks } from '../../services/firebase/taskService';
import { Send, Bot, Loader2, AlertCircle } from 'lucide-react';

export default function Assistant() {
  const { userProfile, currentUser } = useAuth();
  
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: `Hi ${userProfile?.name?.split(' ')[0] || 'there'}! I'm your Astra Study Assistant. What topic would you like to explore today?`
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [globalError, setGlobalError] = useState('');
  const [tasks, setTasks] = useState([]);

  // Fetch tasks from Firestore once so AI can use real planner data
  useEffect(() => {
    const fetchTasks = async () => {
      if (!currentUser) return;
      const { data } = await getUserTasks(currentUser.uid);
      if (data) setTasks(data);
    };
    fetchTasks();
  }, [currentUser?.uid]);

  // Auto-scroll to bottom of chat
  const messagesEndRef = useRef(null);
  
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    setGlobalError('');
    
    const trimmedMessage = inputValue.trim();
    if (!trimmedMessage) return;

    // Append User Message to local state
    const newMessages = [...messages, { role: 'user', content: trimmedMessage }];
    setMessages(newMessages);
    setInputValue('');
    setLoading(true);

    // Pass last 6 messages as conversation context (Gemini → Groq → Local)
    // Strict filter: role must exist and content must be a non-empty string
    const contextMessages = messages
      .filter(m => m.role && typeof m.content === 'string' && m.content.trim().length > 0)
      .slice(-6);

    // Call AI service (Gemini → Groq → Local fallback)
    const { data, error, provider } = await generateAssistantResponse(trimmedMessage, userProfile, contextMessages, tasks);
    console.log(`[Assistant] Final provider used: ${provider}`);

    if (data) {
      setMessages(prev => [...prev, { role: 'assistant', content: data, provider }]);
    } else {
      setGlobalError(error || "Something went wrong.");
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: "I'm temporarily unavailable. Please try again in a moment!",
        provider: 'local'
      }]);
    }

    setLoading(false);
  };

  return (
    <div className="max-w-4xl mx-auto flex flex-col h-[calc(100vh-120px)] max-h-[800px]">
      
      {/* Header */}
      <div className="mb-6 shrink-0">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Bot className="w-7 h-7 text-primary" />
          Study Assistant
        </h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1">
          Ask questions, simplify concepts, and overcome study blocks instantly.
        </p>
      </div>

      {/* Main Chat Interface */}
      <div className="flex-1 bg-white dark:bg-slate-950 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
        
        {/* Global Error Banner */}
        {globalError && (
          <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-3 text-sm border-b border-red-100 dark:border-red-900/30 flex gap-2 items-center shrink-0">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <p className="truncate">{globalError}</p>
          </div>
        )}

        {/* Chat History Container */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {messages.map((msg, index) => (
            <div 
              key={index} 
              className={`flex w-full ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {/* Profile Icon for Assistant */}
              {msg.role === 'assistant' && (
                <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-slate-800 flex items-center justify-center shrink-0 mr-3 mt-1 border border-slate-200 dark:border-slate-700">
                  <Bot className="w-5 h-5 text-primary" />
                </div>
              )}

              {/* Message Bubble */}
              <div 
                className={`max-w-[80%] rounded-2xl p-4 text-sm sm:text-base leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-primary text-white rounded-tr-sm shadow-md shadow-primary/20'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 rounded-tl-sm border border-slate-200 dark:border-slate-800'
                }`}
              >
                <p className="whitespace-pre-wrap font-sans">{msg.content}</p>
                {/* Subtle provider badge (assistant messages only) */}
                {msg.role === 'assistant' && msg.provider && (
                  <p className="text-xs mt-2 opacity-40 text-right">via {msg.provider}</p>
                )}
              </div>
            </div>
          ))}

          {/* Loading Indicator */}
          {loading && (
            <div className="flex justify-start w-full">
               <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-slate-800 flex items-center justify-center shrink-0 mr-3 mt-1 border border-slate-200 dark:border-slate-700">
                  <Bot className="w-5 h-5 text-primary" />
                </div>
              <div className="bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 rounded-2xl rounded-tl-sm p-4 border border-slate-200 dark:border-slate-800 flex items-center gap-2">
                <span className="flex gap-1">
                  <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                  <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                  <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce"></span>
                </span>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>

        {/* Input Form */}
        <div className="p-4 bg-white dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 shrink-0">
          <form 
            onSubmit={handleSendMessage}
            className="flex items-center gap-3 bg-slate-50 dark:bg-slate-900 p-2 rounded-2xl border border-slate-200 dark:border-slate-800 focus-within:ring-2 focus-within:ring-primary/50 transition-all"
          >
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              disabled={loading}
              placeholder="Ask a study question..."
              className="flex-1 bg-transparent px-3 py-2 text-slate-900 dark:text-white focus:outline-none placeholder:text-slate-400 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!inputValue.trim() || loading}
              className={`p-3 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                !inputValue.trim() || loading
                  ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                  : 'bg-primary hover:bg-blue-600 text-white shadow-sm'
              }`}
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
            </button>
          </form>
        </div>

      </div>
    </div>
  );
}
