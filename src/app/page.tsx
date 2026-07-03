"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Container,
  Typography,
  Box,
  Paper,
  Button,
  TextField,
  Card,
  CardContent,
  Divider,
  Chip,
  List,
  IconButton,
  Alert,
  Stack,
  CircularProgress,
  LinearProgress,
  Slider,
} from "@mui/material";

import {
  CloudUpload as CloudUploadIcon,
  Movie as MovieIcon,
  Schedule as ScheduleIcon,
  History as HistoryIcon,
  AutoAwesome as AutoAwesomeIcon,
  PlayArrow as PlayArrowIcon,
  Code as CodeIcon,
  Delete as DeleteIcon,
  Mic as MicIcon,
  Videocam as VideocamIcon,
  Stop as StopIcon,
} from "@mui/icons-material";

interface SarcasmAnalysisResult {
  sarcasmScore: number;
  isSarcastic: boolean;
  confidence: number;
  cues: {
    auditory?: string;
    visual?: string;
    linguistic: string;
  };
  rationale: string;
}

interface HistoryLogItem {
  messageId: string;
  userId: string;
  textPrompt: string;
  videoUrl: string | null;
  sarcasmAnalysis: SarcasmAnalysisResult;
  timestamp: string;
}

// Utility sleep / base64 helpers
const toBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const base64String = reader.result as string;
      // Extract only the base64 part, discarding the headers
      resolve(base64String.split(",")[1]);
    };
    reader.onerror = (error) => reject(error);
  });

