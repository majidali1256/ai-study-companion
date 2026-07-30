"use client";

import React, { useState, useEffect } from "react";
import { 
  BookOpen, 
  Upload, 
  Search, 
  Sparkles, 
  Database, 
  Layers, 
  CheckCircle2, 
  FileText, 
  Clock, 
  BrainCircuit, 
  ChevronRight, 
  AlertCircle,
  Code,
  ListOrdered,
  RefreshCw,
  Zap,
  HelpCircle,
  BookMarked,
  Copy,
  Check
} from "lucide-react";

interface ChunkResult {
  score: number;
  chunk_id: string;
  text: string;
  document_name?: string;
  token_estimate?: number;
}

interface Module {
  module_number: number;
  module_title: string;
  estimated_minutes: number;
  key_concepts: string[];
  learning_objectives: string[];
  action_steps: string[];
  review_questions: string[];
}

interface Terminology {
  term: string;
  definition: string;
}

interface StudyPlan {
  title: string;
  target_topic: string;
  overview: string;
  estimated_total_hours: number;
  modules: Module[];
  key_terminology: Terminology[];
  checkpoint_tips: string[];
  retrieved_chunks_used?: number;
}

interface IngestStats {
  filename: string;
  total_characters: number;
  total_chunks: number;
  stored_vectors: number;
  collection_name: string;
}

