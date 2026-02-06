/**
 * Pitch Changer - Audio Pitch Shifting Application
 * 
 * A browser-based tool for generating multiple pitch-shifted versions
 * of an audio file. Uses Web Audio API for processing and lamejs for
 * MP3 encoding.
 * 
 * @module App
 */

import { useState, useRef, useCallback } from 'react'
import * as Tone from 'tone'
import { Mp3Encoder } from '@breezystack/lamejs'

/**
 * Main application component for the Pitch Changer.
 * Handles file upload, audio processing, and export functionality.
 * 
 * @returns {JSX.Element} The rendered application
 */
function App() {
  // ============================================
  // State Management
  // ============================================
  
  /** @type {File|null} The uploaded audio file */
  const [audioFile, setAudioFile] = useState(null)
  
  /** @type {string|null} Object URL for audio preview playback */
  const [audioUrl, setAudioUrl] = useState(null)
  
  /** @type {string} Original filename of uploaded file */
  const [fileName, setFileName] = useState('')
  
  /** @type {boolean} Whether audio is currently being processed */
  const [isProcessing, setIsProcessing] = useState(false)
  
  /** @type {number} Export progress percentage (0-100) */
  const [progress, setProgress] = useState(0)
  
  /** 
   * Pitch shifting configuration
   * @type {{startPitch: number, endPitch: number, steps: number}}
   */
  const [settings, setSettings] = useState({
    startPitch: 0,   // Starting pitch in semitones (0 = original)
    endPitch: 24,    // Ending pitch in semitones (+24 = 2 octaves up)
    steps: 25,       // Total number of files to generate
  })
  
  // ============================================
  // Refs
  // ============================================
  
  /** Reference to the audio preview element */
  const audioRef = useRef(null)
  
  /** Reference to the hidden file input element */
  const fileInputRef = useRef(null)

  // ============================================
  // File Upload Handlers
  // ============================================

  /**
   * Handles file selection via the file input element.
   * Creates an object URL for preview and stores the file for processing.
   * 
   * @param {React.ChangeEvent<HTMLInputElement>} event - The change event
   */
  const handleFileUpload = useCallback((event) => {
    const file = event.target.files[0]
    if (file) {
      // Clean up previous URL to prevent memory leaks
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl)
      }
      
      setAudioFile(file)
      setFileName(file.name)
      const url = URL.createObjectURL(file)
      setAudioUrl(url)
    }
  }, [audioUrl])

  /**
   * Handles file drop on the drop zone.
   * Validates that the dropped file is an audio file.
   * 
   * @param {React.DragEvent} event - The drop event
   */
  const handleDrop = useCallback((event) => {
    event.preventDefault()
    event.stopPropagation()
    
    const file = event.dataTransfer.files[0]
    if (file && file.type.startsWith('audio/')) {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl)
      }
      
      setAudioFile(file)
      setFileName(file.name)
      const url = URL.createObjectURL(file)
      setAudioUrl(url)
    }
  }, [audioUrl])

  /**
   * Prevents default drag over behavior to enable drop.
   * 
   * @param {React.DragEvent} event - The drag over event
   */
  const handleDragOver = useCallback((event) => {
    event.preventDefault()
    event.stopPropagation()
  }, [])

  // ============================================
  // Audio Processing Functions
  // ============================================

  /**
   * Calculates the array of pitch values to generate.
   * Linearly interpolates between startPitch and endPitch.
   * 
   * @returns {number[]} Array of pitch values in semitones
   * 
   * @example
   * // With settings: { startPitch: 0, endPitch: 12, steps: 3 }
   * // Returns: [0, 6, 12]
   */
  const calculatePitches = () => {
    const { startPitch, endPitch, steps } = settings
    const pitches = []
    const stepSize = (endPitch - startPitch) / (steps - 1)
    
    for (let i = 0; i < steps; i++) {
      // Round to 1 decimal place for cleaner values
      pitches.push(Math.round((startPitch + (stepSize * i)) * 10) / 10)
    }
    
    return pitches
  }

  /**
   * Processes an audio buffer with pitch shifting and converts to mono.
   * Uses Web Audio API's OfflineAudioContext for non-realtime rendering.
   * 
   * @param {AudioBuffer} audioBuffer - The source audio buffer to process
   * @param {number} pitchShift - Pitch shift amount in semitones
   * @returns {Promise<AudioBuffer>} The processed mono audio buffer
   * 
   * @description
   * The pitch shifting is achieved using the `detune` property of
   * AudioBufferSourceNode, which accepts values in cents (100 cents = 1 semitone).
   * 
   * For stereo input, channels are mixed down to mono using a
   * ChannelSplitter -> ChannelMerger -> Gain node chain, with gain
   * normalized to prevent clipping.
   */
  const processAudio = async (audioBuffer, pitchShift) => {
    const duration = audioBuffer.duration
    const sampleRate = audioBuffer.sampleRate

    // Create offline context for non-realtime rendering
    // Output is always mono (1 channel)
    const offlineContext = new OfflineAudioContext(
      1, // Force mono output
      Math.ceil(duration * sampleRate),
      sampleRate
    )

    // Create buffer source node
    const source = offlineContext.createBufferSource()
    source.buffer = audioBuffer

    // Apply pitch shift using detune (100 cents = 1 semitone)
    source.detune.value = pitchShift * 100

    // Handle stereo to mono conversion
    if (audioBuffer.numberOfChannels > 1) {
      // Split stereo into separate channels
      const splitter = offlineContext.createChannelSplitter(audioBuffer.numberOfChannels)
      // Merge all channels into a single mono channel
      const merger = offlineContext.createChannelMerger(1)
      // Normalize gain to prevent clipping when mixing channels
      const gainNode = offlineContext.createGain()
      gainNode.gain.value = 1 / audioBuffer.numberOfChannels

      // Connect the audio graph: source -> splitter -> merger -> gain -> output
      source.connect(splitter)
      for (let i = 0; i < audioBuffer.numberOfChannels; i++) {
        splitter.connect(merger, i, 0)
      }
      merger.connect(gainNode)
      gainNode.connect(offlineContext.destination)
    } else {
      // Mono input: connect directly
      source.connect(offlineContext.destination)
    }

    source.start(0)

    // Render the audio offline and return the result
    const renderedBuffer = await offlineContext.startRendering()
    return renderedBuffer
  }

  /**
   * Converts an AudioBuffer to an MP3 blob using lamejs encoder.
   * 
   * @param {AudioBuffer} buffer - The audio buffer to encode (must be mono)
   * @returns {Blob} MP3 audio blob ready for download
   * 
   * @description
   * Encoding process:
   * 1. Extract float32 samples from the audio buffer
   * 2. Convert to 16-bit PCM integers (required by MP3 encoder)
   * 3. Encode in chunks using lamejs Mp3Encoder
   * 4. Flush remaining data and combine into a blob
   * 
   * Output: 192kbps mono MP3
   */
  const audioBufferToMp3 = (buffer) => {
    const sampleRate = buffer.sampleRate
    const samples = buffer.getChannelData(0) // Get mono channel data
    
    // Convert float32 samples (-1.0 to 1.0) to 16-bit PCM integers
    const pcmSamples = new Int16Array(samples.length)
    for (let i = 0; i < samples.length; i++) {
      // Clamp values to valid range
      const s = Math.max(-1, Math.min(1, samples[i]))
      // Convert to 16-bit signed integer
      pcmSamples[i] = s < 0 ? s * 0x8000 : s * 0x7FFF
    }

    // Initialize MP3 encoder: 1 channel (mono), sample rate, 192kbps bitrate
    const mp3Encoder = new Mp3Encoder(1, sampleRate, 192)
    const mp3Data = []
    
    // Encode in blocks (1152 samples is optimal for MP3 encoding)
    const blockSize = 1152
    for (let i = 0; i < pcmSamples.length; i += blockSize) {
      const chunk = pcmSamples.subarray(i, i + blockSize)
      const mp3buf = mp3Encoder.encodeBuffer(chunk)
      if (mp3buf.length > 0) {
        mp3Data.push(mp3buf)
      }
    }
    
    // Flush any remaining encoded data
    const mp3buf = mp3Encoder.flush()
    if (mp3buf.length > 0) {
      mp3Data.push(mp3buf)
    }

    // Combine all MP3 chunks into a single blob
    return new Blob(mp3Data, { type: 'audio/mp3' })
  }

  /**
   * Triggers a browser download for a blob.
   * Creates a temporary anchor element to initiate the download.
   * 
   * @param {Blob} blob - The blob to download
   * @param {string} filename - The filename for the downloaded file
   */
  const downloadBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url) // Clean up to prevent memory leaks
  }

  /**
   * Main export handler - processes and downloads all pitch-shifted versions.
   * 
   * @async
   * @description
   * Export workflow:
   * 1. Initialize audio context (requires user interaction for autoplay policy)
   * 2. Decode the uploaded audio file
   * 3. Calculate all pitch values to generate
   * 4. For each pitch value:
   *    - Process audio with pitch shift
   *    - Encode to MP3
   *    - Trigger download
   * 5. Clean up resources
   * 
   * Files are named sequentially: step_01.mp3, step_02.mp3, etc.
   * A small delay between downloads prevents browser blocking.
   */
  const handleExport = async () => {
    if (!audioFile) return

    setIsProcessing(true)
    setProgress(0)

    try {
      // Initialize Tone.js audio context (handles browser autoplay policy)
      await Tone.start()

      // Read the uploaded file as an ArrayBuffer
      const arrayBuffer = await audioFile.arrayBuffer()
      
      // Decode audio data using Web Audio API
      const audioContext = new AudioContext()
      const audioBuffer = await audioContext.decodeAudioData(arrayBuffer)
      
      // Calculate all pitch values to generate
      const pitches = calculatePitches()

      // Process and export each pitch version
      for (let i = 0; i < pitches.length; i++) {
        const pitch = pitches[i]
        
        // Update progress (halfway point while processing)
        setProgress(Math.round(((i + 0.5) / pitches.length) * 100))

        // Apply pitch shift and convert to mono
        const processedBuffer = await processAudio(audioBuffer, pitch)
        
        // Encode to MP3 and trigger download
        const mp3Blob = audioBufferToMp3(processedBuffer)
        const stepNumber = String(i + 1).padStart(2, '0')
        const outputFilename = `step_${stepNumber}.mp3`
        
        downloadBlob(mp3Blob, outputFilename)
        
        // Update progress (complete for this file)
        setProgress(Math.round(((i + 1) / pitches.length) * 100))
        
        // Brief delay between downloads to prevent browser blocking
        await new Promise(resolve => setTimeout(resolve, 300))
      }

      // Clean up audio context
      audioContext.close()
    } catch (error) {
      console.error('Error processing audio:', error)
      alert('Error processing audio. Please try a different file.')
    } finally {
      setIsProcessing(false)
      setProgress(0)
    }
  }

  /**
   * Clears the currently loaded audio file and resets the UI.
   * Properly revokes the object URL to prevent memory leaks.
   */
  const clearFile = () => {
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl)
    }
    setAudioFile(null)
    setAudioUrl(null)
    setFileName('')
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  // Calculate pitch values for the preview display
  const pitchPreview = calculatePitches()

  // ============================================
  // Render
  // ============================================
  
  return (
    <div className="app">
      <header className="header">
        <h1>Pitch Changer</h1>
        <p className="subtitle">Create buildup effects with pitch-shifted audio</p>
      </header>

      <main className="main">
        {/* Upload Section */}
        <section className="upload-section">
          <div 
            className={`drop-zone ${audioFile ? 'has-file' : ''}`}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onClick={() => fileInputRef.current?.click()}
          >
            {audioFile ? (
              <div className="file-info">
                <span className="file-icon">🎵</span>
                <span className="file-name">{fileName}</span>
                <button 
                  className="clear-btn"
                  onClick={(e) => {
                    e.stopPropagation()
                    clearFile()
                  }}
                >
                  ✕
                </button>
              </div>
            ) : (
              <>
                <span className="upload-icon">📁</span>
                <p>Drop an audio file here or click to browse</p>
                <span className="formats">Supports MP3, OGG, WAV, M4A, and more</span>
              </>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              onChange={handleFileUpload}
              className="file-input"
            />
          </div>
        </section>

        {/* Audio Preview */}
        {audioUrl && (
          <section className="preview-section">
            <h2>Preview</h2>
            <audio ref={audioRef} src={audioUrl} controls className="audio-player" />
          </section>
        )}

        {/* Settings Section */}
        <section className="settings-section">
          <h2>Pitch Settings</h2>
          
          <div className="settings-grid">
            <div className="setting-group">
              <label htmlFor="startPitch">
                Start Pitch (semitones)
                <span className="setting-value">{settings.startPitch}</span>
              </label>
              <input
                id="startPitch"
                type="range"
                min="-24"
                max="24"
                value={settings.startPitch}
                onChange={(e) => setSettings(s => ({ ...s, startPitch: parseInt(e.target.value) }))}
                className="slider"
              />
            </div>

            <div className="setting-group">
              <label htmlFor="endPitch">
                End Pitch (semitones)
                <span className="setting-value">{settings.endPitch}</span>
              </label>
              <input
                id="endPitch"
                type="range"
                min="-24"
                max="24"
                value={settings.endPitch}
                onChange={(e) => setSettings(s => ({ ...s, endPitch: parseInt(e.target.value) }))}
                className="slider"
              />
            </div>

            <div className="setting-group">
              <label htmlFor="steps">
                Number of Versions
                <span className="setting-value">{settings.steps}</span>
              </label>
              <input
                id="steps"
                type="range"
                min="2"
                max="50"
                value={settings.steps}
                onChange={(e) => setSettings(s => ({ ...s, steps: parseInt(e.target.value) }))}
                className="slider"
              />
            </div>
          </div>

          <div className="pitch-preview">
            <h3>Output Preview</h3>
            <div className="pitch-tags">
              {pitchPreview.slice(0, 5).map((pitch, index) => (
                <span key={index} className="pitch-tag">
                  step_{String(index + 1).padStart(2, '0')}.mp3 ({pitch >= 0 ? `+${pitch}` : pitch} st)
                </span>
              ))}
              {settings.steps > 5 && (
                <span className="pitch-tag pitch-tag-more">
                  ... +{settings.steps - 5} more
                </span>
              )}
            </div>
            <p className="pitch-description">
              {settings.steps} mono MP3 files will be exported (step_01.mp3 to step_{String(settings.steps).padStart(2, '0')}.mp3), 
              from {settings.startPitch} to {settings.endPitch} semitones
            </p>
          </div>
        </section>

        {/* Export Section */}
        <section className="export-section">
          <button
            className="export-btn"
            onClick={handleExport}
            disabled={!audioFile || isProcessing}
          >
            {isProcessing ? (
              <>
                <span className="spinner"></span>
                Processing... {progress}%
              </>
            ) : (
              <>
                <span>🎛️</span>
                Export All Versions
              </>
            )}
          </button>
          
          {isProcessing && (
            <div className="progress-bar">
              <div 
                className="progress-fill" 
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
        </section>
      </main>

      <footer className="footer">
        <p>All processing happens in your browser. No files are uploaded to any server.</p>
      </footer>
    </div>
  )
}

export default App
