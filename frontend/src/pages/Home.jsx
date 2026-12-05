import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import DemoGraph from '../components/DemoGraph';
import useAuth from '../hooks/useAuth';
import {
  Upload,
  Network,
  ShieldAlert,
  Cpu,
  BadgeCheck,
  FileText,
  MessageSquare,
  ArrowRight,
  Sparkles,
  Zap,
  Database,
  Layers,
} from 'lucide-react';

const AGENTS = [
  {
    title: 'Ingestion Agent',
    desc: 'Parses raw PDFs and TXTs, classifying document types, timelines, and jurisdictions with OpenAI GPT-OSS 120B.',
    icon: <Upload className="text-blue-400" size={22} />,
    iconBg: 'bg-blue-500/10 border-blue-500/20',
  },
  {
    title: 'Entity Agent',
    desc: 'Extracts People, Organizations, Financial accounts, and relationships—streaming nodes live to your knowledge graph.',
    icon: <Network className="text-accent" size={22} />,
    iconBg: 'bg-yellow-500/10 border-yellow-500/20',
  },
  {
    title: 'Pattern Agent',
    desc: 'Detects circular ownership, hidden intermediaries, shell companies, and suspicious transaction timing.',
    icon: <ShieldAlert className="text-red-400" size={22} />,
    iconBg: 'bg-red-500/10 border-red-500/20',
  },
  {
    title: 'Factcheck Agent',
    desc: 'Uses Semantic RAG and Gemini Embeddings to verify every finding against source document excerpts.',
    icon: <BadgeCheck className="text-green-400" size={22} />,
    iconBg: 'bg-green-500/10 border-green-500/20',
  },
  {
    title: 'Narrative Agent',
    desc: 'Synthesizes entities, verified findings, and source evidence into publication-ready investigative briefs.',
    icon: <FileText className="text-purple-400" size={22} />,
    iconBg: 'bg-purple-500/10 border-purple-500/20',
  },
  {
    title: 'Chat Agent',
    desc: 'Multi-turn conversational assistant enriched with both your knowledge graph and vector document search.',
    icon: <MessageSquare className="text-orange-400" size={22} />,
    iconBg: 'bg-orange-500/10 border-orange-500/20',
  },
];