export default function Dashboard() {
  const [userId, setUserId] = useState<string>("user_dev_01");
  const [textPrompt, setTextPrompt] = useState<string>("");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string>("");
  const [base64Data, setBase64Data] = useState<string>("");
  const [mimeType, setMimeType] = useState<string>("");

  // FFmpeg Slicing config
  const [sliceTimes, setSliceTimes] = useState<number[]>([0, 10]);
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [slicing, setSlicing] = useState<boolean>(false);
  const [ffmpegStatus, setFfmpegStatus] = useState<string>("");

  // API states
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [successMessage, setSuccessMessage] = useState<string>("");
  const [analysisResult, setAnalysisResult] = useState<SarcasmAnalysisResult | null>(null);

  // History list
  const [historyList, setHistoryList] = useState<HistoryLogItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);

  // Drag and drop border highlight
  const [dragOver, setDragOver] = useState<boolean>(false);

  // Reference for video preview element duration load
  const videoRef = useRef<HTMLVideoElement>(null);

  // Webcam Recording States
  const [recording, setRecording] = useState<boolean>(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const streamVideoRef = useRef<HTMLVideoElement>(null);

  // Speech Transcription States
  const [transcribing, setTranscribing] = useState<boolean>(false);

  // Waveform Visualizer States
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);

  // Semantic Mode States
  const [semanticMode, setSemanticMode] = useState<boolean>(false);

  const fetchHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await fetch(`/api/conversational-history?userId=${userId}`);
      if (res.ok) {
        const data = await res.json();
        setHistoryList(data.history || []);
      }
    } catch (err) {
      console.error("Error loading conversation logs:", err);
    } finally {
      setLoadingHistory(false);
    }
  }, [userId]);

  // Load history on mount and userId change
  useEffect(() => {
    fetchHistory();
  }, [userId, fetchHistory]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = () => {
    setDragOver(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const file = files[0];
      if (file.type.startsWith("video/mp4") || file.name.endsWith(".mp4")) {
        await processVideoSelection(file);
      } else {
        setErrorMessage("Please upload an MP4 video file.");
      }
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      await processVideoSelection(files[0]);
    }
  };

  const stopWebcamRecording = useCallback(() => {
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      mediaRecorder.stop();
    }
  }, [mediaRecorder]);

  // Webcam Recording logic
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (recording) {
      interval = setInterval(() => {
        setRecordingSeconds((prev) => {
          if (prev >= 10) {
            stopWebcamRecording();
            return 10;
          }
          return prev + 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [recording, stopWebcamRecording]);

  // Handle browser camera viewport element binding safely
  useEffect(() => {
    if (stream && streamVideoRef.current) {
      streamVideoRef.current.srcObject = stream;
    }
  }, [stream]);

  // Stop tracks of stream on unmount
  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [stream]);

  const startWebcamRecording = async () => {
    try {
      setErrorMessage("");
      let mediaStream: MediaStream;
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      } catch (audioErr) {
        console.warn("Could not get media stream with audio, retrying video only...", audioErr);
        mediaStream = await navigator.mediaDevices.getUserMedia({ video: true });
      }
      setStream(mediaStream);

      const chunks: Blob[] = [];
      let options = {};
      if (typeof MediaRecorder !== "undefined") {
        if (MediaRecorder.isTypeSupported("video/webm;codecs=vp9")) {
          options = { mimeType: "video/webm;codecs=vp9" };
        } else if (MediaRecorder.isTypeSupported("video/webm")) {
          options = { mimeType: "video/webm" };
        } else if (MediaRecorder.isTypeSupported("video/mp4")) {
          options = { mimeType: "video/mp4" };
        }
      }

      const recorder = new MediaRecorder(mediaStream, options);
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = async () => {
        const blob = new Blob(chunks, { type: "video/webm" });
        const file = new File([blob], "recorded_webcam.mp4", { type: "video/mp4" });
        await processVideoSelection(file);

        // Stop all tracks
        mediaStream.getTracks().forEach((t) => t.stop());
        setStream(null);
        setRecording(false);
        setSuccessMessage("Webcam recording completed successfully!");
      };

      setMediaRecorder(recorder);
      recorder.start();
      setRecording(true);
      setRecordingSeconds(0);
    } catch (err) {
      console.error("Webcam access failed:", err);
      setErrorMessage("Could not access camera/microphone. Please ensure permissions are granted.");
    }
  };

  // Audio Waveform analysis
  const generateWaveform = async (blob: Blob) => {
    try {
      const win = window as unknown as Record<string, unknown>;
      const AudioCtxClass = (window.AudioContext || win.webkitAudioContext) as typeof AudioContext;
      if (!AudioCtxClass) return;
      const audioCtx = new AudioCtxClass();
      const arrayBuffer = await blob.arrayBuffer();
      audioCtx.decodeAudioData(
        arrayBuffer,
        (decodedBuffer) => {
          setAudioBuffer(decodedBuffer);
        },
        (err) => {
          console.warn("Waveform audio decode issue:", err);
        }
      );
    } catch (err) {
      console.warn("Error initializing AudioContext:", err);
    }
  };

  useEffect(() => {
    if (!audioBuffer || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    // Draw backing grid
    ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
    ctx.lineWidth = 1;
    for (let i = 0; i < width; i += 20) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, height);
      ctx.stroke();
    }

    if (audioBuffer.numberOfChannels === 0) return;
    const rawData = audioBuffer.getChannelData(0);
    const duration = audioBuffer.duration;
    if (!duration || duration <= 0) return;

    const startPercent = sliceTimes && typeof sliceTimes[0] === "number" ? sliceTimes[0] / duration : 0;
    const endPercent = sliceTimes && typeof sliceTimes[1] === "number" ? sliceTimes[1] / duration : 1;

    const startIndex = Math.floor(rawData.length * startPercent);
    const endIndex = Math.floor(rawData.length * endPercent);
    const slicedData = rawData.slice(startIndex, endIndex);

    if (slicedData.length === 0) return;
    const step = Math.ceil(slicedData.length / width);
    ctx.fillStyle = "#14b8a6";

    for (let i = 0; i < width; i++) {
      const index = i * step;
      if (index >= slicedData.length) break;
      let min = 1.0;
      let max = -1.0;
      for (let j = 0; j < step; j++) {
        const dat = slicedData[index + j];
        if (dat !== undefined) {
          if (dat < min) min = dat;
          if (dat > max) max = dat;
        }
      }

      const y = ((min + 1) * height) / 2;
      const h = Math.max(1, ((max - min) * height) / 2);
      ctx.fillRect(i, y, 1.5, h);
    }
  }, [audioBuffer, sliceTimes]);

  // Speech Transcription via Browser SpeechRecognition API
  const handleAutoTranscribe = () => {
    setErrorMessage("");
    const win = window as unknown as Record<string, unknown>;
    const SpeechRecognitionClass = (win.SpeechRecognition || win.webkitSpeechRecognition) as new () => {
      continuous: boolean;
      interimResults: boolean;
      lang: string;
      onstart: () => void;
      onresult: (event: unknown) => void;
      onerror: (event: { error: string }) => void;
      onend: () => void;
      start: () => void;
    };

    if (!SpeechRecognitionClass) {
      setErrorMessage("Speech Recognition is not supported in this browser. Try Chrome or Edge!");
      return;
    }

    try {
      const recognition = new SpeechRecognitionClass();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = "en-US";

      recognition.onstart = () => {
        setTranscribing(true);
        setSuccessMessage("Listening... Speak now!");
      };

      recognition.onresult = (event: unknown) => {
        const ev = event as { results: { transcript: string }[][] };
        const speechToText = ev.results[0][0].transcript;
        setTextPrompt(speechToText);
        setSuccessMessage("Speech transcribed successfully!");
      };

      recognition.onerror = (e: { error: string }) => {
        console.error("Speech recognition error:", e);
        setErrorMessage(`Transcription issues: ${e.error}`);
        setTranscribing(false);
      };

      recognition.onend = () => {
        setTranscribing(false);
      };

      recognition.start();
    } catch (err) {
      console.error(err);
      setTranscribing(false);
    }
  };

  // Dialogue Log RAG Semantic sorting helper
  const getDisplayHistory = () => {
    if (!semanticMode || !textPrompt) return historyList;

    const targetWords = textPrompt.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
    if (targetWords.length === 0) return historyList;

    return [...historyList].sort((a, b) => {
      const matchA = targetWords.filter((w) => a.textPrompt.toLowerCase().includes(w)).length;
      const matchB = targetWords.filter((w) => b.textPrompt.toLowerCase().includes(w)).length;
      return matchB - matchA;
    });
  };

  const processVideoSelection = async (file: File) => {
    setVideoFile(file);
    setMimeType(file.type || "video/mp4");

    // Create preview URL
    const url = URL.createObjectURL(file);
    setVideoUrl(url);

    // Generate audio visualizer waveform
    generateWaveform(file);

    // Clear old result and loading status
    setAnalysisResult(null);

    // Initial base64 encoding of the full file
    const b64 = await toBase64(file);
    setBase64Data(b64);
  };

  // Safe lazy load slicer to prevent hydration issues
  const handleSliceVideo = async () => {
    if (!videoFile) return;
    setSlicing(true);
    setFfmpegStatus("Initializing WebAssembly FFmpeg core...");

    try {
      const { sliceVideoClip } = await import("@/lib/ffmpeg");
      setFfmpegStatus("Processing video frames and extracting cut...");
      const slicedBlob = await sliceVideoClip(videoFile, sliceTimes[0], sliceTimes[1] - sliceTimes[0]);

      // Update preview URL and current active data
      const slicedFile = new File([slicedBlob], `sliced_${videoFile.name}`, { type: "video/mp4" });
      const b64 = await toBase64(slicedFile);

      setBase64Data(b64);
      setMimeType("video/mp4");

      // Generate audio visualizer waveform for sliced segment
      generateWaveform(slicedBlob);

      const newUrl = URL.createObjectURL(slicedBlob);
      setVideoUrl(newUrl);
      setSuccessMessage(`Successfully sliced clip: ${sliceTimes[0]}s to ${sliceTimes[1]}s!`);
    } catch (err) {
      const error = err as Error;
      console.error(error);
      setErrorMessage(`FFmpeg failed: ${error.message || String(err)}`);
    } finally {
      setSlicing(false);
      setFfmpegStatus("");
    }
  };

  const handleVideoLoadedMetadata = () => {
    if (videoRef.current) {
      const duration = videoRef.current.duration;
      setVideoDuration(duration);
      setSliceTimes([0, Math.min(10, duration)]);
    }
  };

  const clearVideo = () => {
    setVideoFile(null);
    setVideoUrl("");
    setBase64Data("");
    setMimeType("");
    setVideoDuration(0);
    setAudioBuffer(null);
  };

  // Submit analysis payload to NestJS API
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textPrompt && !base64Data) {
      setErrorMessage("Please enter text context or drag-and-drop a video file.");
      return;
    }

    setSubmitting(true);
    setErrorMessage("");
    setSuccessMessage("");
    setAnalysisResult(null);

    // Collect historical conversational logs to serve as temporal memory context
    const activeHistory = getDisplayHistory();
    const conversationHistorySlice = activeHistory.slice(0, 3).map((item) => ({
      textPrompt: item.textPrompt,
      sarcasmAnalysis: {
        isSarcastic: item.sarcasmAnalysis?.isSarcastic,
        sarcasmScore: item.sarcasmAnalysis?.sarcasmScore,
      },
    }));

    try {
      const response = await fetch("/api/sarcasm-detector", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          textPrompt,
          videoBase64: base64Data || null,
          videoMimeType: mimeType || null,
          userId,
          conversationHistory: conversationHistorySlice,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed context evaluation");
      }

      setAnalysisResult(data.analysis);
      setSuccessMessage("Sarcasm detection analysis complete.");

      // Proactively prepend the new history item locally so it displays immediately (critical for mock fallback environments)
      const localNewLogItem: HistoryLogItem = {
        messageId: `msg_local_${Date.now()}`,
        userId: userId,
        textPrompt: textPrompt || "",
        videoUrl: mimeType ? `recorded_video_${Date.now()}.mp4` : null,
        sarcasmAnalysis: data.analysis,
        timestamp: new Date().toISOString(),
      };
      setHistoryList((prev) => {
        const isDuplicate = prev.some(
          (item) =>
            item.textPrompt === textPrompt &&
            Math.abs(new Date(item.timestamp).getTime() - Date.now()) < 5000
        );
        if (isDuplicate) return prev;
        return [localNewLogItem, ...prev];
      });

      // Refresh database reference synchronously
      fetchHistory();
    } catch (err) {
      const error = err as Error;
      setErrorMessage(error.message || "An unexpected error occurred.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box sx={{ minHeight: "100vh", background: "linear-gradient(180deg, #09090b 0%, #111115 100%)", py: 4 }}>
      <Container maxWidth="lg">
        {/* Header Section */}
        <Box sx={{ mb: 4, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 2 }}>
          <Box>
            <Typography variant="h3" className="gradient-text" sx={{ mb: 1 }}>
              Context-Aware Multimodal Sarcasm Detection
            </Typography>
            <Typography variant="subtitle1">
              Temporal Memory Architecture integrating simultaneous video analysis and historical conversational logs.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", gap: 1 }}>
            <Chip label="Next.js 14 App Router" color="primary" variant="outlined" size="small" />
            <Chip label="Material UI v5" color="primary" variant="outlined" size="small" />
            <Chip label="Google Gemini 1.5 Pro" color="secondary" variant="outlined" size="small" />
            <Chip label="Firebase Vector Search" color="secondary" variant="outlined" size="small" />
          </Stack>
        </Box>

        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "7.5fr 4.5fr" }, gap: 4 }}>
          {/* Left Column: Inputs & Media */}
          <Box>
            <Stack spacing={4}>
              <Paper className="glass-panel" sx={{ p: 3, borderRadius: 3 }}>
                <Typography variant="h5" sx={{ mb: 2, display: "flex", alignItems: "center", gap: 1 }}>
                  <CloudUploadIcon color="primary" /> Input Intake Panel
                </Typography>

                <Box component="form" onSubmit={handleSubmit}>
                  <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "8fr 4fr" }, gap: 2, mb: 3 }}>
                    <Box>
                      <TextField
                        fullWidth
                        label="Active User Context ID"
                        variant="outlined"
                        value={userId}
                        onChange={(e) => setUserId(e.target.value)}
                        size="small"
                        helperText="Loads user dialogue logs to fill regional temporal memory context."
                      />
                    </Box>
                  </Box>

                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600, color: "text.secondary" }}>
                      Current Dialogue Transcription / Text Prompt
                    </Typography>
                    <Button
                      variant="text"
                      color="secondary"
                      size="small"
                      startIcon={transcribing ? <CircularProgress size={12} color="inherit" /> : <MicIcon />}
                      onClick={handleAutoTranscribe}
                      disabled={transcribing}
                      sx={{ py: 0 }}
                    >
                      {transcribing ? "Listening..." : "Auto-Transcribe Voice"}
                    </Button>
                  </Box>
                  <TextField
                    fullWidth
                    placeholder="E.g. Oh, outstanding! I enjoy dealing with manual installations."
                    multiline
                    rows={3}
                    value={textPrompt}
                    onChange={(e) => setTextPrompt(e.target.value)}
                    sx={{ mb: 3 }}
                    variant="outlined"
                  />

                  {/* Drag and Drop Video Uploader / Webcam */}
                  <Typography variant="body2" sx={{ fontWeight: 600, mb: 1, color: "text.secondary" }}>
                    Multimodal Component: Video Source (.mp4)
                  </Typography>

                  <Stack direction="row" spacing={2} sx={{ mb: 2 }}>
                    <Button
                      variant={!stream ? "contained" : "outlined"}
                      color="primary"
                      size="small"
                      startIcon={<CloudUploadIcon />}
                      component="label"
                    >
                      Upload Video File
                      <input type="file" hidden accept="video/mp4" onChange={handleFileChange} />
                    </Button>
                    <Button
                      variant={recording ? "contained" : "outlined"}
                      color={recording ? "error" : "secondary"}
                      size="small"
                      onClick={recording ? stopWebcamRecording : startWebcamRecording}
                      startIcon={recording ? <StopIcon /> : <VideocamIcon />}
                    >
                      {recording ? `Stop Recording (${10 - recordingSeconds}s)` : "Record with WebCam"}
                    </Button>
                  </Stack>

                  {/* Active Recording Stream Viewport */}
                  {stream && (
                    <Box sx={{ position: "relative", mb: 2, borderRadius: 2, overflow: "hidden", border: "2px solid #ef4444" }}>
                      <video
                        ref={streamVideoRef}
                        autoPlay
                        muted
                        style={{ width: "100%", height: "200px", objectFit: "cover", transform: "scaleX(-1)" }}
                      />
                      <Box sx={{ position: "absolute", bottom: 10, left: 10, display: "flex", alignItems: "center", gap: 1, backgroundColor: "rgba(0,0,0,0.6)", px: 1.5, py: 0.5, borderRadius: 1.5 }}>
                        <Box sx={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: "#ef4444" }} />
                        <Typography variant="caption" sx={{ fontWeight: "bold" }}>
                          Recording... {recordingSeconds}s / 10s
                        </Typography>
                      </Box>
                    </Box>
                  )}

                  {!videoUrl ? (
                    <Box
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      sx={{
                        border: "2px dashed",
                        borderColor: dragOver ? "secondary.main" : "divider",
                        borderRadius: 2,
                        p: 4,
                        textAlign: "center",
                        cursor: "pointer",
                        transition: "all 0.2s ease-in-out",
                        background: dragOver ? "rgba(20, 184, 166, 0.05)" : "rgba(255, 255, 255, 0.02)",
                        "&:hover": {
                          borderColor: "primary.main",
                          background: "rgba(99, 102, 241, 0.02)",
                        },
                      }}
                      component="label"
                    >
                      <input
                        type="file"
                        hidden
                        accept="video/mp4"
                        onChange={handleFileChange}
                      />
                      <MovieIcon sx={{ fontSize: 48, color: "text.secondary", mb: 1 }} />
                      <Typography variant="body1" sx={{ fontWeight: 500, mb: 0.5 }}>
                        Drag & Drop MP4 Video Here or Click to Browse
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Maximum file size 40MB. Audio + gesture analysis processed simultaneously.
                      </Typography>
                    </Box>
                  ) : (
                    <Box sx={{ position: "relative", borderRadius: 2, overflow: "hidden", border: "1px solid rgba(255,255,255,0.08)", p: 2, bg: "background.default" }}>
                      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1.5 }}>
                        <Typography variant="body2" color="secondary" sx={{ display: "flex", alignItems: "center", gap: 0.5, fontWeight: 600 }}>
                          <MovieIcon fontSize="small" /> Loaded: {videoFile?.name || "Webcam Recording"} ({(videoFile ? videoFile.size / (1024 * 1024) : 0).toFixed(1)} MB)
                        </Typography>
                        <IconButton size="small" onClick={clearVideo} color="error">
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Box>
                      <video
                        ref={videoRef}
                        src={videoUrl}
                        controls
                        onLoadedMetadata={handleVideoLoadedMetadata}
                        style={{ width: "100%", maxHeight: "250px", borderRadius: "8px", objectFit: "contain", backgroundColor: "#000" }}
                      />

                      {/* FFmpeg Local Slicer UI */}
                      {videoDuration > 0 && (
                        <Box sx={{ mt: 3, pt: 2, borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                          {/* Audio Waveform Canvas */}
                          {audioBuffer && (
                            <Box sx={{ mb: 2 }}>
                              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 0.5, fontWeight: 600 }}>
                                📊 Audio Amplitude Waveform Analysis
                              </Typography>
                              <canvas
                                ref={canvasRef}
                                width={500}
                                height={60}
                                style={{ width: "100%", height: "60px", background: "rgba(0,0,0,0.2)", borderRadius: "6px", display: "block", border: "1px solid rgba(255,255,255,0.04)" }}
                              />
                            </Box>
                          )}

                          <Typography variant="body2" sx={{ fontWeight: 600, display: "flex", alignItems: "center", gap: 0.5, mb: 1 }}>
                            <ScheduleIcon fontSize="small" color="primary" /> FFmpeg WASM Video Slicer
                          </Typography>
                          <Slider
                            value={sliceTimes}
                            onChange={(e, newValue) => setSliceTimes(newValue as number[])}
                            valueLabelDisplay="auto"
                            min={0}
                            max={videoDuration}
                            step={0.1}
                          />
                          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mt: 1 }}>
                            <Typography variant="caption" color="text.secondary">
                              Slice offset: <strong>{sliceTimes[0].toFixed(1)}s</strong> to <strong>{sliceTimes[1].toFixed(1)}s</strong> (Duration: {(sliceTimes[1] - sliceTimes[0]).toFixed(1)}s)
                            </Typography>
                            <Button
                              variant="outlined"
                              color="primary"
                              size="small"
                              onClick={handleSliceVideo}
                              disabled={slicing}
                              startIcon={slicing ? <CircularProgress size={16} /> : <PlayArrowIcon />}
                            >
                              {slicing ? "Cutting..." : "Slice Clip"}
                            </Button>
                          </Box>
                          {ffmpegStatus && (
                            <Box sx={{ mt: 1.5 }}>
                              <LinearProgress />
                              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
                                {ffmpegStatus}
                              </Typography>
                            </Box>
                          )}
                        </Box>
                      )}
                    </Box>
                  )}

                  <Box sx={{ mt: 4 }}>
                    <Button
                      fullWidth
                      type="submit"
                      variant="contained"
                      color="primary"
                      size="large"
                      disabled={submitting || slicing}
                      startIcon={submitting ? <CircularProgress size={20} color="inherit" /> : <AutoAwesomeIcon />}
                    >
                      {submitting ? "Analyzing Multi-Modal Context..." : "Trigger Sarcasm Detection"}
                    </Button>
                  </Box>
                </Box>
              </Paper>

              {/* Error and Success Notices */}
              {errorMessage && <Alert severity="error" sx={{ borderRadius: 2 }} onClose={() => setErrorMessage("")}>{errorMessage}</Alert>}
              {successMessage && <Alert severity="success" sx={{ borderRadius: 2 }} onClose={() => setSuccessMessage("")}>{successMessage}</Alert>}
            </Stack>
          </Box>

          {/* Right Column: Sarcasm Evaluation Outputs & logs */}
          <Box sx={{ gridColumn: { md: 'span 1' } }}>
            <Stack spacing={4}>
              {/* Detection Gauge / Results */}
              <Paper className="glass-panel" sx={{ p: 3, borderRadius: 3, minHeight: 320, display: "flex", flexDirection: "column" }}>
                <Typography variant="h5" sx={{ mb: 3, display: "flex", alignItems: "center", gap: 1 }}>
                  <AutoAwesomeIcon color="secondary" /> Classification evaluation
                </Typography>

                {submitting ? (
                  <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flexGrow: 1, py: 6 }}>
                    <CircularProgress size={50} color="secondary" />
                    <Typography variant="body1" sx={{ mt: 2, fontWeight: 500 }}>
                      Running Native Multimodal Tokenization...
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1, textAlign: "center" }}>
                      Gemini 1.5 Pro is evaluating speech audio pitch, facial micro-gestures, and linguistic irony matching historical turns.
                    </Typography>
                  </Box>
                ) : analysisResult ? (
                  <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
                    <Box sx={{ display: "inline-flex", p: 2, borderRadius: 2, backgroundColor: "rgba(255, 255, 255, 0.02)", border: "1px solid rgba(255, 255, 255, 0.05)", justifyContent: "space-between", alignItems: "center" }}>
                      <Box>
                        <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                          INDICATOR STATUS
                        </Typography>
                        <Chip
                          label={analysisResult.isSarcastic ? "Sarcasm Detected" : "Genuine Intent"}
                          color={analysisResult.isSarcastic ? "secondary" : "success"}
                          sx={{ fontWeight: "bold", mt: 0.5 }}
                        />
                      </Box>
                      <Box sx={{ textAlign: "right" }}>
                        <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                          SARCASM SCORE / CONFIDENCE
                        </Typography>
                        <Typography variant="h4" sx={{ fontWeight: 800, color: analysisResult.isSarcastic ? "secondary.main" : "success.main" }}>
                          {(analysisResult.sarcasmScore * 100).toFixed(0)}% <span style={{ fontSize: "16px", color: "#a1a1aa", fontWeight: 400 }}>({(analysisResult.confidence * 100).toFixed(0)}% conf)</span>
                        </Typography>
                      </Box>
                    </Box>

                    {/* Progress indicator */}
                    <Box>
                      <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.5 }}>
                        <Typography variant="caption" color="text.secondary">Sarcasm Probability Spectrum</Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>{analysisResult.sarcasmScore}</Typography>
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={analysisResult.sarcasmScore * 100}
                        color={analysisResult.isSarcastic ? "secondary" : "success"}
                        sx={{ height: 8, borderRadius: 4 }}
                      />
                    </Box>

                    <Divider />

                    {/* Cue Analysis */}
                    <Typography variant="subtitle2" sx={{ fontWeight: "800", letterSpacing: "0.05em", color: "secondary.main" }}>
                      MULTIMODAL SIGNAL BREAKDOWN
                    </Typography>

                    <Stack spacing={1.5}>
                      <Box>
                        <Typography variant="caption" sx={{ fontWeight: "bold", color: "text.primary" }}>💬 Linguistic / Context Clash</Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ ml: 2, mt: 0.5 }}>
                          {analysisResult.cues?.linguistic || "No linguistic cues computed."}
                        </Typography>
                      </Box>
                      {analysisResult.cues?.auditory && (
                        <Box>
                          <Typography variant="caption" sx={{ fontWeight: "bold", color: "text.primary" }}>🔊 Auditory Signals (Voice/Pitch)</Typography>
                          <Typography variant="body2" color="text.secondary" sx={{ ml: 2, mt: 0.5 }}>
                            {analysisResult.cues.auditory}
                          </Typography>
                        </Box>
                      )}
                      {analysisResult.cues?.visual && (
                        <Box>
                          <Typography variant="caption" sx={{ fontWeight: "bold", color: "text.primary" }}>👁️ Visual Gestural Cues</Typography>
                          <Typography variant="body2" color="text.secondary" sx={{ ml: 2, mt: 0.5 }}>
                            {analysisResult.cues.visual}
                          </Typography>
                        </Box>
                      )}
                    </Stack>

                    <Divider />

                    <Box sx={{ bgcolor: "rgba(255,255,255,0.01)", p: 2, borderRadius: 2, borderLeft: "4px solid", borderColor: "primary.main" }}>
                      <Typography variant="caption" sx={{ fontWeight: "bold", color: "primary.light", display: "flex", alignItems: "center", gap: 0.5, mb: 0.5 }}>
                        <AutoAwesomeIcon fontSize="inherit" /> Rationale Reasoning
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ fontStyle: "italic", lineHeight: 1.6 }}>
                        {`"${analysisResult.rationale}"`}
                      </Typography>
                    </Box>
                  </Box>
                ) : (
                  <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flexGrow: 1, py: 6, opacity: 0.4 }}>
                    <CodeIcon sx={{ fontSize: 50, mb: 1 }} />
                    <Typography variant="body2" align="center">
                      Awaiting entry. Populate the Input Intake Panel and click trigger to generate multi-modal evaluation metrics.
                    </Typography>
                  </Box>
                )}
              </Paper>

              {/* Historical logs */}
              <Paper className="glass-panel" sx={{ p: 3, borderRadius: 3 }}>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1 }}>
                  <Typography variant="h5" sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <HistoryIcon color="primary" /> Dialogue Memory Logs
                  </Typography>
                  <Button
                    variant={semanticMode ? "contained" : "outlined"}
                    color="secondary"
                    size="small"
                    onClick={() => setSemanticMode(!semanticMode)}
                    sx={{ textTransform: "none", fontSize: "11px", py: 0.5 }}
                  >
                    {semanticMode ? "Semantic Retrieval: ON" : "Time Order: Default"}
                  </Button>
                </Box>
                <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 2 }}>
                  Historical logs retrieved from hot Firestore collection (<code>users/{userId}/conversational_history/</code>). Used to initialize context embeddings.
                </Typography>

                {loadingHistory ? (
                  <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
                    <CircularProgress size={30} />
                  </Box>
                ) : historyList.length === 0 ? (
                  <Typography variant="body2" sx={{ fontStyle: "italic", py: 2 }} color="text.secondary">
                    No historic dialogues logged. Complete an analysis above to generate a new entry.
                  </Typography>
                ) : (
                  <List sx={{ width: "100%", bgcolor: "transparent", p: 0 }}>
                    {getDisplayHistory().map((log) => (
                      <Card
                        key={log.messageId}
                        sx={{
                          mb: 2,
                          backgroundColor: "rgba(255, 255, 255, 0.01)",
                          borderColor: log.sarcasmAnalysis?.isSarcastic ? "rgba(20, 184, 166, 0.2)" : "rgba(255,255,255,0.05)",
                          "&:hover": {
                            backgroundColor: "rgba(255,255,255,0.03)",
                            cursor: "pointer",
                          },
                        }}
                        onClick={() => {
                          setTextPrompt(log.textPrompt);
                        }}
                      >
                        <CardContent sx={{ p: 2, "&:last-child": { pb: 2 } }}>
                          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1 }}>
                            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                              {new Date(log.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </Typography>
                            <Chip
                              label={log.sarcasmAnalysis?.isSarcastic ? "Sarcastic" : "Genuine"}
                              color={log.sarcasmAnalysis?.isSarcastic ? "secondary" : "default"}
                              size="small"
                              sx={{ height: 20, fontSize: "10px", fontWeight: "bold" }}
                            />
                          </Box>
                          <Typography variant="body2" sx={{ fontWeight: 500 }} noWrap>
                            {`"${log.textPrompt}"`}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5, fontStyle: "italic" }} noWrap>
                            Rationale: {log.sarcasmAnalysis?.rationale}
                          </Typography>
                        </CardContent>
                      </Card>
                    ))}
                  </List>
                )}
              </Paper>
            </Stack>
          </Box>
        </Box>
      </Container >
    </Box >
  );
}
