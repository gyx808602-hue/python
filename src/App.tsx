import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  BookOpen, CheckCircle2, Circle, Menu, X, 
  MessageSquare, Send, Loader2, ChevronRight,
  Sparkles, Code2
} from 'lucide-react';
import { syllabus } from './data/syllabus';
import { generateLessonContent, askTutor } from './lib/gemini';

type Message = { role: 'user' | 'model'; text: string };

export default function App() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);
  const [completedTopics, setCompletedTopics] = useState<string[]>([]);
  const [lessonCache, setLessonCache] = useState<Record<string, string>>({});
  const [isGenerating, setIsGenerating] = useState(false);
  
  // Chat state
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatHistory, setChatHistory] = useState<Message[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatting, setIsChatting] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Load saved progress
  useEffect(() => {
    const savedCompleted = localStorage.getItem('python_completed_topics');
    const savedCache = localStorage.getItem('python_lesson_cache');
    if (savedCompleted) setCompletedTopics(JSON.parse(savedCompleted));
    if (savedCache) setLessonCache(JSON.parse(savedCache));
    
    // Set first topic active if none
    if (!activeTopicId) {
      setActiveTopicId(syllabus[0].topics[0].id);
    }
  }, []);

  // Save progress
  useEffect(() => {
    localStorage.setItem('python_completed_topics', JSON.stringify(completedTopics));
  }, [completedTopics]);

  useEffect(() => {
    localStorage.setItem('python_lesson_cache', JSON.stringify(lessonCache));
  }, [lessonCache]);

  // Scroll to bottom of chat
  useEffect(() => {
    if (isChatOpen) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatHistory, isChatOpen]);

  const activeTopic = syllabus.flatMap(p => p.topics).find(t => t.id === activeTopicId);
  const activePhase = syllabus.find(p => p.topics.some(t => t.id === activeTopicId));

  const handleTopicClick = async (topicId: string) => {
    setActiveTopicId(topicId);
    if (window.innerWidth < 1024) setIsSidebarOpen(false);
    
    // Reset chat for new topic
    setChatHistory([]);
    setIsChatOpen(false);

    if (!lessonCache[topicId]) {
      setIsGenerating(true);
      const topic = syllabus.flatMap(p => p.topics).find(t => t.id === topicId);
      const phase = syllabus.find(p => p.topics.some(t => t.id === topicId));
      
      if (topic && phase) {
        const content = await generateLessonContent(topic.title, phase.title);
        setLessonCache(prev => ({ ...prev, [topicId]: content }));
      }
      setIsGenerating(false);
    }
  };

  const toggleComplete = (topicId: string) => {
    setCompletedTopics(prev => 
      prev.includes(topicId) 
        ? prev.filter(id => id !== topicId)
        : [...prev, topicId]
    );
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !activeTopic) return;

    const newMsg: Message = { role: 'user', text: chatInput };
    const newHistory = [...chatHistory, newMsg];
    setChatHistory(newHistory);
    setChatInput('');
    setIsChatting(true);

    const response = await askTutor(activeTopic.title, newHistory);
    setChatHistory([...newHistory, { role: 'model', text: response }]);
    setIsChatting(false);
  };

  const calculateProgress = () => {
    const total = syllabus.reduce((acc, phase) => acc + phase.topics.length, 0);
    return Math.round((completedTopics.length / total) * 100);
  };

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden font-sans">
      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-20 lg:hidden"
            onClick={() => setIsSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.aside 
        initial={false}
        animate={{ x: isSidebarOpen ? 0 : '-100%' }}
        className="fixed lg:static inset-y-0 left-0 w-80 bg-white border-r border-gray-200 z-30 flex flex-col h-full shadow-xl lg:shadow-none transition-transform duration-300 ease-in-out"
      >
        <div className="p-6 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-blue-600 p-2 rounded-lg">
              <Code2 className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-xl font-bold text-gray-900">Python Master</h1>
          </div>
          <button onClick={() => setIsSidebarOpen(false)} className="p-2 lg:hidden text-gray-500 hover:bg-gray-100 rounded-md">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-gray-100 bg-gray-50/50">
          <div className="flex justify-between text-sm mb-2">
            <span className="font-medium text-gray-700">学习进度</span>
            <span className="text-blue-600 font-semibold">{calculateProgress()}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2.5 overflow-hidden">
            <div className="bg-blue-600 h-2.5 rounded-full transition-all duration-500" style={{ width: `${calculateProgress()}%` }}></div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {syllabus.map((phase) => (
            <div key={phase.id}>
              <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 px-2">
                {phase.title}
              </h2>
              <ul className="space-y-1">
                {phase.topics.map((topic) => {
                  const isActive = activeTopicId === topic.id;
                  const isCompleted = completedTopics.includes(topic.id);
                  return (
                    <li key={topic.id}>
                      <button
                        onClick={() => handleTopicClick(topic.id)}
                        className={`w-full text-left px-3 py-2.5 rounded-lg flex items-start gap-3 transition-colors ${
                          isActive 
                            ? 'bg-blue-50 text-blue-700' 
                            : 'text-gray-600 hover:bg-gray-100'
                        }`}
                      >
                        <div className="mt-0.5 flex-shrink-0">
                          {isCompleted ? (
                            <CheckCircle2 className={`w-5 h-5 ${isActive ? 'text-blue-600' : 'text-green-500'}`} />
                          ) : (
                            <Circle className={`w-5 h-5 ${isActive ? 'text-blue-600' : 'text-gray-300'}`} />
                          )}
                        </div>
                        <span className={`text-sm leading-relaxed ${isActive ? 'font-medium' : ''}`}>
                          {topic.title}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </motion.aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-full overflow-hidden relative">
        {/* Header */}
        <header className="bg-white border-b border-gray-200 h-16 flex items-center px-4 lg:px-8 shrink-0 sticky top-0 z-10">
          <button 
            onClick={() => setIsSidebarOpen(true)}
            className="p-2 mr-4 text-gray-500 hover:bg-gray-100 rounded-md lg:hidden"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center text-sm text-gray-500">
            <span className="hidden sm:inline">{activePhase?.title}</span>
            <ChevronRight className="w-4 h-4 mx-2 hidden sm:inline" />
            <span className="font-semibold text-gray-900 truncate max-w-[200px] sm:max-w-none">
              {activeTopic?.title}
            </span>
          </div>
        </header>

        {/* Lesson Content */}
        <div className="flex-1 overflow-y-auto bg-white">
          <div className="max-w-4xl mx-auto px-4 sm:px-8 py-8 sm:py-12">
            {isGenerating ? (
              <div className="flex flex-col items-center justify-center h-64 text-gray-500">
                <Loader2 className="w-10 h-10 animate-spin text-blue-600 mb-4" />
                <p className="text-lg font-medium text-gray-700">AI 正在为您生成专属课程...</p>
                <p className="text-sm mt-2 text-gray-400">这可能需要几秒钟时间</p>
              </div>
            ) : (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
              >
                <div className="markdown-body">
                  {activeTopicId && lessonCache[activeTopicId] ? (
                    <ReactMarkdown>{lessonCache[activeTopicId]}</ReactMarkdown>
                  ) : (
                    <div className="text-center py-20 text-gray-500">
                      <BookOpen className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                      <p>点击左侧目录开始学习</p>
                    </div>
                  )}
                </div>

                {activeTopicId && lessonCache[activeTopicId] && (
                  <div className="mt-16 pt-8 border-t border-gray-200 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <button
                      onClick={() => activeTopicId && toggleComplete(activeTopicId)}
                      className={`flex items-center gap-2 px-6 py-3 rounded-full font-medium transition-all ${
                        completedTopics.includes(activeTopicId)
                          ? 'bg-green-100 text-green-700 hover:bg-green-200'
                          : 'bg-blue-600 text-white hover:bg-blue-700 shadow-md hover:shadow-lg'
                      }`}
                    >
                      <CheckCircle2 className="w-5 h-5" />
                      {completedTopics.includes(activeTopicId) ? '已完成本节' : '标记为已完成'}
                    </button>
                    
                    <button
                      onClick={() => setIsChatOpen(true)}
                      className="flex items-center gap-2 px-6 py-3 rounded-full font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors"
                    >
                      <Sparkles className="w-5 h-5" />
                      有疑问？问问 AI 导师
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </div>
        </div>

        {/* AI Tutor Chat Panel */}
        <AnimatePresence>
          {isChatOpen && (
            <motion.div 
              initial={{ opacity: 0, y: '100%' }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="absolute bottom-0 right-0 w-full sm:w-[400px] h-[500px] max-h-[80vh] bg-white border-t sm:border-l border-gray-200 shadow-2xl flex flex-col z-40 sm:rounded-tl-2xl"
            >
              <div className="p-4 border-b border-gray-100 bg-indigo-600 text-white flex justify-between items-center sm:rounded-tl-2xl">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-indigo-200" />
                  <h3 className="font-medium">AI 编程导师</h3>
                </div>
                <button onClick={() => setIsChatOpen(false)} className="text-indigo-200 hover:text-white p-1 rounded-md hover:bg-indigo-700 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
                {chatHistory.length === 0 && (
                  <div className="text-center text-gray-500 mt-8">
                    <MessageSquare className="w-12 h-12 mx-auto mb-3 text-indigo-200" />
                    <p className="text-sm">关于 "{activeTopic?.title}" 有什么不懂的吗？<br/>随时问我！</p>
                  </div>
                )}
                {chatHistory.map((msg, idx) => (
                  <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                      msg.role === 'user' 
                        ? 'bg-indigo-600 text-white rounded-br-sm' 
                        : 'bg-white border border-gray-200 text-gray-800 rounded-bl-sm shadow-sm'
                    }`}>
                      {msg.role === 'model' ? (
                        <div className="markdown-body !text-sm prose-p:mb-2 prose-pre:p-2 prose-pre:mb-2">
                          <ReactMarkdown>{msg.text}</ReactMarkdown>
                        </div>
                      ) : (
                        msg.text
                      )}
                    </div>
                  </div>
                ))}
                {isChatting && (
                  <div className="flex justify-start">
                    <div className="bg-white border border-gray-200 rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm flex gap-1">
                      <motion.div animate={{ y: [0, -5, 0] }} transition={{ repeat: Infinity, duration: 0.6, delay: 0 }} className="w-2 h-2 bg-indigo-400 rounded-full" />
                      <motion.div animate={{ y: [0, -5, 0] }} transition={{ repeat: Infinity, duration: 0.6, delay: 0.2 }} className="w-2 h-2 bg-indigo-400 rounded-full" />
                      <motion.div animate={{ y: [0, -5, 0] }} transition={{ repeat: Infinity, duration: 0.6, delay: 0.4 }} className="w-2 h-2 bg-indigo-400 rounded-full" />
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              <form onSubmit={handleSendMessage} className="p-3 border-t border-gray-200 bg-white">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="输入你的问题..."
                    className="flex-1 bg-gray-100 border-transparent focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 rounded-full px-4 py-2 text-sm outline-none transition-all"
                    disabled={isChatting}
                  />
                  <button 
                    type="submit" 
                    disabled={!chatInput.trim() || isChatting}
                    className="bg-indigo-600 text-white p-2 rounded-full hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0"
                  >
                    <Send className="w-5 h-5" />
                  </button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
