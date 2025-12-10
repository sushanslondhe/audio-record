'use client';

import React, { useEffect, useRef, useState } from 'react';

type UploadResponse = {
  success: boolean;
  filename?: string;
  message?: string;
};

export default function Recorder() {
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const [status, setStatus] = useState<string>('Ready to record');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [serverFilename, setServerFilename] = useState<string | null>(null);
  const [duration, setDuration] = useState(0); // seconds
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Format duration as mm:ss
  const formattedDuration = `${String(Math.floor(duration / 60)).padStart(2, '0')}:${String(
    duration % 60
  ).padStart(2, '0')}`;

  // Clear timer when component unmounts
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  async function initMediaRecorder() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

    const mediaRecorder = new MediaRecorder(stream);
    mediaRecorderRef.current = mediaRecorder;

    mediaRecorder.ondataavailable = (e: BlobEvent) => {
      chunksRef.current.push(e.data);
    };

    mediaRecorder.onstop = async () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }

      const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
      chunksRef.current = [];

      const localUrl = URL.createObjectURL(blob);
      setAudioUrl(localUrl);
      setStatus('Preparing upload...');
      setIsUploading(true);

      const formData = new FormData();
      formData.append('audio', blob, 'recording.webm');

      try {
        const res = await fetch('http://localhost:3001/upload', {
          method: 'POST',
          body: formData,
        });

        const data: UploadResponse = await res.json();

        if (data.success) {
          setStatus('Uploaded successfully');
          setServerFilename(data.filename ?? null);
        } else {
          setStatus(data.message || 'Upload failed');
        }
      } catch (err) {
        console.error(err);
        setStatus('Error uploading file');
      } finally {
        setIsUploading(false);
      }
    };
  }

  const handleStart = async () => {
    try {
      if (!mediaRecorderRef.current) {
        await initMediaRecorder();
      }

      const recorder = mediaRecorderRef.current;
      if (!recorder) return;

      setDuration(0);
      setServerFilename(null);
      setAudioUrl(null);

      recorder.start();
      setIsRecording(true);
      setStatus('Recording...');

      // Start timer
      timerRef.current = setInterval(() => {
        setDuration((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.error(err);
      setStatus('Mic access denied or error');
    }
  };

  const handleStop = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === 'recording') {
      recorder.stop();
      setIsRecording(false);
      setStatus('Stopping...');
    }
  };

  const handleReset = () => {
    setAudioUrl(null);
    setDuration(0);
    setServerFilename(null);
    setStatus('Ready to record');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-2xl sm:text-3xl font-semibold text-slate-50 tracking-tight">
            Voice Recorder
          </h1>
          <p className="text-sm text-slate-400">
            Record audio directly in your browser and save it to the server.
          </p>
        </div>

        {/* Card */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl shadow-xl backdrop-blur-sm p-5 sm:p-6 space-y-5">
          {/* Status + timer */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800/80">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  isRecording ? 'bg-red-500 animate-pulse' : 'bg-emerald-400'
                }`}
              ></span>
              <span className="text-xs font-medium text-slate-200">{status}</span>
            </div>

            <div className="flex items-center justify-start sm:justify-end gap-2 text-xs">
              <span className="text-slate-400 uppercase tracking-wide">Duration</span>
              <span className="font-mono text-sm px-2 py-1 rounded bg-slate-800 text-slate-100">
                {formattedDuration}
              </span>
            </div>
          </div>

          {/* Main controls */}
          <div className="flex flex-col items-center gap-4 pt-2">
            <button
              onClick={isRecording ? handleStop : handleStart}
              className={`relative inline-flex items-center justify-center h-20 w-20 rounded-full transition
              ${
                isRecording
                  ? 'bg-red-500 hover:bg-red-600 shadow-lg shadow-red-500/40'
                  : 'bg-emerald-500 hover:bg-emerald-600 shadow-lg shadow-emerald-500/40'
              }`}
            >
              {/* Pulse ring */}
              {isRecording && (
                <span className="absolute inline-flex h-24 w-24 rounded-full border border-red-500/50 animate-ping"></span>
              )}

              {/* Icon */}
              {isRecording ? (
                <span className="h-5 w-5 rounded-sm bg-slate-950"></span>
              ) : (
                <span className="h-7 w-7 rounded-full border-4 border-slate-950"></span>
              )}
            </button>

            <p className="text-xs text-slate-400">
              {isRecording ? 'Tap to stop recording' : 'Tap to start recording'}
            </p>

            {/* Secondary buttons */}
            <div className="flex w-full gap-3">
              <button
                onClick={handleReset}
                disabled={isRecording || (!audioUrl && !serverFilename)}
                className="flex-1 text-xs sm:text-sm px-3 py-2 rounded-xl border border-slate-700 bg-slate-900/60 text-slate-200 hover:bg-slate-800/80 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                Reset
              </button>
              <button
                disabled
                className="hidden flex-1 text-xs sm:text-sm px-3 py-2 rounded-xl border border-slate-800 bg-slate-950 text-slate-500 cursor-default"
              >
                {/* placeholder for future functionality */}
                More coming soon
              </button>
            </div>
          </div>

          {/* Playback */}
          {audioUrl && (
            <div className="space-y-2 pt-3 border-t border-slate-800 mt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">Preview</span>
                {isUploading && (
                  <span className="text-[10px] px-2 py-1 rounded-full bg-slate-800 text-slate-300">
                    Uploading...
                  </span>
                )}
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
                <audio controls className="w-full">
                  <source src={audioUrl} type="audio/webm" />
                  Your browser does not support the audio element.
                </audio>
              </div>
            </div>
          )}

          {/* Server info */}
          {serverFilename && (
            <div className="pt-3 border-t border-slate-800 mt-2 space-y-2">
              <span className="text-xs font-medium text-slate-300">Saved on server</span>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2 py-1 rounded-full bg-slate-800 text-slate-200">
                  {serverFilename}
                </span>
                <a
                  href={`http://localhost:3000/uploads/${serverFilename}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 transition"
                >
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400"></span>
                  Open file
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Small footer */}
        <p className="text-[11px] text-center text-slate-500 max-w-xs mx-auto">
          Recording happens in your browser and is uploaded to your Node.js backend at{' '}
          <span className="font-mono text-slate-300">/upload</span>.
        </p>
      </div>
    </div>
  );
}
