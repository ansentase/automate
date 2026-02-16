
import React, { useState, useCallback, useRef } from 'react';
import { 
  AppStatus, 
  ProcessingState, 
  AudioBlock 
} from './types';
import { VOICES, DURATIONS } from './constants';
import { extractTextFromPdf } from './services/pdfService';
import { cleanScript, generateTTS, createWavContainer } from './services/geminiService';
import { segmentScript } from './services/audioProcessor';
import { 
  FileText, 
  Upload, 
  Play, 
  Download, 
  CheckCircle, 
  AlertCircle, 
  Clock, 
  Settings,
  ChevronRight,
  Loader2
} from 'lucide-react';

declare const JSZip: any;

const App: React.FC = () => {
  const [state, setState] = useState<ProcessingState>({
    status: AppStatus.IDLE,
    scriptText: '',
    blocks: [],
    selectedVoice: VOICES[0].id,
    selectedDuration: DURATIONS[1].id, // 1 min default
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setState(prev => ({ ...prev, status: AppStatus.CLEANING, error: undefined }));

    try {
      const rawText = await extractTextFromPdf(file);
      if (rawText.length < 50) {
        throw new Error("Script seems too short or empty. Please check the PDF content.");
      }
      const cleaned = await cleanScript(rawText);
      setState(prev => ({ 
        ...prev, 
        status: AppStatus.REVIEW, 
        scriptText: cleaned 
      }));
    } catch (err: any) {
      setState(prev => ({ 
        ...prev, 
        status: AppStatus.ERROR, 
        error: err.message || 'Failed to process PDF' 
      }));
    }
  };

  const startVoiceoverGeneration = async () => {
    const durationObj = DURATIONS.find(d => d.id === state.selectedDuration);
    const voiceObj = VOICES.find(v => v.id === state.selectedVoice);
    
    if (!durationObj || !voiceObj) return;

    const segments = segmentScript(state.scriptText, durationObj.seconds);
    const initialBlocks: AudioBlock[] = segments.map((text, i) => ({
      index: i + 1,
      text,
      status: 'pending',
      progress: 0
    }));

    setState(prev => ({ ...prev, status: AppStatus.GENERATING, blocks: initialBlocks }));

    // Sequentially process blocks
    for (let i = 0; i < initialBlocks.length; i++) {
      setState(prev => {
        const newBlocks = [...prev.blocks];
        newBlocks[i].status = 'processing';
        newBlocks[i].progress = 30; // Simulated start progress
        return { ...prev, blocks: newBlocks };
      });

      let retries = 0;
      let success = false;
      let audioData: Uint8Array | undefined;

      while (retries < 3 && !success) {
        try {
          audioData = await generateTTS(initialBlocks[i].text, voiceObj.geminiVoice);
          success = true;
        } catch (err) {
          console.error(`Attempt ${retries + 1} failed for block ${i + 1}`, err);
          retries++;
          await new Promise(r => setTimeout(r, 1000 * retries));
        }
      }

      setState(prev => {
        const newBlocks = [...prev.blocks];
        if (success && audioData) {
          newBlocks[i].status = 'completed';
          newBlocks[i].progress = 100;
          newBlocks[i].audioData = audioData;
        } else {
          newBlocks[i].status = 'failed';
          newBlocks[i].progress = 0;
        }
        return { ...prev, blocks: newBlocks };
      });
    }

    setState(prev => ({ ...prev, status: AppStatus.COMPLETED }));
  };

  const downloadAllAudio = async () => {
    const zip = new JSZip();
    const folder = zip.folder("voiceovers");

    state.blocks.forEach((block) => {
      if (block.audioData) {
        // Convert PCM to WAV for standard compatibility
        const wavBlob = createWavContainer(block.audioData);
        folder.file(`v${block.index}.wav`, wavBlob);
      }
    });

    const content = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(content);
    const link = document.createElement('a');
    link.href = url;
    link.download = `script-voiceover-bundle.zip`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const reset = () => {
    setState({
      status: AppStatus.IDLE,
      scriptText: '',
      blocks: [],
      selectedVoice: VOICES[0].id,
      selectedDuration: DURATIONS[1].id,
    });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="min-h-screen max-w-4xl mx-auto px-4 py-12 flex flex-col gap-8">
      {/* Header */}
      <header className="text-center space-y-4">
        <div className="inline-flex items-center justify-center p-3 bg-indigo-600 rounded-2xl text-white mb-2">
          <FileText size={32} />
        </div>
        <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight">
          ScriptCleaner & Voiceover
        </h1>
        <p className="text-lg text-slate-500 max-w-xl mx-auto">
          Turn messy YouTube scripts into clean text and professional AI-narrated audio segments ready for production.
        </p>
      </header>

      {/* Upload Section */}
      {state.status === AppStatus.IDLE && (
        <div className="bg-white border-2 border-dashed border-slate-200 rounded-3xl p-12 text-center transition-all hover:border-indigo-400">
          <Upload className="mx-auto h-12 w-12 text-slate-400 mb-4" />
          <h2 className="text-xl font-semibold mb-2">Upload your script PDF</h2>
          <p className="text-slate-500 mb-6">We'll strip out formatting, emojis, and junk.</p>
          <input 
            type="file" 
            accept=".pdf" 
            className="hidden" 
            id="pdf-upload"
            onChange={handleUpload}
            ref={fileInputRef}
          />
          <label 
            htmlFor="pdf-upload"
            className="bg-indigo-600 text-white px-8 py-3 rounded-full font-medium hover:bg-indigo-700 transition-colors cursor-pointer inline-block"
          >
            Select PDF File
          </label>
        </div>
      )}

      {/* Loading State */}
      {state.status === AppStatus.CLEANING && (
        <div className="bg-white rounded-3xl p-12 text-center shadow-sm border border-slate-100 flex flex-col items-center">
          <Loader2 className="h-10 w-10 text-indigo-600 animate-spin mb-4" />
          <p className="text-lg font-medium text-slate-700">Cleaning your script...</p>
          <p className="text-slate-500">Removing emojis, timestamps, and formatting junk.</p>
        </div>
      )}

      {/* Review & Configuration */}
      {(state.status === AppStatus.REVIEW || state.status === AppStatus.GENERATING || state.status === AppStatus.COMPLETED) && (
        <div className="space-y-6">
          {/* Controls Bar */}
          <div className="sticky top-4 z-10 bg-white/80 backdrop-blur-md border border-slate-200 p-4 rounded-2xl shadow-lg flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-4 items-center">
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                  <Clock size={12} /> Duration
                </label>
                <select 
                  className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
                  value={state.selectedDuration}
                  onChange={(e) => setState(prev => ({ ...prev, selectedDuration: e.target.value }))}
                  disabled={state.status !== AppStatus.REVIEW}
                >
                  {DURATIONS.map(d => (
                    <option key={d.id} value={d.id}>{d.label}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                  <Settings size={12} /> Voice Profile
                </label>
                <select 
                  className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
                  value={state.selectedVoice}
                  onChange={(e) => setState(prev => ({ ...prev, selectedVoice: e.target.value }))}
                  disabled={state.status !== AppStatus.REVIEW}
                >
                  {VOICES.map(v => (
                    <option key={v.id} value={v.id}>{v.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {state.status === AppStatus.REVIEW ? (
              <button 
                onClick={startVoiceoverGeneration}
                className="bg-indigo-600 text-white px-6 py-2 rounded-xl font-bold hover:bg-indigo-700 transition-all flex items-center gap-2"
              >
                Generate Voiceover <ChevronRight size={18} />
              </button>
            ) : state.status === AppStatus.COMPLETED ? (
              <div className="flex gap-2">
                <button 
                  onClick={downloadAllAudio}
                  className="bg-emerald-600 text-white px-6 py-2 rounded-xl font-bold hover:bg-emerald-700 transition-all flex items-center gap-2"
                >
                  <Download size={18} /> Download All (ZIP)
                </button>
                <button 
                  onClick={reset}
                  className="text-slate-500 px-4 py-2 hover:bg-slate-100 rounded-xl transition-all"
                >
                  New Script
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3 text-indigo-600 font-medium bg-indigo-50 px-4 py-2 rounded-xl">
                <Loader2 className="animate-spin" size={18} /> Processing...
              </div>
            )}
          </div>

          {/* Script Editor */}
          <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-6 py-3 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
              <h3 className="font-semibold text-slate-700">Cleaned Script Text</h3>
              <span className="text-xs text-slate-400 font-mono">
                {state.scriptText.split(/\s+/).length} words
              </span>
            </div>
            <textarea
              className="w-full h-[300px] p-6 text-slate-700 leading-relaxed focus:outline-none resize-none disabled:bg-slate-50 disabled:text-slate-400"
              value={state.scriptText}
              onChange={(e) => setState(prev => ({ ...prev, scriptText: e.target.value }))}
              placeholder="Your cleaned script will appear here..."
              disabled={state.status !== AppStatus.REVIEW}
            />
          </div>

          {/* Progress List */}
          {(state.status === AppStatus.GENERATING || state.status === AppStatus.COMPLETED) && (
            <div className="space-y-4">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                Voiceover Blocks <span className="bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full text-xs">{state.blocks.length}</span>
              </h3>
              <div className="grid gap-3">
                {state.blocks.map((block) => (
                  <div key={block.index} className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-4 shadow-sm transition-all">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${
                      block.status === 'completed' ? 'bg-emerald-100 text-emerald-600' :
                      block.status === 'processing' ? 'bg-indigo-100 text-indigo-600' : 'bg-slate-100 text-slate-400'
                    }`}>
                      {block.status === 'completed' ? <CheckCircle size={20} /> : block.index}
                    </div>
                    
                    <div className="flex-1 space-y-1.5 min-w-0">
                      <div className="flex justify-between items-center">
                        <p className="text-sm font-medium text-slate-700 truncate pr-4">
                          {block.text}
                        </p>
                        <span className="text-[10px] font-bold text-slate-400 uppercase whitespace-nowrap">
                          Block {block.index}
                        </span>
                      </div>
                      
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className={`h-full transition-all duration-500 ${
                            block.status === 'completed' ? 'bg-emerald-500' :
                            block.status === 'failed' ? 'bg-red-500' : 'bg-indigo-500'
                          }`}
                          style={{ width: `${block.progress}%` }}
                        />
                      </div>
                    </div>

                    {block.status === 'completed' && block.audioData && (
                      <button 
                        onClick={() => {
                          const blob = createWavContainer(block.audioData!);
                          const url = URL.createObjectURL(blob);
                          const audio = new Audio(url);
                          audio.play();
                        }}
                        className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                        title="Listen to preview"
                      >
                        <Play size={20} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Error Message */}
      {state.status === AppStatus.ERROR && (
        <div className="bg-red-50 border border-red-100 rounded-2xl p-6 flex items-start gap-4">
          <AlertCircle className="text-red-500 shrink-0" />
          <div className="space-y-2">
            <h3 className="font-bold text-red-800">Something went wrong</h3>
            <p className="text-red-600 text-sm">{state.error}</p>
            <button 
              onClick={reset}
              className="text-red-700 text-sm font-bold hover:underline"
            >
              Try another file
            </button>
          </div>
        </div>
      )}

      {/* Footer Info */}
      <footer className="mt-auto py-8 text-center text-slate-400 text-xs border-t border-slate-100">
        <p>© 2024 ScriptCleaner & Voiceover Engine • Powered by Gemini AI</p>
      </footer>
    </div>
  );
};

export default App;