export default function Home() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-background relative overflow-x-hidden selection:bg-accent/30 selection:text-white">
      <Navbar />

      {/* AMBIENT HERO BACKDROP */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[760px] z-0"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 75% 55% at 50% 0%, rgba(250, 204, 21, 0.11), transparent 70%), radial-gradient(rgba(148, 163, 184, 0.12) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 28px 28px',
        }}
      />

      <main className="relative z-10">
        {/* HERO SECTION */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 md:pt-16 pb-16 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* LEFT: VALUE PROP & CTAS */}
            <div className="lg:col-span-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-accent/10 border border-accent/25 text-accent text-xs font-semibold tracking-wide mb-6">
                <Sparkles size={13} className="shrink-0" />
                <span>Multi-Agent Investigation Engine · GPT-OSS 120B + RAG</span>
              </div>

              <h1 className="text-4xl sm:text-5xl xl:text-6xl font-extrabold tracking-tight text-white leading-[1.08] mb-6">
                Turn Raw Leaks Into{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-accent via-amber-300 to-orange-400">
                  Verified Knowledge Graphs.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-gray-400 max-w-2xl mx-auto lg:mx-0 mb-8 leading-relaxed">
                Upload PDFs or memos and watch six autonomous AI agents extract entities, map
                hidden corporate networks, flag financial anomalies, and fact-check every lead in
                real time.
              </p>

              {/* CTA BUTTONS */}
              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3.5 mb-10">
                <Link
                  to={user ? '/dashboard' : '/signup'}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 text-sm sm:text-base font-bold text-black bg-accent hover:bg-yellow-400 rounded-xl shadow-[0_0_28px_rgba(250,204,21,0.3)] transition-all hover:-translate-y-0.5"
                >
                  <span>{user ? 'Open Dashboard' : 'Start Free Investigation'}</span>
                  <ArrowRight size={17} />
                </Link>
                <a
                  href="#agents"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 text-sm sm:text-base font-semibold text-gray-200 bg-surface/80 hover:bg-white/10 border border-border hover:border-gray-600 rounded-xl transition-all"
                >
                  Explore 6-Agent Pipeline
                </a>
              </div>

              {/* METRICS / CAPABILITIES STRIP */}
              <div className="grid grid-cols-3 gap-3 max-w-lg mx-auto lg:mx-0 pt-6 border-t border-border/70">
                <div className="text-left">
                  <div className="flex items-center gap-1.5 text-white font-bold text-sm sm:text-base">
                    <Layers size={15} className="text-accent shrink-0" />
                    <span>6 Agents</span>
                  </div>
                  <p className="text-[11px] text-gray-500 mt-0.5">Sequential verification</p>
                </div>
                <div className="text-left">
                  <div className="flex items-center gap-1.5 text-white font-bold text-sm sm:text-base">
                    <Zap size={15} className="text-accent shrink-0" />
                    <span>Live SSE</span>
                  </div>
                  <p className="text-[11px] text-gray-500 mt-0.5">Real-time graph build</p>
                </div>
                <div className="text-left">
                  <div className="flex items-center gap-1.5 text-white font-bold text-sm sm:text-base">
                    <Database size={15} className="text-accent shrink-0" />
                    <span>pgvector</span>
                  </div>
                  <p className="text-[11px] text-gray-500 mt-0.5">768-dim grounded RAG</p>
                </div>
              </div>
            </div>

            {/* RIGHT: LIVE INTERACTIVE GRAPH FRAME */}
            <div className="lg:col-span-6">
              <div className="relative group">
                <div className="absolute -inset-1 bg-gradient-to-tr from-accent/25 via-blue-500/15 to-orange-500/20 rounded-3xl blur-lg opacity-45 group-hover:opacity-70 transition duration-500" />
                <div className="relative rounded-2xl border border-gray-800 bg-surface/95 shadow-2xl overflow-hidden">
                  {/* Mock Investigation Window Topbar */}
                  <div className="flex items-center justify-between px-4 py-2.5 bg-black/50 border-b border-gray-800/90">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-red-500/75" />
                      <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/75" />
                      <span className="w-2.5 h-2.5 rounded-full bg-green-500/75" />
                      <span className="ml-2 text-[11px] font-mono text-gray-400 truncate">
                        case://offshore-shell-network
                      </span>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-accent/15 text-accent border border-accent/25">
                      8 Entities · 9 Links
                    </span>
                  </div>

                  {/* Graph Canvas */}
                  <div className="h-[360px] sm:h-[420px] lg:h-[460px] w-full">
                    <DemoGraph />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* AGENT GRID */}
        <section id="agents" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-t border-border/60">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-5xl font-bold text-white mb-4">
              A Specialized 6-Agent Pipeline
            </h2>
            <p className="text-gray-400 text-base md:text-lg max-w-2xl mx-auto">
              Each document undergoes structured multi-stage analysis across six autonomous agents,
              with live telemetry streamed directly to your workspace.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {AGENTS.map((agent, i) => (
              <div
                key={i}
                className="group bg-surface/55 backdrop-blur-sm border border-border rounded-2xl p-7 hover:border-accent/45 transition-all hover:shadow-2xl hover:shadow-accent/5"
              >
                <div
                  className={`w-12 h-12 rounded-xl border flex items-center justify-center mb-5 group-hover:scale-105 transition-transform ${agent.iconBg}`}
                >
                  {agent.icon}
                </div>
                <h3 className="text-lg font-bold text-white mb-2.5">{agent.title}</h3>
                <p className="text-sm text-gray-400 leading-relaxed">{agent.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-10 text-center text-muted text-sm">
        <div className="flex items-center justify-center gap-2 mb-2">
          <Cpu size={18} className="text-accent" />
          <span className="font-semibold text-white">Nexora AI</span>
        </div>
        <p>Built with FastAPI, LangChain, Groq, Gemini Embeddings, React, and Supabase.</p>
      </footer>
    </div>
  );
}
