import React, { useState, useRef, useEffect } from 'react';
import useStore from '../store/useStore';
import api from '../lib/api';
import { Send, User, Bot, Loader2, Copy, Check, Trash2, Sparkles } from 'lucide-react';
import MarkdownMessage from './MarkdownMessage';

const SUGGESTED_PROMPTS = [
  'Summarize the key entities and their roles',
  'Are there any suspicious patterns or red flags?',
  'List all financial figures or transactions found',
];

export default function ChatPanel() {
  const activeProject = useStore((state) => state.activeProject);
  const chatHistory = useStore((state) => state.chatHistory);
  const addChatMessage = useStore((state) => state.addChatMessage);
  const updateLastMessage = useStore((state) => state.updateLastMessage);
  const clearChatHistory = useStore((state) => state.clearChatHistory);
  
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState(null);
  const messagesEndRef = useRef(null);

  const messages = (activeProject && chatHistory[activeProject.id]) ? chatHistory[activeProject.id] : [];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  if (!activeProject) return null;

  const sendMessage = async (textToSend) => {
    const currentInput = textToSend.trim();
    if (!currentInput || !activeProject?.id || loading) return;

    const userMsg = { role: 'user', content: currentInput };
    addChatMessage(activeProject.id, userMsg);
    setInput('');
    setLoading(true);
    
    // Add empty assistant message to stream into
    const assistantMsg = { role: 'ai', content: '' };
    addChatMessage(activeProject.id, assistantMsg);
    
    // We'll track the concatenated text here so we can update the store
    let currentResponse = '';
    
    // Include recent chat history to support contextual follow-ups
    const recentHistory = messages
      .filter((m) => m.content && m.content.trim())
      .slice(-6)
      .map((m) => ({
        role: m.role,
        content: m.content
      }));

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${api.defaults.baseURL || 'http://localhost:8000'}/api/chat/${activeProject.id}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            message: currentInput,
            history: recentHistory
          })
        }
      );

      if (!response.ok || !response.body) {
        throw new Error(`HTTP ${response.status}`);
      }

      // Handle SSE streaming response
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      
      let firstChunkReceived = false;
      let buffer = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        
        if (!firstChunkReceived) {
          firstChunkReceived = true;
          setLoading(false);
        }
        
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop(); // Retain partial/incomplete event

        for (const event of events) {
          const lines = event.split('\n');
          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const rawData = line.substring(6);
              let tokenText = '';
              try {
                const parsed = JSON.parse(rawData);
                tokenText = parsed.content !== undefined ? parsed.content : rawData;
              } catch {
                tokenText = rawData;
              }

              if (tokenText === '[DONE]') break;
              currentResponse += tokenText;
              updateLastMessage(activeProject.id, currentResponse);
            }
          }
        }
      }
    } catch (err) {
      updateLastMessage(activeProject.id, 'Failed to get response. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSend = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleCopy = async (text, idx) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1500);
    } catch {}
  };

  return (
    <div className="flex flex-col h-full w-full min-w-0 bg-[#0a0a0a] overflow-hidden">
      {/* HEADER */}
      <div className="px-4 md:px-6 py-3.5 border-b border-border bg-surface shrink-0">
        <div className="w-full flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-base md:text-lg font-bold text-white flex items-center gap-2">
              <Sparkles size={17} className="text-accent shrink-0" />
              <span className="truncate">Investigation Assistant</span>
            </h2>
            <p className="text-xs text-muted mt-0.5 truncate">
              Graph-enriched RAG across entities, findings, and source documents.
            </p>
          </div>
          {messages.length > 0 && (
            <button
              onClick={() => clearChatHistory(activeProject.id)}
              title="Clear chat history"
              className="shrink-0 flex items-center gap-1.5 text-xs text-muted hover:text-red-400 px-2.5 py-1.5 rounded-lg hover:bg-white/5 border border-transparent hover:border-border transition-colors"
            >
              <Trash2 size={14} />
              <span className="hidden sm:inline">Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* MESSAGES */}
      <div className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-4 md:p-6">
        <div className="w-full space-y-5 min-w-0">
        {messages.length === 0 ? (
          <div className="min-h-[55vh] flex flex-col items-center justify-center text-center text-muted gap-3 px-4">
            <div className="w-14 h-14 rounded-2xl bg-surface border border-border flex items-center justify-center shadow-lg">
              <Bot size={28} className="text-accent" />
            </div>
            <div>
              <p className="text-white font-semibold text-sm">Investigation RAG Assistant</p>
              <p className="text-xs text-muted mt-1 max-w-md">
                Ask questions about entities, relationships, detected anomalies, or specific facts inside your uploaded files.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 mt-2 max-w-lg">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => sendMessage(prompt)}
                  className="text-xs px-3 py-2 rounded-xl bg-surface hover:bg-white/10 border border-border hover:border-accent/40 text-gray-300 hover:text-white transition-all"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, i) => {
            if (msg.role === 'ai' && !msg.content) return null;

            return (
              <div key={i} className={`flex gap-3 min-w-0 w-full ${msg.role === 'user' ? 'justify-end' : 'justify-start group'}`}>
                {msg.role === 'ai' && (
                  <div className="w-8 h-8 rounded-xl bg-surface border border-border flex items-center justify-center shrink-0 mt-0.5">
                    <Bot size={16} className="text-accent" />
                  </div>
                )}

                <div
                  className={`relative min-w-0 px-4 py-3 rounded-2xl max-w-[85%] overflow-hidden shadow-sm ${
                    msg.role === 'user'
                      ? 'bg-accent text-black font-medium text-sm leading-relaxed rounded-tr-sm'
                      : 'bg-surface/90 border border-border text-gray-200 rounded-tl-sm'
                  }`}
                >
                  {msg.role === 'ai' ? (
                    <>
                      <MarkdownMessage content={msg.content} className="text-sm min-w-0" />
                      <div className="flex justify-end mt-2 pt-1.5 border-t border-white/5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => handleCopy(msg.content, i)}
                          className="inline-flex items-center gap-1 text-[11px] text-gray-400 hover:text-white px-2 py-0.5 rounded hover:bg-white/5 transition-colors"
                          title="Copy response"
                        >
                          {copiedIdx === i ? (
                            <>
                              <Check size={12} className="text-green-400" />
                              <span className="text-green-400">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy size={12} />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="break-words whitespace-pre-wrap">{msg.content}</div>
                  )}
                </div>

                {msg.role === 'user' && (
                  <div className="w-8 h-8 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center shrink-0 mt-0.5">
                    <User size={16} className="text-white" />
                  </div>
                )}
              </div>
            );
          })
        )}
        
        {loading && (
          <div className="flex gap-4 justify-start">
            <div className="w-8 h-8 rounded-lg bg-surface border border-border flex items-center justify-center shrink-0">
              <Bot size={16} className="text-accent animate-pulse" />
            </div>
            <div className="px-5 py-3.5 rounded-2xl bg-surface border border-border text-muted flex items-center gap-2">
              <Loader2 size={16} className="animate-spin" /> Retrieving context...
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
        </div>
      </div>

      {/* INPUT */}
      <div className="p-4 md:px-6 border-t border-border bg-surface shrink-0">
        <form onSubmit={handleSend} className="relative flex items-center w-full">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="e.g., Explain the relationship between Offshore Holdings and Raj Mehta..."
            className="w-full min-w-0 bg-background border border-border rounded-xl pl-4 pr-12 py-3.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-accent/50 transition-all font-medium"
          />
          <button 
            type="submit" 
            disabled={loading || !input.trim()}
            className="absolute right-2 p-2 bg-accent/20 hover:bg-accent hover:text-black text-accent rounded-lg transition-all disabled:opacity-50 disabled:hover:bg-accent/20 disabled:hover:text-accent"
          >
            <Send size={18} />
          </button>
        </form>
      </div>
    </div>
  );
}
