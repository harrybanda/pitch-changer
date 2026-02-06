# Pitch Changer

A browser-based audio pitch shifter that generates multiple pitch-shifted versions of an audio file. Perfect for creating buildup effects, sound design, and audio experimentation.

## Features

- **Drag & Drop Upload** - Upload audio files by dragging and dropping or clicking to browse
- **Multiple Format Support** - Works with MP3, WAV, OGG, M4A, and other browser-supported audio formats
- **Batch Export** - Generate multiple pitch-shifted versions in a single click
- **Mono Output** - All exported files are converted to mono for consistency
- **MP3 Export** - Files are exported as MP3 (192kbps) for smaller file sizes
- **Sequential Naming** - Output files are named `step_01.mp3`, `step_02.mp3`, etc.
- **Configurable Range** - Adjust start pitch, end pitch, and number of versions
- **Privacy-First** - All processing happens locally in your browser; no files are uploaded to any server

## Installation

### Prerequisites

- Node.js 18+ 
- npm or yarn

### Setup

```bash
# Clone or navigate to the project directory
cd pitch-changer

# Install dependencies
npm install

# Start development server
npm run dev
```

The app will be available at `http://localhost:5173` (or the next available port).

### Production Build

```bash
# Build for production
npm run build

# Preview production build
npm run preview
```

## Usage

1. **Upload an Audio File**
   - Drag and drop an audio file onto the upload area, or click to browse
   - Supported formats: MP3, WAV, OGG, M4A, FLAC, and more

2. **Configure Pitch Settings**
   - **Start Pitch**: The pitch of the first exported file (in semitones)
   - **End Pitch**: The pitch of the last exported file (in semitones)
   - **Number of Versions**: How many files to generate (2-50)

3. **Preview** (Optional)
   - Use the audio player to listen to your original file before processing

4. **Export**
   - Click "Export All Versions" to process and download all pitch-shifted files
   - Files will be downloaded sequentially as `step_01.mp3`, `step_02.mp3`, etc.

## Configuration Options

| Setting | Range | Default | Description |
|---------|-------|---------|-------------|
| Start Pitch | -24 to +24 | 0 | Starting pitch offset in semitones |
| End Pitch | -24 to +24 | +24 | Ending pitch offset in semitones |
| Number of Versions | 2 to 50 | 25 | Total files to generate |

### Pitch Reference

- **0 semitones** = Original pitch
- **+12 semitones** = One octave up
- **-12 semitones** = One octave down
- **+24 semitones** = Two octaves up
- **-24 semitones** = Two octaves down

## Use Cases

### Buildup Effect
Set start pitch to `0` and end pitch to `+12` or `+24`. This creates files that progressively rise in pitch, perfect for EDM buildups and transitions.

### Dropdown Effect
Set start pitch to `+12` and end pitch to `0`. This creates files that progressively lower in pitch.

### Subtle Variations
Set a narrow range like `-2` to `+2` with many steps to create subtle pitch variations of a sound.

## Technical Details

### Audio Processing Pipeline

1. **File Loading** - Audio file is read as an ArrayBuffer
2. **Decoding** - Web Audio API decodes the audio to an AudioBuffer
3. **Pitch Shifting** - Uses the `detune` property of AudioBufferSourceNode (in cents)
4. **Mono Conversion** - Stereo files are mixed down to mono using ChannelSplitter/Merger
5. **MP3 Encoding** - Uses lamejs to encode the processed audio as MP3
6. **Download** - Files are downloaded via programmatic anchor click

### Dependencies

- **React 18** - UI framework
- **Vite** - Build tool and dev server
- **Tone.js** - Audio context initialization
- **@breezystack/lamejs** - MP3 encoding in the browser

### Browser Compatibility

Works in all modern browsers that support:
- Web Audio API
- OfflineAudioContext
- ES Modules

Tested in: Chrome, Firefox, Safari, Edge

## Project Structure

```
pitch-changer/
├── src/
│   ├── App.jsx        # Main application component
│   ├── main.jsx       # React entry point
│   └── index.css      # Styles
├── index.html         # HTML template
├── package.json       # Dependencies and scripts
├── vite.config.js     # Vite configuration
└── README.md          # This file
```

## Limitations

- **Processing Time** - Large files or many versions may take time to process
- **Browser Memory** - Very long audio files may hit browser memory limits
- **Pitch Quality** - Extreme pitch shifts (beyond ±12 semitones) may introduce artifacts
- **Sample Rate** - Output maintains the original file's sample rate

## License

MIT License - Feel free to use, modify, and distribute.

## Contributing

Contributions are welcome! Feel free to submit issues and pull requests.
