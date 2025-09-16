#!/usr/bin/env node

/**
 * Tidal Web App OSC Bridge Server
 * 
 * This Node.js server acts as a bridge between the web browser and SuperDirt,
 * converting WebSocket messages to OSC messages that SuperDirt can understand.
 * 
 * Requirements:
 * - Node.js
 * - npm install ws node-osc
 * - SuperDirt running and listening on port 57120
 */

const WebSocket = require('ws');
const osc = require('node-osc');
const http = require('http');
const fs = require('fs');
const path = require('path');

class TidalOSCBridge {
    constructor() {
        this.port = 8080;
        this.oscPort = 57120;
        this.oscHost = '127.0.0.1';
        
        // OSC client to send messages to SuperDirt
        this.oscClient = new osc.Client(this.oscHost, this.oscPort);
        
        // WebSocket server for browser communication
        this.wss = null;
        
        // HTTP server for serving static files
        this.httpServer = null;
        
        // Track active patterns
        this.activePatterns = new Map();
        
        this.init();
    }

    init() {
        this.createHttpServer();
        this.createWebSocketServer();
        console.log(`🎵 Tidal OSC Bridge starting...`);
        console.log(`📡 WebSocket server: ws://localhost:${this.port}`);
        console.log(`🎛️  OSC target: ${this.oscHost}:${this.oscPort}`);
        console.log(`🌐 Web interface: http://localhost:${this.port}`);
    }

    createHttpServer() {
        this.httpServer = http.createServer((req, res) => {
            // Serve static files
            let filePath = req.url === '/' ? '/index.html' : req.url;
            const fullPath = path.join(__dirname, filePath);
            
            // Security check - don't serve files outside our directory
            if (!fullPath.startsWith(__dirname)) {
                res.writeHead(403);
                res.end('Forbidden');
                return;
            }

            fs.readFile(fullPath, (err, data) => {
                if (err) {
                    res.writeHead(404);
                    res.end('File not found');
                    return;
                }

                // Set content type based on file extension
                const ext = path.extname(fullPath);
                const contentTypes = {
                    '.html': 'text/html',
                    '.js': 'application/javascript',
                    '.css': 'text/css',
                    '.json': 'application/json'
                };

                res.writeHead(200, {
                    'Content-Type': contentTypes[ext] || 'text/plain'
                });
                res.end(data);
            });
        });

        this.httpServer.listen(this.port, () => {
            console.log(`HTTP server listening on port ${this.port}`);
        });
    }

    createWebSocketServer() {
        this.wss = new WebSocket.Server({ 
            server: this.httpServer,
            path: '/tidal'
        });

        this.wss.on('connection', (ws) => {
            console.log('🔌 Client connected');
            
            // Send connection confirmation
            ws.send(JSON.stringify({
                type: 'connected',
                message: 'Connected to Tidal OSC Bridge'
            }));

            ws.on('message', (message) => {
                try {
                    const data = JSON.parse(message);
                    this.handleMessage(ws, data);
                } catch (err) {
                    console.error('Error parsing message:', err);
                    ws.send(JSON.stringify({
                        type: 'error',
                        message: 'Invalid message format'
                    }));
                }
            });

            ws.on('close', () => {
                console.log('🔌 Client disconnected');
            });

            ws.on('error', (err) => {
                console.error('WebSocket error:', err);
            });
        });
    }

    handleMessage(ws, data) {
        console.log('📨 Received:', data);

        switch (data.type) {
            case 'pattern':
                this.handlePattern(ws, data);
                break;
            
            case 'tempo':
                this.handleTempo(ws, data);
                break;
            
            case 'hush':
                this.handleHush(ws);
                break;
            
            case 'ping':
                ws.send(JSON.stringify({ type: 'pong' }));
                break;
            
            default:
                ws.send(JSON.stringify({
                    type: 'error',
                    message: `Unknown message type: ${data.type}`
                }));
        }
    }

