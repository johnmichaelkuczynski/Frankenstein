import { useState, useRef, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Loader2, Play, Pause, Download, Volume2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { AIModel } from "@shared/schema";

interface PodcastModalProps {
  isOpen: boolean;
  onClose: () => void;
  sourceText: string;
  selectedModel: AIModel;
}

interface PodcastResponse {
  podcast: {
    id: number;
    script: string;
    duration: number;
    timestamp: string;
  };
  isPreview: boolean;
  audioData?: string;
  audioType?: string;
}

export function PodcastModal({ isOpen, onClose, sourceText, selectedModel }: PodcastModalProps) {
  const [currentPodcast, setCurrentPodcast] = useState<PodcastResponse | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [viewMode, setViewMode] = useState<'preview' | 'generating' | 'results'>('preview');
  const [podcastType, setPodcastType] = useState<'default' | 'custom'>('default');
  const [customInstructions, setCustomInstructions] = useState('');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const { toast } = useToast();

  // Setup audio when we have audio data and the component is mounted
  useEffect(() => {
    if (currentPodcast?.audioData && audioRef.current && !audioUrl) {
      console.log('Setting up audio with data length:', currentPodcast.audioData.length);
      try {
        const audioBlob = new Blob([
          Uint8Array.from(atob(currentPodcast.audioData), c => c.charCodeAt(0))
        ], { type: currentPodcast.audioType || 'audio/mp3' });
        
        const url = URL.createObjectURL(audioBlob);
        setAudioUrl(url);
        audioRef.current.src = url;
        console.log('Audio URL created and set:', url);
        
        // Preload the audio
        audioRef.current.load();
      } catch (error) {
        console.error('Error setting up audio:', error);
      }
    }
  }, [currentPodcast?.audioData, audioUrl]);

  // Cleanup audio URL when component unmounts or podcast changes
  useEffect(() => {
    return () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl]);

  const podcastMutation = useMutation({
    mutationFn: async (): Promise<PodcastResponse> => {
      const response = await apiRequest(`/api/generate-podcast`, {
        method: "POST",
        body: JSON.stringify({
          sourceText,
          model: selectedModel,
          customInstructions: podcastType === 'custom' ? customInstructions : null,
        }),
        headers: {
          "Content-Type": "application/json",
        },
      });
      const data = await response.json();
      return data as PodcastResponse;
    },
    onSuccess: (data: PodcastResponse) => {
      console.log('Podcast response received:', data);
      console.log('Podcast script:', data.podcast?.script);
      
      // Reset audio URL for new podcast
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
        setAudioUrl(null);
      }
      
      setCurrentPodcast(data);
      setViewMode('results');
      
      console.log('Audio data available:', !!data.audioData, 'Length:', data.audioData?.length || 0);
      
      if (data.isPreview) {
        toast({
          title: "Preview Generated",
          description: "Sign in to access the full podcast with audio.",
          variant: "default",
        });
      } else {
        toast({
          title: "Podcast Generated",
          description: "Your podcast is ready to play and download!",
          variant: "default",
        });
      }
    },
    onError: (error) => {
      console.error("Podcast generation failed:", error);
      toast({
        title: "Generation Failed",
        description: "There was an error generating your podcast. Please try again.",
        variant: "destructive",
      });
      setViewMode('preview');
    },
  });

  const handleGenerate = () => {
    setViewMode('generating');
    podcastMutation.mutate();
  };

  const handleClose = () => {
    // Reset state when closing
    setViewMode('preview');
    setCurrentPodcast(null);
    setIsPlaying(false);
    setPodcastType('default');
    setCustomInstructions('');
    
    // Clean up audio URL
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    
    onClose();
  };

  const handlePlayPause = async () => {
    if (!audioRef.current) {
      console.error('No audio reference available');
      return;
    }

    if (!audioRef.current.src) {
      toast({
        title: "Audio Not Ready",
        description: "Audio is still loading. Please wait a moment and try again.",
        variant: "destructive",
      });
      return;
    }

    console.log('Current audio state:', {
      src: audioRef.current.src,
      readyState: audioRef.current.readyState,
      isPlaying
    });

    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      try {
        // Ensure the audio is loaded
        if (audioRef.current.readyState < 2) {
          await new Promise((resolve) => {
            const onCanPlay = () => {
              audioRef.current?.removeEventListener('canplay', onCanPlay);
              resolve(undefined);
            };
            audioRef.current?.addEventListener('canplay', onCanPlay);
          });
        }

        await audioRef.current.play();
        setIsPlaying(true);
        
        console.log('Audio started playing successfully');
      } catch (error: any) {
        console.error('Error playing audio:', error);
        
        // More specific error messages
        let errorMessage = "Unable to play audio. Try downloading the MP3 instead.";
        if (error.name === 'NotAllowedError') {
          errorMessage = "Browser blocked audio playback. Try clicking the play button again or use the download option.";
        } else if (error.name === 'NotSupportedError') {
          errorMessage = "Audio format not supported by your browser. Please download the MP3 file.";
        }
        
        toast({
          title: "Playback Error",
          description: errorMessage,
          variant: "destructive",
        });
      }
    }
  };

  const handleDownload = () => {
    if (!currentPodcast?.audioData) return;

    const audioBlob = new Blob([
      Uint8Array.from(atob(currentPodcast.audioData), c => c.charCodeAt(0))
    ], { type: currentPodcast.audioType || 'audio/mp3' });
    
    const url = URL.createObjectURL(audioBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `podcast-${currentPodcast.podcast?.id || 'generated'}.mp3`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadScript = () => {
    if (!currentPodcast?.podcast?.script) return;

    const blob = new Blob([currentPodcast.podcast?.script || ''], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `podcast-script-${currentPodcast.podcast?.id || 'generated'}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            🎧 Generate Podcast Summary
          </DialogTitle>
          <DialogDescription>
            Generate an AI-powered podcast-style summary with discussion of strengths, weaknesses, and key quotations.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-auto">
          {viewMode === 'preview' && (
            <div className="space-y-4">
              {/* Podcast Type Selection */}
              <div className="bg-blue-50 dark:bg-blue-950 p-4 rounded-lg">
                <h3 className="font-semibold mb-3">Podcast Type:</h3>
                <RadioGroup value={podcastType} onValueChange={(value: 'default' | 'custom') => setPodcastType(value)}>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="default" id="default" />
                    <Label htmlFor="default" className="text-sm">
                      Default Format: Summary, strengths/weaknesses, quotations
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="custom" id="custom" />
                    <Label htmlFor="custom" className="text-sm">
                      Custom Instructions: Your own podcast style
                    </Label>
                  </div>
                </RadioGroup>
              </div>

              {podcastType === 'custom' && (
                <div className="bg-yellow-50 dark:bg-yellow-950 p-4 rounded-lg">
                  <Label htmlFor="instructions" className="font-medium mb-2 block">
                    Custom Instructions:
                  </Label>
                  <Textarea
                    id="instructions"
                    placeholder="e.g., 'Make it a festive dialogue between two hosts' or 'Create a debate-style discussion'"
                    value={customInstructions}
                    onChange={(e) => setCustomInstructions(e.target.value)}
                    className="min-h-[80px]"
                  />
                </div>
              )}
              
              <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg max-h-40 overflow-y-auto">
                <h4 className="font-medium mb-2">Source Text Preview:</h4>
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  {sourceText.substring(0, 300)}...
                </p>
              </div>

              <Button 
                onClick={handleGenerate} 
                className="w-full" 
                size="lg"
                disabled={podcastMutation.isPending || (podcastType === 'custom' && !customInstructions.trim())}
              >
                {podcastMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Generating Podcast...
                  </>
                ) : (
                  <>
                    <Volume2 className="mr-2 h-4 w-4" />
                    Generate Podcast
                  </>
                )}
              </Button>
            </div>
          )}

          {viewMode === 'generating' && (
            <div className="flex flex-col items-center justify-center py-12 space-y-4">
              <Loader2 className="h-12 w-12 animate-spin text-blue-500" />
              <h3 className="text-lg font-semibold">Generating Your Podcast</h3>
              <p className="text-gray-600 dark:text-gray-300 text-center max-w-md">
                Creating a comprehensive podcast summary with AI analysis and Azure text-to-speech...
              </p>
            </div>
          )}

          {viewMode === 'results' && currentPodcast && (
            <div className="space-y-6">
              {/* Audio Player */}
              {currentPodcast.audioData && !currentPodcast.isPreview && (
                <div className="bg-blue-50 dark:bg-blue-950 border-2 border-blue-200 dark:border-blue-800 p-6 rounded-lg">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-xl font-bold text-blue-800 dark:text-blue-200 flex items-center gap-2">
                      🎧 Your Podcast is Ready!
                    </h3>
                    <span className="text-sm text-blue-600 dark:text-blue-400 font-medium">
                      Duration: {formatDuration(currentPodcast.podcast?.duration || 0)}
                    </span>
                  </div>
                  
                  <div className="bg-white dark:bg-gray-800 p-4 rounded-lg mb-4">
                    <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
                      Click the play button below or use the audio controls to listen in your browser, or download the MP3 file.
                    </p>
                    
                    <div className="flex items-center gap-4 mb-4">
                      <Button 
                        onClick={handlePlayPause}
                        className="bg-blue-600 hover:bg-blue-700 text-white"
                        size="lg"
                      >
                        {isPlaying ? <Pause className="h-5 w-5 mr-2" /> : <Play className="h-5 w-5 mr-2" />}
                        {isPlaying ? 'Pause' : 'Play in Browser'}
                      </Button>
                      
                      <Button
                        onClick={handleDownload}
                        variant="outline"
                        size="lg"
                      >
                        <Download className="h-5 w-5 mr-2" />
                        Download MP3
                      </Button>
                    </div>
                    
                    <div className="text-xs text-gray-500 mb-2">
                      If audio won't play, your browser may have blocked autoplay. Try clicking the play button on the audio controls below.
                    </div>
                    
                    <audio 
                      ref={audioRef}
                      onEnded={() => setIsPlaying(false)}
                      onPlay={() => setIsPlaying(true)}
                      onPause={() => setIsPlaying(false)}
                      className="w-full"
                      controls
                      style={{ height: '54px' }}
                    />
                  </div>
                </div>
              )}

              {/* Preview Notice */}
              {currentPodcast.isPreview && (
                <div className="bg-yellow-50 dark:bg-yellow-950 border border-yellow-200 dark:border-yellow-800 p-4 rounded-lg">
                  <h4 className="font-semibold text-yellow-800 dark:text-yellow-200 mb-2">
                    Preview Mode - Limited Access
                  </h4>
                  <p className="text-sm text-yellow-700 dark:text-yellow-300">
                    You're seeing a preview of the podcast script. Sign in to access the full script and downloadable audio.
                  </p>
                </div>
              )}

              {/* Script Display */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">Podcast Script</h3>
                  <Button
                    onClick={handleDownloadScript}
                    variant="outline"
                    size="sm"
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Download Script
                  </Button>
                </div>
                
                <div className="bg-white dark:bg-gray-900 border p-6 rounded-lg max-h-96 overflow-y-auto">
                  <div className="whitespace-pre-wrap text-sm leading-relaxed">
                    {currentPodcast.podcast?.script || 'No script available'}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t">
          {viewMode === 'results' && (
            <Button 
              onClick={() => {
                setCurrentPodcast(null);
                setViewMode('preview');
                setIsPlaying(false);
              }}
              variant="outline"
            >
              Generate New Podcast
            </Button>
          )}
          <Button onClick={onClose} variant="outline">
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}