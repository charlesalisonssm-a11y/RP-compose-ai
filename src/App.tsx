/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useCallback, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Upload, 
  Image as ImageIcon, 
  User, 
  Car, 
  Wine, 
  Sparkles, 
  X, 
  ArrowRight, 
  Loader2, 
  RefreshCw, 
  Download,
  Info,
  Layers,
  Palette,
  Camera,
  Shirt,
  Accessibility
} from 'lucide-react';
import { cn } from './lib/utils';
import { generateComposedImage, ImageInput } from './services/geminiService';
import { generateWithSpark } from './services/sparkService';

// --- Types ---

declare global {
  interface Window {
    aistudio?: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

type SubjectType = 'pessoa' | 'carro' | 'perfume' | 'produto' | 'animal' | 'arquitetura' | 'comida' | 'outro';

interface UploadState {
  subject: ImageInput | null;
  environment: ImageInput | null;
  style: ImageInput | null;
  pose: ImageInput | null;
  clothing: ImageInput | null;
}

// --- Components ---

const ImageUploader = ({ 
  label, 
  icon: Icon, 
  image, 
  onUpload, 
  onClear, 
  required = false,
  description
}: { 
  label: string; 
  icon: any; 
  image: ImageInput | null; 
  onUpload: (img: ImageInput) => void; 
  onClear: () => void;
  required?: boolean;
  description?: string;
}) => {
  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        onUpload({
          data: reader.result as string,
          mimeType: file.type
        });
      };
      reader.readAsDataURL(file);
    }
  }, [onUpload]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': [] as string[] },
    multiple: false
  } as any);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-mono uppercase tracking-widest text-zinc-500 flex items-center gap-2">
          <Icon size={14} className={required ? "text-neon-green" : ""} />
          {label} {required && <span className="text-neon-green">*</span>}
        </label>
        {image && (
          <button 
            onClick={onClear}
            className="text-zinc-500 hover:text-white transition-colors"
          >
            <X size={14} />
          </button>
        )}
      </div>
      
      <div 
        {...getRootProps()} 
        className={cn(
          "relative aspect-square rounded-xl border-2 border-dashed transition-all duration-300 cursor-pointer overflow-hidden group",
          image ? "border-neon-green/30" : "border-zinc-800 hover:border-neon-green/50",
          isDragActive && "border-neon-green bg-neon-green/5"
        )}
      >
        <input {...getInputProps()} />
        
        {image ? (
          <div className="relative w-full h-full">
            <img 
              src={image.data} 
              alt={label} 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <RefreshCw className="text-white" />
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-full p-4 text-center gap-3">
            <div className="p-3 rounded-full bg-zinc-900 group-hover:bg-neon-green/10 transition-colors">
              <Upload size={24} className="text-zinc-500 group-hover:text-neon-green transition-colors" />
            </div>
            <div>
              <p className="text-sm font-medium text-zinc-400 group-hover:text-zinc-200 transition-colors">
                {isDragActive ? "Solte aqui" : "Upload imagem"}
              </p>
              {description && <p className="text-[10px] text-zinc-600 mt-1">{description}</p>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default function App() {
  const [subjectType, setSubjectType] = useState<SubjectType>('pessoa');
  const [uploads, setUploads] = useState<UploadState>({
    subject: null,
    environment: null,
    style: null,
    pose: null,
    clothing: null
  });
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<"1:1" | "3:4" | "4:3" | "9:16" | "16:9">("1:1");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [provider, setProvider] = useState<'spark' | 'gemini'>('spark');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleUpload = (key: keyof UploadState) => (img: ImageInput) => {
    setUploads(prev => ({ ...prev, [key]: img }));
  };

  const handleClear = (key: keyof UploadState) => () => {
    setUploads(prev => ({ ...prev, [key]: null }));
  };

  const handleGenerate = async () => {
    if (!uploads.subject || !uploads.environment || !uploads.style) {
      setError("Por favor, preencha todos os campos obrigatórios.");
      return;
    }

    setIsGenerating(true);
    setStatusMessage(null);
    setError(null);
    setGeneratedImage(null);

    try {
      const params = {
        subjectType,
        subjectImage: uploads.subject,
        environmentImage: uploads.environment,
        styleImage: uploads.style,
        poseImage: uploads.pose || undefined,
        clothingImage: uploads.clothing || undefined,
        refinementPrompt: prompt,
        aspectRatio
      };
      const result = provider === 'spark'
        ? await generateWithSpark(params, setStatusMessage)
        : await generateComposedImage(params);
      setGeneratedImage(result);
    } catch (err: any) {
      console.error(err);
      const errorMessage = err.message || "";
      if (errorMessage.includes("429") || errorMessage.includes("RESOURCE_EXHAUSTED")) {
        setError("Limite de cota excedido. Por favor, aguarde um momento antes de tentar novamente ou verifique seu plano no Google AI Studio.");
      } else if (errorMessage.includes("403") || errorMessage.includes("PERMISSION_DENIED")) {
        setError("Erro de permissão. Verifique se sua chave de API tem acesso a este modelo.");
      } else {
        setError("Ocorreu um erro ao gerar a imagem. Verifique sua conexão e chave de API.");
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const subjects: { value: SubjectType; label: string; icon: any }[] = [
    { value: 'pessoa', label: 'Pessoa', icon: User },
    { value: 'carro', label: 'Carro', icon: Car },
    { value: 'perfume', label: 'Perfume', icon: Wine },
    { value: 'produto', label: 'Produto', icon: Layers },
    { value: 'animal', label: 'Animal', icon: Accessibility },
    { value: 'arquitetura', label: 'Arquitetura', icon: Camera },
    { value: 'comida', label: 'Comida', icon: Palette },
    { value: 'outro', label: 'Outro', icon: Sparkles },
  ];

  const aspectRatios: { value: "1:1" | "3:4" | "4:3" | "9:16" | "16:9"; label: string; desc: string }[] = [
    { value: "1:1", label: "1:1", desc: "1080x1080" },
    { value: "3:4", label: "3:4", desc: "1080x1350" },
    { value: "9:16", label: "9:16", desc: "1080x1920" },
    { value: "16:9", label: "16:9", desc: "1920x1080" },
    { value: "4:3", label: "4:3", desc: "1440x1080" },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Sidebar / Controls */}
      <div className="w-full lg:w-[450px] lg:h-screen lg:overflow-y-auto border-r border-zinc-800 bg-zinc-900/20 p-6 space-y-8">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-neon-green rounded-lg flex items-center justify-center">
            <Layers className="text-black" size={24} />
          </div>
          <div>
            <h1 className="text-xl font-black tracking-tighter uppercase">Compose AI</h1>
            <p className="text-[10px] font-mono text-neon-green uppercase tracking-widest">Image Synthesis Engine</p>
          </div>
        </div>

        {/* Subject Selection */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-mono uppercase tracking-widest text-zinc-500">01. Selecione o Assunto</h2>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {subjects.map((s) => (
              <button
                key={s.value}
                onClick={() => setSubjectType(s.value)}
                className={cn(
                  "flex flex-col items-center justify-center p-3 rounded-xl border transition-all gap-2",
                  subjectType === s.value 
                    ? "border-neon-green bg-neon-green/10 text-neon-green" 
                    : "border-zinc-800 bg-zinc-900/40 text-zinc-500 hover:border-zinc-700 hover:text-zinc-300"
                )}
              >
                <s.icon size={20} />
                <span className="text-[10px] font-medium uppercase">{s.label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Uploads Grid */}
        <section className="space-y-4">
          <h2 className="text-xs font-mono uppercase tracking-widest text-zinc-500">02. Referências Visuais</h2>
          <div className="grid grid-cols-2 gap-4">
            <ImageUploader 
              label={subjectType === 'perfume' ? "Frasco" : "Assunto"} 
              icon={ImageIcon}
              image={uploads.subject}
              onUpload={handleUpload('subject')}
              onClear={handleClear('subject')}
              required
              description={subjectType === 'perfume' ? "O frasco do perfume" : "O objeto principal"}
            />
            <ImageUploader 
              label="Ambiente" 
              icon={Camera}
              image={uploads.environment}
              onUpload={handleUpload('environment')}
              onClear={handleClear('environment')}
              required
              description="Onde o assunto estará"
            />
            <ImageUploader 
              label="Estilo" 
              icon={Palette}
              image={uploads.style}
              onUpload={handleUpload('style')}
              onClear={handleClear('style')}
              required
              description="Mood, iluminação, arte"
            />
            
            {/* Conditional Uploads for Person */}
            {subjectType === 'pessoa' && (
              <>
                <ImageUploader 
                  label="Pose" 
                  icon={Accessibility}
                  image={uploads.pose}
                  onUpload={handleUpload('pose')}
                  onClear={handleClear('pose')}
                  description="Posição do corpo"
                />
                <ImageUploader 
                  label="Roupa" 
                  icon={Shirt}
                  image={uploads.clothing}
                  onUpload={handleUpload('clothing')}
                  onClear={handleClear('clothing')}
                  description="Vestuário desejado"
                />
              </>
            )}
          </div>
        </section>

        {/* Aspect Ratio Selection */}
        <section className="space-y-4">
          <h2 className="text-xs font-mono uppercase tracking-widest text-zinc-500">03. Dimensão da Saída</h2>
          <div className="grid grid-cols-5 gap-2">
            {aspectRatios.map((ar) => (
              <button
                key={ar.value}
                onClick={() => setAspectRatio(ar.value)}
                className={cn(
                  "flex flex-col items-center justify-center p-2 rounded-lg border transition-all gap-1",
                  aspectRatio === ar.value 
                    ? "border-neon-green bg-neon-green/10 text-neon-green" 
                    : "border-zinc-800 bg-zinc-900/40 text-zinc-500 hover:border-zinc-700 hover:text-zinc-300"
                )}
              >
                <span className="text-[10px] font-bold">{ar.label}</span>
                <span className="text-[8px] opacity-50">{ar.desc.split('x')[0]}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Prompt Refinement */}
        <section className="space-y-4">
          <h2 className="text-xs font-mono uppercase tracking-widest text-zinc-500">04. Refinamento (Opcional)</h2>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ex: Adicione luz volumétrica, torne as cores mais quentes..."
            className="w-full h-24 bg-zinc-900/50 border border-zinc-800 rounded-xl p-4 text-sm focus:outline-none focus:border-neon-green/50 transition-all resize-none"
          />
        </section>

        {/* Provider Selection */}
        <section className="space-y-4">
          <h2 className="text-xs font-mono uppercase tracking-widest text-zinc-500">05. Motor de Geracao</h2>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setProvider('spark')}
              className={cn(
                "p-3 rounded-xl border text-left transition-all",
                provider === 'spark'
                  ? "border-neon-green bg-neon-green/10 text-neon-green"
                  : "border-zinc-800 bg-zinc-900/40 text-zinc-500 hover:border-zinc-700"
              )}
            >
              <span className="block text-xs font-bold uppercase">Spark</span>
              <span className="block text-[10px] opacity-70 mt-1">Sem chave. Fila local processada pelo Spark.</span>
            </button>
            <button
              onClick={() => setProvider('gemini')}
              className={cn(
                "p-3 rounded-xl border text-left transition-all",
                provider === 'gemini'
                  ? "border-neon-green bg-neon-green/10 text-neon-green"
                  : "border-zinc-800 bg-zinc-900/40 text-zinc-500 hover:border-zinc-700"
              )}
            >
              <span className="block text-xs font-bold uppercase">Gemini</span>
              <span className="block text-[10px] opacity-70 mt-1">Usa sua chave GEMINI_API_KEY do ambiente.</span>
            </button>
          </div>
          {isGenerating && statusMessage && (
            <p className="text-xs text-zinc-400 text-center">{statusMessage}</p>
          )}
        </section>

        {/* Action Button */}
        <div className="pt-4">
          <button
            onClick={handleGenerate}
            disabled={isGenerating || !uploads.subject || !uploads.environment || !uploads.style}
            className={cn(
              "w-full py-4 rounded-xl font-bold uppercase tracking-widest flex items-center justify-center gap-3 transition-all",
              isGenerating 
                ? "bg-zinc-800 text-zinc-500 cursor-not-allowed" 
                : "bg-neon-green text-black hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-neon-green/20"
            )}
          >
            {isGenerating ? (
              <>
                <Loader2 size={20} className="animate-spin" />
                Sintetizando...
              </>
            ) : (
              <>
                Gerar Composição
                <ArrowRight size={20} />
              </>
            )}
          </button>
          
          {error && (
            <motion.p 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4 text-xs text-red-500 text-center font-medium"
            >
              {error}
            </motion.p>
          )}
        </div>
      </div>

      {/* Preview Area */}
      <div className="flex-1 bg-black flex flex-col items-center justify-center p-6 relative overflow-hidden">
        {/* Background Decoration */}
        <div className="absolute inset-0 opacity-10 pointer-events-none">
          <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_50%,#00FF00_0%,transparent_70%)] blur-[100px]" />
          <div className="grid grid-cols-12 h-full w-full">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="border-r border-white/10 h-full" />
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {generatedImage ? (
            <motion.div 
              key="result"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className={cn(
                "relative max-w-2xl w-full rounded-2xl overflow-hidden border border-white/10 shadow-2xl shadow-neon-green/10 group",
                aspectRatio === "1:1" && "aspect-square",
                aspectRatio === "3:4" && "aspect-[3/4]",
                aspectRatio === "4:3" && "aspect-[4/3]",
                aspectRatio === "9:16" && "aspect-[9/16]",
                aspectRatio === "16:9" && "aspect-[16/9]"
              )}
            >
              <img 
                src={generatedImage} 
                alt="Generated" 
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute top-4 right-4 flex gap-2">
                <a 
                  href={generatedImage} 
                  download="compose-ai-result.png"
                  className="p-3 bg-black/60 backdrop-blur-md rounded-full text-white hover:bg-neon-green hover:text-black transition-all"
                >
                  <Download size={20} />
                </a>
              </div>
              <div className="absolute bottom-0 left-0 w-full p-6 bg-gradient-to-t from-black/90 via-black/40 to-transparent flex items-end justify-between">
                <div>
                  <p className="text-xs font-mono text-neon-green uppercase tracking-widest">Composição Finalizada</p>
                  <p className="text-[10px] text-zinc-400 uppercase mt-1">Pronto para download</p>
                </div>
                <a 
                  href={generatedImage} 
                  download={`compose-ai-${aspectRatio}.png`}
                  className="flex items-center gap-2 px-4 py-2 bg-neon-green text-black rounded-lg font-bold text-xs uppercase tracking-wider hover:scale-105 transition-all shadow-lg shadow-neon-green/20"
                >
                  <Download size={16} />
                  Baixar
                </a>
              </div>
            </motion.div>
          ) : isGenerating ? (
            <motion.div 
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-center space-y-6"
            >
              <div className="relative w-32 h-32 mx-auto">
                <motion.div 
                  animate={{ rotate: 360 }}
                  transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-0 border-t-2 border-neon-green rounded-full"
                />
                <motion.div 
                  animate={{ rotate: -360 }}
                  transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-4 border-b-2 border-neon-green/30 rounded-full"
                />
                <div className="absolute inset-0 flex items-center justify-center">
                  <Sparkles className="text-neon-green animate-pulse" size={32} />
                </div>
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-bold uppercase tracking-tighter">Sintetizando Elementos</h3>
                <p className="text-zinc-500 text-sm max-w-xs mx-auto">
                  Nossa IA está analisando suas referências para criar uma composição única e harmoniosa.
                </p>
              </div>
              <div className="flex flex-col gap-2 max-w-xs mx-auto">
                <div className="h-1 bg-zinc-900 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ x: "-100%" }}
                    animate={{ x: "100%" }}
                    transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                    className="h-full w-1/2 bg-neon-green"
                  />
                </div>
                <div className="flex justify-between text-[10px] font-mono text-zinc-600 uppercase">
                  <span>Analisando Assunto</span>
                  <span>Renderizando Estilo</span>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div 
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center space-y-6 max-w-md"
            >
              <div className="w-20 h-20 bg-zinc-900/50 rounded-3xl flex items-center justify-center mx-auto border border-zinc-800">
                <ImageIcon className="text-zinc-700" size={40} />
              </div>
              <div className="space-y-2">
                <h3 className="text-2xl font-bold tracking-tight">Pronto para Criar?</h3>
                <p className="text-zinc-500 text-sm">
                  Faça o upload das imagens de referência ao lado para começar a compor sua obra de arte.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-4 pt-4">
                <div className="space-y-2">
                  <div className="text-[10px] font-mono text-neon-green uppercase">01. Assunto</div>
                  <div className="h-1 bg-neon-green/20 rounded-full" />
                </div>
                <div className="space-y-2">
                  <div className="text-[10px] font-mono text-neon-green uppercase">02. Ambiente</div>
                  <div className="h-1 bg-neon-green/20 rounded-full" />
                </div>
                <div className="space-y-2">
                  <div className="text-[10px] font-mono text-neon-green uppercase">03. Estilo</div>
                  <div className="h-1 bg-neon-green/20 rounded-full" />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