    handlePattern(ws, data) {
        const { slotId, pattern } = data;
        
        if (!slotId || pattern === undefined) {
            ws.send(JSON.stringify({
                type: 'error',
                message: 'Missing slotId or pattern'
            }));
            return;
        }

        console.log(`🎵 Pattern d${slotId}: ${pattern}`);

        // Store the pattern
        if (pattern === 'silence' || pattern === '') {
            this.activePatterns.delete(slotId);
        } else {
            this.activePatterns.set(slotId, pattern);
        }

        // Convert to SuperDirt OSC format
        // SuperDirt expects messages in the format:
        // /play with parameters as a bundle
        this.sendPatternToSuperDirt(slotId, pattern);

        // Confirm to client
        ws.send(JSON.stringify({
            type: 'pattern_sent',
            slotId,
            pattern
        }));
    }

    handleTempo(ws, data) {
        const { bpm } = data;
        
        if (!bpm || bpm <= 0) {
            ws.send(JSON.stringify({
                type: 'error',
                message: 'Invalid BPM value'
            }));
            return;
        }

        console.log(`🥁 Setting tempo: ${bpm} BPM`);

        // Convert BPM to CPS (cycles per second)
        // Tidal typically uses 4/4 time, so 1 cycle = 4 beats
        const cps = bpm / 60 / 4;

        // Send tempo change to SuperDirt
        this.oscClient.send('/tidal/tempo', cps, (err) => {
            if (err) {
                console.error('OSC send error:', err);
                ws.send(JSON.stringify({
                    type: 'error',
                    message: 'Failed to send tempo to SuperDirt'
                }));
            } else {
                ws.send(JSON.stringify({
                    type: 'tempo_set',
                    bpm,
                    cps
                }));
            }
        });
    }

    handleHush(ws) {
        console.log('🔇 Hushing all patterns');

        // Clear all stored patterns
        this.activePatterns.clear();

        // Send hush command to SuperDirt
        this.oscClient.send('/tidal/hush', (err) => {
            if (err) {
                console.error('OSC send error:', err);
                ws.send(JSON.stringify({
                    type: 'error',
                    message: 'Failed to send hush to SuperDirt'
                }));
            } else {
                ws.send(JSON.stringify({
                    type: 'hushed'
                }));
            }
        });
    }

    sendPatternToSuperDirt(slotId, pattern) {
        // This is a simplified version. In a full implementation,
        // you would need to parse the Tidal pattern and convert it
        // to the appropriate OSC messages that SuperDirt expects.
        
        if (pattern === 'silence' || pattern === '') {
            // Send silence/stop message
            this.oscClient.send('/play', {
                type: 's',
                value: 'silence'
            }, {
                type: 'i',
                value: slotId
            });
        } else {
            // For demo purposes, we'll send a basic pattern
            // In reality, you'd need a full Tidal parser here
            this.sendBasicPattern(slotId, pattern);
        }
    }

    sendBasicPattern(slotId, pattern) {
        // Very basic pattern parsing for demo
        // This only handles simple sound patterns like s "bd sd"
        
        const soundMatch = pattern.match(/s\s+"([^"]+)"/);
        if (soundMatch) {
            const sounds = soundMatch[1].split(/\s+/);
            
            // Send each sound as a separate OSC message
            sounds.forEach((sound, index) => {
                if (sound && sound !== '~') { // ~ means rest in Tidal
                    setTimeout(() => {
                        this.oscClient.send('/play', {
                            type: 's',
                            value: sound
                        }, {
                            type: 'i',
                            value: slotId
                        }, {
                            type: 'f',
                            value: index / sounds.length // Simple timing
                        });
                    }, index * 100); // Basic timing
                }
            });
        } else {
            // Send raw pattern - SuperDirt might handle it
            this.oscClient.send('/tidal/pattern', {
                type: 's',
                value: pattern
            }, {
                type: 'i',
                value: slotId
            });
        }
    }
}

// Start the server
if (require.main === module) {
    new TidalOSCBridge();
}

module.exports = TidalOSCBridge;
