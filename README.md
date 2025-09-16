# 🎵 Tidal Web Sequencer

A web-based pattern sequencer for TidalCycles that allows you to live code algorithmic patterns directly in your browser.

![Tidal Web Sequencer](screenshot.png)

## Features

- **Web-based interface** - No need to install complex editors
- **8 pattern slots** (d1-d8) for multi-layered compositions  
- **Real-time pattern editing** with Tidal's mini-notation
- **Tempo control** with BPM adjustment
- **Pattern examples** to get you started quickly
- **OSC communication** with SuperDirt for audio output
- **Keyboard shortcuts** for efficient live coding

## Quick Start

### Prerequisites

1. **SuperDirt** - Install and run SuperDirt in SuperCollider
2. **Node.js** - Version 14 or higher

### Installation

1. Clone or download this app:
```bash
cd tidal-web-app
```

2. Install dependencies:
```bash
npm install
```

3. Start SuperDirt in SuperCollider:
```supercollider
SuperDirt.start
```

4. Start the web server:
```bash
npm start
```

5. Open your browser to: http://localhost:8080

## Usage

### Basic Patterns

Try these example patterns in any slot (d1-d8):

```tidal
s "bd sd bd sd"                    -- Basic kick and snare
s "bd*2 sd bd [cp cp]"            -- Subdivisions and grouping  
s "bd sd bd sd" # speed "1 2 1 0.5" -- Speed variations
s "[bd bd] [sd cp] [bd sd] [cp bd]" # gain "0.8" -- Complex rhythm
```

### Controls

- **Play button** - Execute the pattern in that slot
- **Stop button** - Silence the pattern  
- **Solo button** - Play only this pattern (mute others)
- **BPM slider** - Adjust global tempo
- **Hush All** - Stop all patterns immediately

### Keyboard Shortcuts

- `Ctrl + Enter` - Play the current pattern
- `Ctrl + 1-8` - Focus on pattern slot d1-d8
- `Space` - Hush all patterns (when not typing)

### Pattern Examples

Click any example pattern to try it immediately:

- **Basic rhythms** - Simple kick/snare patterns
- **Subdivisions** - Complex timing with `*` and `[]`
- **Effects** - Adding `# speed`, `# gain`, etc.
- **Euclidean rhythms** - Using `(3,8)` notation
- **Continuous patterns** - Sine waves and ranges

## How It Works

```
Browser ←→ WebSocket ←→ Node.js Server ←→ OSC ←→ SuperDirt ←→ Audio
```

1. **Web Interface** - HTML/CSS/JavaScript frontend
2. **WebSocket Bridge** - Node.js server converts messages
3. **OSC Communication** - Sends patterns to SuperDirt
4. **Audio Engine** - SuperDirt/SuperCollider plays the sounds

## Architecture

### Frontend (`app.js`)
- Pattern input validation
- WebSocket communication  
- UI state management
- Keyboard shortcuts

### Backend (`server.js`)
- WebSocket server
- OSC message conversion
- Static file serving
- Pattern parsing (basic)

### Communication Protocol

WebSocket messages use JSON format:

```javascript
// Play a pattern
{
  "type": "pattern",
  "slotId": 1,
  "pattern": "s \"bd sd bd sd\""
}

// Set tempo
{
  "type": "tempo", 
  "bpm": 120
}

// Hush all
{
  "type": "hush"
}
```

## Development

### Running in Development Mode

```bash
npm run dev  # Uses nodemon for auto-restart
```

### Project Structure

```
tidal-web-app/
├── index.html      # Main web interface
├── app.js          # Frontend JavaScript
├── server.js       # Node.js WebSocket/OSC bridge
├── package.json    # Dependencies and scripts
└── README.md       # This file
```

### Extending the App

To add new features:

1. **Frontend** - Modify `app.js` and `index.html`
2. **Backend** - Add message handlers in `server.js`
3. **OSC** - Extend `sendPatternToSuperDirt()` for complex patterns

## Limitations & Future Improvements

### Current Limitations
- **Basic pattern parsing** - Only handles simple `s "..."` patterns
- **No full Tidal evaluation** - Missing advanced functions
- **Simplified OSC** - Doesn't use full SuperDirt protocol

### Planned Features
- [ ] Full Tidal pattern parser integration
- [ ] Pattern visualization
- [ ] Recording/playback
- [ ] Collaborative editing
- [ ] Mobile-responsive design
- [ ] Pattern library/sharing

## Troubleshooting

### Common Issues

**"Disconnected from SuperDirt"**
- Ensure SuperDirt is running in SuperCollider
- Check that port 57120 is available
- Restart the Node.js server

**"Pattern not playing"**
- Verify pattern syntax (balanced quotes/brackets)
- Check SuperCollider post window for errors
- Try simpler patterns first

**"WebSocket connection failed"**
- Ensure Node.js server is running
- Check browser console for errors
- Try refreshing the page

### Debug Mode

Enable debug logging:
```bash
DEBUG=* npm start
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test with SuperDirt
5. Submit a pull request

## License

GPL-3.0 - Same as TidalCycles

## Resources

- [TidalCycles Documentation](https://tidalcycles.org/)
- [SuperDirt Installation](https://github.com/musikinformatik/SuperDirt)
- [Tidal Mini-notation Reference](https://tidalcycles.org/docs/reference/mini_notation/)
- [Live Coding Community](https://toplap.org/)

---

**Happy live coding! 🎵✨**