export default function StudyCompanionDashboard() {
  const [apiUrl, setApiUrl] = useState<string>(
    process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8002"
  );

  // System State
  const [systemOnline, setSystemOnline] = useState<boolean>(false);
  const [qdrantCollection, setQdrantCollection] = useState<string>("study_companion_chunks");
  const [vectorCount, setVectorCount] = useState<number>(0);

  // Step 1: Ingestion
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isIngesting, setIsIngesting] = useState<boolean>(false);
  const [ingestStats, setIngestStats] = useState<IngestStats | null>(null);
  const [ingestError, setIngestError] = useState<string | null>(null);

  // Step 2: Retrieval
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [retrievedChunks, setRetrievedChunks] = useState<ChunkResult[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Step 3: Plan Generation
  const [isGeneratingPlan, setIsGeneratingPlan] = useState<boolean>(false);
  const [studyPlan, setStudyPlan] = useState<StudyPlan | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  
  // UI Tabs State
  const [activeTab, setActiveTab] = useState<"modules" | "terms" | "tips" | "json">("modules");
  const [copiedJson, setCopiedJson] = useState<boolean>(false);

  const checkHealth = () => {
    fetch(`${apiUrl}/api/health`)
      .then((res) => res.json())
      .then((data) => {
        if (data.status === "online") {
          setSystemOnline(true);
          if (data.qdrant_info) {
            setQdrantCollection(data.qdrant_info.collection_name || "study_companion_chunks");
            setVectorCount(data.qdrant_info.vectors_count || 0);
          }
        }
      })
      .catch(() => setSystemOnline(false));
  };

  useEffect(() => {
    checkHealth();
    const interval = setInterval(checkHealth, 10000);
    return () => clearInterval(interval);
  }, [apiUrl]);

  const handleFileUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;

    setIsIngesting(true);
    setIngestError(null);

    const formData = new FormData();
    formData.append("file", selectedFile);

    try {
      const res = await fetch(`${apiUrl}/api/ingest`, {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.detail || "Document ingestion failed.");
      }

      const data: IngestStats = await res.json();
      setIngestStats(data);
      setVectorCount(data.stored_vectors);
      setQdrantCollection(data.collection_name);
    } catch (err: any) {
      setIngestError(err.message || "An error occurred during ingestion.");
    } finally {
      setIsIngesting(false);
    }
  };

  const handleSearchRetrieval = async (queryText?: string) => {
    const q = queryText || searchQuery;
    if (!q.trim()) return;

    setIsSearching(true);
    setSearchError(null);

    try {
      const res = await fetch(`${apiUrl}/api/retrieve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q, limit: 4 }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.detail || "Retrieval search failed.");
      }

      const data = await res.json();
      setRetrievedChunks(data.chunks || []);
    } catch (err: any) {
      setSearchError(err.message || "Retrieval error.");
    } finally {
      setIsSearching(false);
    }
  };

  const handleGenerateStudyPlan = async () => {
    if (!searchQuery.trim()) return;

    setIsGeneratingPlan(true);
    setPlanError(null);

    try {
      const res = await fetch(`${apiUrl}/api/generate-plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: searchQuery, limit: 4 }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.detail || "Study plan generation failed.");
      }

      const planData: StudyPlan = await res.json();
      setStudyPlan(planData);
      setActiveTab("modules");
    } catch (err: any) {
      setPlanError(err.message || "Failed to generate study plan.");
    } finally {
      setIsGeneratingPlan(false);
    }
  };

  const copyJsonToClipboard = () => {
    if (!studyPlan) return;
    navigator.clipboard.writeText(JSON.stringify(studyPlan, null, 2));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2000);
  };

  const suggestedTopics = [
    "Neural Networks",
    "Linear Algebra",
    "Algorithms",
    "Computer Vision"
  ];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-body pb-20 relative overflow-hidden">
      
      {/* Decorative bg elements */}
      <div className="absolute top-[-100px] left-[-100px] w-96 h-96 bg-primary opacity-5 rounded-full blur-3xl -z-10 pointer-events-none" />
      <div className="absolute bottom-[-100px] right-[-100px] w-96 h-96 bg-secondary opacity-5 rounded-full blur-3xl -z-10 pointer-events-none" />

      {/* Navbar / Top Header */}
      <header className="border-b-4 border-border bg-white sticky top-0 z-50 px-6 py-4 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="w-14 h-14 rounded-xl bg-primary flex items-center justify-center shadow-md rotate-[-3deg] hover:rotate-0 transition-transform cursor-pointer border-b-4 border-foreground/20">
              <BookOpen className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-display font-extrabold text-foreground tracking-tight flex items-center gap-3">
                Study<span className="text-primary">Companion</span>
                <span className="text-sm font-body px-3 py-1 rounded-full bg-secondary/10 text-primary border-2 border-primary/20">
                  AI Mode
                </span>
              </h1>
            </div>
          </div>

          <div className="flex items-center space-x-3 text-sm font-bold">
            <div className="hidden sm:flex items-center space-x-2 px-4 py-2 rounded-xl bg-muted border-2 border-border">
              <Database className="w-4 h-4 text-accent" />
              <span className="text-foreground">{vectorCount} Vectors</span>
            </div>

            <div className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-white border-2 border-border shadow-sm">
              <span className={`w-3 h-3 rounded-full ${systemOnline ? "bg-accent animate-pulse" : "bg-destructive"}`}></span>
              <span className="text-foreground">{systemOnline ? "API Online" : "Offline"}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Layout */}
      <main className="max-w-7xl mx-auto px-6 pt-12 w-full grid grid-cols-1 lg:grid-cols-12 gap-10 flex-1">
        
        {/* Left Column (5 Cols): Ingestion & Vector Retrieval */}
        <div className="lg:col-span-5 space-y-8">
          
          {/* Step 1 Card: Document Ingestion */}
          <div className="card border-4 border-border relative overflow-hidden bg-white shadow-[8px_8px_0px_rgba(254,205,211,1)]">
            <div className="absolute top-0 left-0 w-full h-2 bg-secondary" />
            
            <div className="flex items-center gap-3 mb-6 mt-2">
              <div className="w-10 h-10 rounded-lg bg-secondary text-white text-xl font-display font-bold flex items-center justify-center rotate-[-5deg] shadow-sm">1</div>
              <h2 className="text-2xl font-display font-bold text-foreground">
                Add Knowledge
              </h2>
            </div>

            <form onSubmit={handleFileUpload} className="space-y-5">
              <div className="border-4 border-dashed border-border hover:border-secondary transition-all rounded-xl p-8 text-center cursor-pointer bg-muted relative group">
                <input
                  type="file"
                  accept=".pdf,.docx,.doc,.txt"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10"
                />
                <div className="w-16 h-16 rounded-full bg-white border-4 border-border flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform shadow-sm">
                  <Upload className="w-8 h-8 text-primary" />
                </div>
                <p className="text-lg font-bold text-foreground">
                  {selectedFile ? selectedFile.name : "Drop your syllabus here!"}
                </p>
                <p className="text-sm text-foreground/60 mt-2 font-medium">
                  We'll read it and index it into our smart database.
                </p>
              </div>

              <button
                type="submit"
                disabled={!selectedFile || isIngesting}
                className="btn-primary w-full text-lg flex items-center justify-center gap-2"
              >
                {isIngesting ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <Database className="w-5 h-5" />
                    Upload & Learn
                  </>
                )}
              </button>
            </form>

            {ingestError && (
              <div className="mt-4 p-4 rounded-xl bg-destructive/10 border-2 border-destructive text-destructive font-bold flex items-center gap-2">
                <AlertCircle className="w-5 h-5 shrink-0" />
                {ingestError}
              </div>
            )}

            {ingestStats && (
              <div className="mt-5 p-4 rounded-xl bg-white border-2 border-accent/30 space-y-3">
                <div className="flex items-center justify-between font-bold text-accent">
                  <span className="flex items-center gap-2"><CheckCircle2 className="w-5 h-5" /> Saved to Brain!</span>
                </div>
                <div className="grid grid-cols-3 gap-3 text-center text-sm">
                  <div className="p-3 rounded-xl bg-muted border-2 border-border">
                    <div className="font-bold text-foreground truncate">{ingestStats.filename}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-muted border-2 border-border">
                    <div className="font-bold text-primary">{ingestStats.total_chunks} Chunks</div>
                  </div>
                  <div className="p-3 rounded-xl bg-muted border-2 border-border">
                    <div className="font-bold text-accent">{ingestStats.stored_vectors} Vectors</div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Step 2 Card: Qdrant Vector Retrieval */}
          <div className="card border-4 border-border relative overflow-hidden bg-white shadow-[8px_8px_0px_rgba(254,205,211,1)]">
            <div className="absolute top-0 left-0 w-full h-2 bg-primary" />
            
            <div className="flex items-center gap-3 mb-6 mt-2">
              <div className="w-10 h-10 rounded-lg bg-primary text-white text-xl font-display font-bold flex items-center justify-center rotate-[5deg] shadow-sm">2</div>
              <h2 className="text-2xl font-display font-bold text-foreground">
                Search & Generate
              </h2>
            </div>

            <form onSubmit={(e) => { e.preventDefault(); handleSearchRetrieval(); }} className="space-y-4">
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="What do you want to study?"
                  className="input w-full pr-28 text-lg font-bold border-2"
                />
                <button
                  type="submit"
                  disabled={!searchQuery.trim() || isSearching}
                  className="absolute right-2 top-2 bottom-2 px-4 bg-accent hover:bg-accent/90 text-white rounded-lg transition-colors font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSearching ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  Find
                </button>
              </div>

              {/* Quick Topic Chips */}
              <div className="flex flex-wrap gap-2 pt-2">
                {suggestedTopics.map((topic, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => { setSearchQuery(topic); handleSearchRetrieval(topic); }}
                    className="px-3 py-1.5 rounded-full bg-secondary/10 hover:bg-secondary/20 text-primary border-2 border-secondary/30 font-bold transition-colors"
                  >
                    + {topic}
                  </button>
                ))}
              </div>
            </form>

            {searchError && (
              <div className="mt-4 p-4 rounded-xl bg-destructive/10 border-2 border-destructive text-destructive font-bold flex items-center gap-2">
                <AlertCircle className="w-5 h-5 shrink-0" />
                {searchError}
              </div>
            )}

            {/* Retrieved Vector Chunks Display */}
            {retrievedChunks.length > 0 && (
              <div className="mt-6 space-y-4">
                <div className="flex items-center justify-between font-bold">
                  <span className="text-foreground">Found in your notes:</span>
                  <span className="text-accent bg-accent/10 px-3 py-1 rounded-full border border-accent/20">
                    {retrievedChunks.length} items
                  </span>
                </div>

                <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2">
                  {retrievedChunks.map((chunk, idx) => (
                    <div key={idx} className="bg-muted rounded-xl p-4 border-2 border-border hover:border-primary transition-colors cursor-pointer space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono text-foreground/60 font-bold">{chunk.chunk_id.substring(0,8)}...</span>
                        <span className="text-accent font-extrabold bg-white px-2 py-1 rounded-full border-2 border-accent/20">
                          {(chunk.score * 100).toFixed(0)}% Match
                        </span>
                      </div>
                      <p className="text-foreground font-medium leading-snug line-clamp-3 text-sm">{chunk.text}</p>
                    </div>
                  ))}
                </div>

                <button
                  onClick={handleGenerateStudyPlan}
                  disabled={isGeneratingPlan}
                  className="btn-primary w-full text-lg flex items-center justify-center gap-2 mt-4"
                >
                  {isGeneratingPlan ? (
                    <>
                      <Sparkles className="w-5 h-5 animate-spin" />
                      Creating Plan...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-5 h-5" />
                      Create My Study Plan!
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Column (7 Cols): Interactive AI Study Plan Output */}
        <div className="lg:col-span-7">
          <div className="card border-4 border-border bg-white min-h-[700px] flex flex-col shadow-[12px_12px_0px_rgba(251,113,133,0.3)]">
            
            {/* Header & Tabs */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b-4 border-muted gap-4">
              <h2 className="text-2xl font-display font-extrabold text-foreground flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-accent/10 text-accent flex items-center justify-center">
                  <Sparkles className="w-6 h-6" />
                </div>
                Your Study Plan
              </h2>

              {studyPlan && (
                <div className="flex items-center gap-2 bg-muted p-1.5 rounded-xl border-2 border-border font-bold">
                  <button
                    onClick={() => setActiveTab("modules")}
                    className={`px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${
                      activeTab === "modules" ? "bg-primary text-white shadow-sm" : "text-foreground/70 hover:bg-white"
                    }`}
                  >
                    <ListOrdered className="w-4 h-4" /> Steps
                  </button>
                  <button
                    onClick={() => setActiveTab("terms")}
                    className={`px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${
                      activeTab === "terms" ? "bg-primary text-white shadow-sm" : "text-foreground/70 hover:bg-white"
                    }`}
                  >
                    <BookMarked className="w-4 h-4" /> Terms
                  </button>
                  <button
                    onClick={() => setActiveTab("tips")}
                    className={`px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${
                      activeTab === "tips" ? "bg-primary text-white shadow-sm" : "text-foreground/70 hover:bg-white"
                    }`}
                  >
                    <Zap className="w-4 h-4" /> Tips
                  </button>
                  <button
                    onClick={() => setActiveTab("json")}
                    className={`px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${
                      activeTab === "json" ? "bg-primary text-white shadow-sm" : "text-foreground/70 hover:bg-white"
                    }`}
                  >
                    <Code className="w-4 h-4" /> Raw
                  </button>
                </div>
              )}
            </div>

            {planError && (
              <div className="my-6 p-4 rounded-xl bg-destructive/10 border-2 border-destructive text-destructive font-bold flex items-center gap-2">
                <AlertCircle className="w-5 h-5 shrink-0" />
                {planError}
              </div>
            )}

            {!studyPlan && !isGeneratingPlan && (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
                <div className="w-24 h-24 rounded-3xl bg-muted border-4 border-border flex items-center justify-center mb-6 rotate-[-5deg]">
                  <Layers className="w-12 h-12 text-primary" />
                </div>
                <h3 className="text-2xl font-display font-bold text-foreground">Ready to Learn!</h3>
                <p className="text-lg text-foreground/60 max-w-md mt-2 font-medium">
                  Upload your notes, tell me what you want to study, and I'll create a step-by-step learning adventure for you.
                </p>
              </div>
            )}

            {isGeneratingPlan && (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
                <div className="w-24 h-24 rounded-3xl bg-secondary border-4 border-primary flex items-center justify-center mb-6 animate-pulse shadow-lg">
                  <Sparkles className="w-12 h-12 text-white animate-spin" />
                </div>
                <h3 className="text-2xl font-display font-bold text-foreground">Crafting Your Plan...</h3>
                <p className="text-lg text-foreground/60 max-w-md mt-2 font-medium">
                  Reading your notes and building a smart study guide.
                </p>
              </div>
            )}

            {studyPlan && (
              <div className="mt-8 flex-1 space-y-8">
                
                {/* Hero Summary Card */}
                <div className="p-6 rounded-2xl bg-primary border-4 border-foreground relative overflow-hidden text-white shadow-[6px_6px_0px_#881337]">
                  <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                    <span className="text-sm font-bold bg-white text-primary px-4 py-1.5 rounded-full border-2 border-foreground">
                      Goal: {studyPlan.target_topic}
                    </span>
                    <span className="text-sm font-bold flex items-center gap-2 bg-secondary text-white px-4 py-1.5 rounded-full border-2 border-foreground">
                      <Clock className="w-4 h-4" /> {studyPlan.estimated_total_hours} Hours
                    </span>
                  </div>
                  <h3 className="text-3xl font-display font-extrabold mb-3 leading-tight">{studyPlan.title}</h3>
                  <p className="text-lg font-medium opacity-90 leading-relaxed">{studyPlan.overview}</p>
                </div>

                {/* TAB 1: MODULES */}
                {activeTab === "modules" && (
                  <div className="space-y-6">
                    {studyPlan.modules.map((mod, idx) => (
                      <div key={idx} className="bg-white rounded-2xl p-6 border-4 border-border hover:border-accent transition-colors shadow-sm">
                        <div className="flex items-center justify-between pb-4 border-b-2 border-muted mb-4">
                          <h4 className="text-xl font-display font-bold text-foreground flex items-center gap-3">
                            <span className="w-10 h-10 rounded-xl bg-accent text-white text-lg font-extrabold flex items-center justify-center shadow-sm rotate-[-3deg]">
                              {mod.module_number}
                            </span>
                            {mod.module_title}
                          </h4>
                          <span className="text-sm font-bold bg-muted px-4 py-1.5 rounded-full border-2 border-border text-foreground">
                            {mod.estimated_minutes} mins
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          {/* Key Concepts */}
                          <div className="p-5 rounded-2xl bg-secondary/10 border-2 border-secondary/30">
                            <span className="text-sm font-bold uppercase tracking-wider text-secondary block mb-3">
                              Key Concepts
                            </span>
                            <ul className="space-y-2">
                              {mod.key_concepts.map((c, i) => (
                                <li key={i} className="text-foreground font-medium flex items-start gap-2">
                                  <ChevronRight className="w-5 h-5 text-secondary shrink-0" />
                                  <span>{c}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          {/* Action Steps */}
                          <div className="p-5 rounded-2xl bg-accent/10 border-2 border-accent/30">
                            <span className="text-sm font-bold uppercase tracking-wider text-accent block mb-3">
                              Action Steps
                            </span>
                            <ul className="space-y-2">
                              {mod.action_steps.map((a, i) => (
                                <li key={i} className="text-foreground font-medium flex items-start gap-2">
                                  <CheckCircle2 className="w-5 h-5 text-accent shrink-0" />
                                  <span>{a}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        {/* Review Questions */}
                        {mod.review_questions && mod.review_questions.length > 0 && (
                          <div className="mt-6 p-5 rounded-2xl bg-primary/10 border-2 border-primary/30">
                            <span className="text-sm font-bold uppercase tracking-wider text-primary flex items-center gap-2 mb-3">
                              <HelpCircle className="w-5 h-5" /> Quick Quiz
                            </span>
                            <ul className="space-y-2 list-disc pl-6 text-foreground font-medium text-base">
                              {mod.review_questions.map((q, i) => (
                                <li key={i}>{q}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* TAB 2: TERMINOLOGY */}
                {activeTab === "terms" && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {studyPlan.key_terminology && studyPlan.key_terminology.map((t, idx) => (
                      <div key={idx} className="bg-white rounded-2xl p-5 border-4 border-border hover:border-secondary transition-colors">
                        <div className="font-display font-bold text-secondary text-xl flex items-center gap-2 mb-2">
                          <BookMarked className="w-5 h-5" />
                          {t.term}
                        </div>
                        <p className="text-foreground font-medium leading-relaxed">{t.definition}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* TAB 3: CHECKPOINT TIPS */}
                {activeTab === "tips" && (
                  <div className="space-y-4">
                    {studyPlan.checkpoint_tips && studyPlan.checkpoint_tips.map((tip, idx) => (
                      <div key={idx} className="p-5 rounded-2xl bg-white border-4 border-border flex items-start gap-4">
                        <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center font-display font-bold shrink-0 shadow-sm rotate-[5deg]">
                          {idx + 1}
                        </div>
                        <p className="text-foreground font-medium text-lg pt-1 leading-relaxed">{tip}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* TAB 4: RAW JSON */}
                {activeTab === "json" && (
                  <div className="relative">
                    <button
                      onClick={copyJsonToClipboard}
                      className="absolute right-4 top-4 px-4 py-2 rounded-lg bg-white border-2 border-foreground hover:bg-muted text-foreground font-bold flex items-center gap-2 transition-colors z-10 cursor-pointer shadow-sm"
                    >
                      {copiedJson ? (
                        <>
                          <Check className="w-4 h-4 text-accent" /> Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" /> Copy Code
                        </>
                      )}
                    </button>
                    <pre className="bg-foreground p-6 rounded-2xl font-mono text-sm text-white overflow-x-auto border-4 border-border max-h-[500px] leading-relaxed">
                      {JSON.stringify(studyPlan, null, 2)}
                    </pre>
                  </div>
                )}

              </div>
            )}
          </div>
        </div>

      </main>
    </div>
  );
}
