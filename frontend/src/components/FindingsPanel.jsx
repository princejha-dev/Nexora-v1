import React, { useState, useEffect } from 'react';
import useStore from '../store/useStore';
import api from '../lib/api';
import { FileText, Loader2, RefreshCw, TriangleAlert, ShieldAlert, BadgeInfo } from 'lucide-react';
import MarkdownMessage from './MarkdownMessage';

export default function FindingsPanel() {
  const activeProject = useStore((state) => state.activeProject);
  const projectFindings = useStore((state) => state.projectFindings);
  const setProjectFindings = useStore((state) => state.setProjectFindings);
  const projectNarratives = useStore((state) => state.projectNarratives);
  const setProjectNarrative = useStore((state) => state.setProjectNarrative);

  const findings = activeProject ? (projectFindings[activeProject.id] || []) : [];
  const narrative = activeProject ? projectNarratives[activeProject.id] : null;

  const [loading, setLoading] = useState(false);
  const [generatingDraft, setGeneratingDraft] = useState(false);
  const [error, setError] = useState(null);
  const [isAnomaliesCollapsed, setIsAnomaliesCollapsed] = useState(false);

  useEffect(() => {
    if (activeProject) {
      fetchData();
    }
  }, [activeProject?.id, activeProject?.status]);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [findRes, projRes] = await Promise.all([
        api.get(`/api/projects/${activeProject.id}/findings`),
        api.get(`/api/projects/${activeProject.id}`)
      ]);
      setProjectFindings(activeProject.id, findRes.data);
      if (projRes.data?.story_draft) {
        setProjectNarrative(activeProject.id, projRes.data.story_draft);
      }
    } catch (err) {
      console.error(err);
      setError("Failed to load findings.");
    } finally {
      setLoading(false);
    }
  };

  const generateNarrative = async () => {
    setGeneratingDraft(true);
    try {
      const { data } = await api.post(`/api/agents/narrative/${activeProject.id}`);
      setProjectNarrative(activeProject.id, data.draft);
    } catch (err) {
      setError("Failed to generate narrative draft.");
    } finally {
      setGeneratingDraft(false);
    }
  };

  if (!activeProject) return null;

  return (
    <div className="flex flex-col lg:flex-row w-full h-full bg-[#0a0a0a] overflow-y-auto lg:overflow-hidden relative">
      {/* LEFT COL: RAW PATTERN FINDINGS LIST */}
      <div className={`
        ${isAnomaliesCollapsed ? 'lg:w-16' : 'w-full lg:w-[45%]'} 
        h-full lg:max-h-none max-h-[50vh] border-b lg:border-b-0 lg:border-r border-border flex flex-col transition-all duration-300 overflow-hidden shrink-0
      `}>
        <div className="p-5 border-b border-border bg-surface shrink-0 flex items-center justify-between">
          {!isAnomaliesCollapsed && (
            <h2 className="text-lg font-bold text-white flex items-center gap-2 truncate">
              <ShieldAlert size={20} className="text-red-400 shrink-0" /> <span>Detected Anomalies</span>
            </h2>
          )}
          <div className="flex items-center gap-2 ml-auto">
            {!isAnomaliesCollapsed && (
              <button onClick={fetchData} className="p-1.5 text-muted hover:text-white rounded-md bg-white/5 transition-colors">
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              </button>
            )}
            <button 
              onClick={() => setIsAnomaliesCollapsed(!isAnomaliesCollapsed)} 
              className="p-1.5 text-accent hover:text-white rounded-md bg-accent/10 transition-colors"
              title={isAnomaliesCollapsed ? "Expand Panel" : "Collapse Panel"}
            >
              <RefreshCw size={14} className={isAnomaliesCollapsed ? "" : "rotate-180"} />
            </button>
          </div>
        </div>
        
        {!isAnomaliesCollapsed && (
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {loading ? (
            <div className="text-muted flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> Loading findings...</div>
          ) : findings.length === 0 ? (
            <div className="text-center p-8 bg-surface border border-border rounded-xl text-muted">
              <BadgeInfo size={32} className="mx-auto mb-3 opacity-50" />
              <p>No suspicious patterns detected yet or the pipeline is still analyzing.</p>
            </div>
          ) : (
            findings.map(finding => {
              const entitiesList = finding.entities_involved || finding.evidence_links || [];
              return (
              <div key={finding.id} className="bg-surface border border-border rounded-xl p-4 transition-all hover:border-red-500/50">
                <div className="flex justify-between items-start mb-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wide bg-red-500/20 text-red-400 border border-red-500/30">
                    <TriangleAlert size={10} /> 
                    {finding.pattern_type || 'anomaly'}
                  </span>
                  <div className="flex items-center gap-2">
                    {finding.verified && (
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-green-500/20 text-green-400 border border-green-500/30">
                        Verified
                      </span>
                    )}
                    <span className="text-xs font-mono text-muted bg-black/40 px-2 py-1 rounded">
                      Score: {finding.suspicion_score}/10
                    </span>
                  </div>
                </div>
                {finding.title && (
                  <h3 className="text-white font-semibold text-sm leading-snug mb-1">{finding.title}</h3>
                )}
                <p className="text-gray-300 text-xs leading-relaxed">{finding.description}</p>
                {entitiesList.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-border border-dashed text-xs text-muted flex gap-2">
                    <span className="font-semibold text-gray-400 shrink-0">Entities Involved:</span>
                    <span className="truncate">{entitiesList.join(', ')}</span>
                  </div>
                )}
              </div>
              );
            })
          )}
        </div>
        )}
      </div>

      {/* RIGHT COL: JOURNALIST NARRATIVE DRAFT */}
      <div className="flex-1 h-full flex flex-col bg-[#050505]">
        <div className="p-5 border-b border-border bg-surface shrink-0 flex justify-between items-center">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <FileText size={20} className="text-accent" /> Journalist Draft
            </h2>
            <p className="text-xs text-muted mt-0.5">Synthesized article ready for editorial review</p>
          </div>
          <button 
            onClick={generateNarrative} 
            disabled={generatingDraft}
            className="flex items-center gap-2 bg-accent hover:bg-yellow-500 text-black px-4 py-2 rounded-lg text-sm font-semibold transition-all disabled:opacity-50 disabled:hover:bg-accent"
          >
            {generatingDraft ? <><Loader2 size={16} className="animate-spin"/> Summarizing...</> : narrative ? 'Regenerate Draft' : 'Generate Draft'}
          </button>
        </div>

        <div className="flex-1 p-5 md:p-8 overflow-y-auto font-serif text-base md:text-lg leading-relaxed text-gray-200">
          {error && <div className="p-4 bg-red-500/10 text-red-400 rounded-lg border border-red-500/30 mb-6 text-sm">{error}</div>}
          
          {generatingDraft ? (
             <div className="h-full flex flex-col items-center justify-center text-muted font-sans space-y-4 py-10">
                <div className="relative">
                  <div className="w-16 h-16 border-4 border-accent/20 rounded-full"></div>
                  <div className="w-16 h-16 border-4 border-accent border-t-transparent rounded-full animate-spin absolute inset-0"></div>
                </div>
                <p className="text-sm text-center px-4">GPT-OSS 120B is analyzing findings and structuring the draft narrative...</p>
             </div>
          ) : narrative ? (
            <div className="max-w-none font-sans">
               <MarkdownMessage content={narrative} className="text-sm md:text-base" />
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-muted font-sans text-center max-w-sm mx-auto opacity-60 py-10">
              <FileText size={48} className="mb-4 text-accent drop-shadow-[0_0_15px_rgba(250,204,21,0.5)]" />
              <p className="text-sm">Click "Generate Draft" to compile all extracted evidence and anomalies into a structured investigative article.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
