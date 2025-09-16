class TidalSequencer {
    constructor() {
        this.isConnected = false;
        this.currentBPM = 120;
        this.activeSlots = new Set();
        this.websocket = null;
        this.patternSlots = [];
        this.reconnectInterval = null;
        
        this.init();
    }

    init() {
        this.createPatternSlots();
        this.setupEventListeners();
        this.setupExamples();
        this.updateTempoDisplay();
        this.connectWebSocket();
    }

    createPatternSlots() {
        const slotsContainer = document.getElementById('patternSlots');
        
        // Create 8 pattern slots (d1-d8)
        for (let i = 1; i <= 8; i++) {
            const slot = this.createPatternSlot(i);
            this.patternSlots.push(slot);
            slotsContainer.appendChild(slot.element);
        }
    }

    createPatternSlot(id) {
        const slotDiv = document.createElement('div');
        slotDiv.className = 'pattern-slot';
        slotDiv.innerHTML = `
            <div class="slot-header">
                <div class="slot-title">d${id}</div>
                <div class="slot-controls">
                    <button class="btn" data-action="play" data-slot="${id}">Play</button>
                    <button class="btn" data-action="stop" data-slot="${id}">Stop</button>
                    <button class="btn" data-action="solo" data-slot="${id}">Solo</button>
                </div>
            </div>
            <textarea 
                class="pattern-input" 
                placeholder='Enter Tidal pattern... e.g., s "bd sd bd sd"'
                data-slot="${id}"
            ></textarea>
        `;

        const textarea = slotDiv.querySelector('.pattern-input');
        const playBtn = slotDiv.querySelector('[data-action="play"]');
        const stopBtn = slotDiv.querySelector('[data-action="stop"]');
        const soloBtn = slotDiv.querySelector('[data-action="solo"]');

        return {
            id,
            element: slotDiv,
            textarea,
            playBtn,
            stopBtn,
            soloBtn,
            isActive: false,
            isSolo: false,
            pattern: ''
        };
    }

    setupEventListeners() {
        // Connect button
        document.getElementById('connectBtn').addEventListener('click', () => {
            this.toggleConnection();
        });

        // BPM control
        document.getElementById('bpm').addEventListener('input', (e) => {
            this.setBPM(parseInt(e.target.value));
        });

        // Hush button
        document.getElementById('hushBtn').addEventListener('click', () => {
            this.hushAll();
        });

        // Pattern slot controls
        document.addEventListener('click', (e) => {
            if (e.target.dataset.action) {
                const action = e.target.dataset.action;
                const slotId = parseInt(e.target.dataset.slot);
                this.handleSlotAction(action, slotId);
            }
        });

        // Pattern input changes
        document.addEventListener('input', (e) => {
            if (e.target.classList.contains('pattern-input')) {
                const slotId = parseInt(e.target.dataset.slot);
                const pattern = e.target.value;
                this.updatePattern(slotId, pattern);
            }
        });

        // Enter key to play pattern
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && e.ctrlKey && e.target.classList.contains('pattern-input')) {
                const slotId = parseInt(e.target.dataset.slot);
                this.playPattern(slotId);
            }
        });
    }

    setupExamples() {
        document.querySelectorAll('.example').forEach(example => {
            example.addEventListener('click', () => {
                const pattern = example.dataset.pattern;
                // Find first available slot or use d1
                const availableSlot = this.patternSlots.find(slot => !slot.isActive) || this.patternSlots[0];
                availableSlot.textarea.value = pattern;
                this.updatePattern(availableSlot.id, pattern);
                this.playPattern(availableSlot.id);
            });
        });
    }

    connectWebSocket() {
        try {
            const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            const wsUrl = `${protocol}//${window.location.host}/tidal`;
            
            this.websocket = new WebSocket(wsUrl);
            
            this.websocket.onopen = () => {
                console.log('🔌 Connected to Tidal server');
                this.isConnected = true;
                this.updateConnectionStatus();
                document.getElementById('connectBtn').textContent = 'Disconnect';
                
                // Clear reconnect interval if it exists
                if (this.reconnectInterval) {
                    clearInterval(this.reconnectInterval);
                    this.reconnectInterval = null;
                }
            };

            this.websocket.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    this.handleServerMessage(data);
                } catch (err) {
                    console.error('Error parsing server message:', err);
                }
            };

            this.websocket.onclose = () => {
                console.log('🔌 Disconnected from Tidal server');
                this.isConnected = false;
                this.updateConnectionStatus();
                document.getElementById('connectBtn').textContent = 'Connect to SuperDirt';
                
                // Auto-reconnect after 3 seconds
                if (!this.reconnectInterval) {
                    this.reconnectInterval = setInterval(() => {
                        console.log('🔄 Attempting to reconnect...');
                        this.connectWebSocket();
                    }, 3000);
                }
            };

            this.websocket.onerror = (error) => {
                console.error('WebSocket error:', error);
                this.isConnected = false;
                this.updateConnectionStatus();
            };

        } catch (err) {
            console.error('Failed to create WebSocket connection:', err);
            this.isConnected = false;
            this.updateConnectionStatus();
        }
    }

    handleServerMessage(data) {
        console.log('📨 Server message:', data);
        
        switch (data.type) {
            case 'connected':
                console.log('✅ Server confirmed connection');
                break;
            
            case 'pattern_sent':
                console.log(`✅ Pattern sent to d${data.slotId}`);
                break;
            
            case 'tempo_set':
                console.log(`✅ Tempo set to ${data.bpm} BPM`);
                break;
            
            case 'hushed':
                console.log('✅ All patterns hushed');
                break;
            
            case 'error':
                console.error('❌ Server error:', data.message);
                alert(`Server error: ${data.message}`);
                break;
            
            case 'pong':
                // Response to ping - connection is alive
                break;
        }
    }

    sendToServer(message) {
        if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
            this.websocket.send(JSON.stringify(message));
            return true;
        } else {
            console.error('WebSocket not connected');
            alert('Not connected to server. Please check connection.');
            return false;
        }
    }

    toggleConnection() {
        if (this.isConnected) {
            this.disconnect();
        } else {
            this.connectWebSocket();
        }
    }

    disconnect() {
        if (this.websocket) {
            this.websocket.close();
        }
        
        if (this.reconnectInterval) {
            clearInterval(this.reconnectInterval);
            this.reconnectInterval = null;
        }
        
        this.isConnected = false;
        this.hushAll();
        this.updateConnectionStatus();
        document.getElementById('connectBtn').textContent = 'Connect to SuperDirt';
        console.log('Disconnected from server');
    }

    updateConnectionStatus() {
        const status = document.getElementById('status');
        if (this.isConnected) {
            status.className = 'status connected';
            status.textContent = 'Connected to SuperDirt';
        } else {
            status.className = 'status disconnected';
            status.textContent = 'Disconnected from SuperDirt';
        }
    }

    setBPM(bpm) {
        this.currentBPM = bpm;
        this.updateTempoDisplay();
        
        if (this.isConnected) {
            this.sendToServer({
                type: 'tempo',
                bpm: bpm
            });
        }
    }

    updateTempoDisplay() {
        document.getElementById('tempoDisplay').textContent = `${this.currentBPM} BPM`;
    }

    handleSlotAction(action, slotId) {
        switch (action) {
            case 'play':
                this.playPattern(slotId);
                break;
            case 'stop':
                this.stopPattern(slotId);
                break;
            case 'solo':
                this.toggleSolo(slotId);
                break;
        }
    }

    updatePattern(slotId, pattern) {
        const slot = this.patternSlots[slotId - 1];
        slot.pattern = pattern;
    }

    playPattern(slotId) {
        if (!this.isConnected) {
            alert('Please connect to SuperDirt first');
            return;
        }

        const slot = this.patternSlots[slotId - 1];
        const pattern = slot.pattern.trim();
        
        if (!pattern) {
            alert('Please enter a pattern first');
            return;
        }

        console.log(`Playing pattern on d${slotId}: ${pattern}`);
        
        // Validate basic Tidal syntax
        if (!this.validatePattern(pattern)) {
            alert('Invalid pattern syntax - check your quotes and brackets');
            return;
        }

        // Mark slot as active
        slot.isActive = true;
        slot.element.classList.add('active');
        this.activeSlots.add(slotId);

        // Send to server
        this.sendToServer({
            type: 'pattern',
            slotId: slotId,
            pattern: pattern
        });
    }

    stopPattern(slotId) {
        const slot = this.patternSlots[slotId - 1];
        slot.isActive = false;
        slot.element.classList.remove('active');
        this.activeSlots.delete(slotId);

        console.log(`Stopping pattern on d${slotId}`);
        
        if (this.isConnected) {
            this.sendToServer({
                type: 'pattern',
                slotId: slotId,
                pattern: 'silence'
            });
        }
    }

    toggleSolo(slotId) {
        const slot = this.patternSlots[slotId - 1];
        
        if (slot.isSolo) {
            // Unsolo
            slot.isSolo = false;
            slot.soloBtn.textContent = 'Solo';
            slot.soloBtn.style.background = '';
            
            // Restore other patterns
            this.patternSlots.forEach(s => {
                if (s.isActive && s.id !== slotId) {
                    this.playPattern(s.id);
                }
            });
        } else {
            // Solo this pattern
            this.patternSlots.forEach(s => {
                s.isSolo = false;
                s.soloBtn.textContent = 'Solo';
                s.soloBtn.style.background = '';
                
                if (s.id !== slotId && s.isActive) {
                    this.sendToServer({
                        type: 'pattern',
                        slotId: s.id,
                        pattern: 'silence'
                    });
                }
            });
            
            slot.isSolo = true;
            slot.soloBtn.textContent = 'Unsolo';
            slot.soloBtn.style.background = '#ff9500';
            
            if (slot.isActive) {
                this.playPattern(slotId);
            }
        }
    }

    hushAll() {
        console.log('Hushing all patterns');
        
        this.patternSlots.forEach(slot => {
            slot.isActive = false;
            slot.isSolo = false;
            slot.element.classList.remove('active');
            slot.soloBtn.textContent = 'Solo';
            slot.soloBtn.style.background = '';
        });
        
        this.activeSlots.clear();

        if (this.isConnected) {
            this.sendToServer({
                type: 'hush'
            });
        }
    }

    validatePattern(pattern) {
        // Basic validation for Tidal patterns
        // Check for balanced quotes and brackets
        const quotes = (pattern.match(/"/g) || []).length;
        const openBrackets = (pattern.match(/\[/g) || []).length;
        const closeBrackets = (pattern.match(/\]/g) || []).length;
        const openParens = (pattern.match(/\(/g) || []).length;
        const closeParens = (pattern.match(/\)/g) || []).length;

        return quotes % 2 === 0 && 
               openBrackets === closeBrackets && 
               openParens === closeParens;
    }

    // Ping server to check connection
    ping() {
        if (this.isConnected) {
            this.sendToServer({ type: 'ping' });
        }
    }
}

// Initialize the sequencer when the page loads
document.addEventListener('DOMContentLoaded', () => {
    window.tidalSequencer = new TidalSequencer();
    
    console.log('🎵 Tidal Pattern Sequencer loaded!');
    console.log('💡 Tips:');
    console.log('  - Click example patterns to try them');
    console.log('  - Use Ctrl+Enter to play a pattern');
    console.log('  - Server will auto-connect on startup');
    console.log('  - Try patterns like: s "bd sd bd sd"');
    
    // Ping server every 30 seconds to keep connection alive
    setInterval(() => {
        window.tidalSequencer.ping();
    }, 30000);
});

// Add keyboard shortcuts
document.addEventListener('keydown', (e) => {
    // Space bar to hush all (when not typing in input)
    if (e.code === 'Space' && !e.target.matches('input, textarea')) {
        e.preventDefault();
        window.tidalSequencer.hushAll();
    }
    
    // Number keys 1-8 to focus pattern slots
    if (e.code.startsWith('Digit') && e.ctrlKey) {
        const num = parseInt(e.code.slice(-1));
        if (num >= 1 && num <= 8) {
            e.preventDefault();
            const slot = window.tidalSequencer.patternSlots[num - 1];
            slot.textarea.focus();
            slot.textarea.select();
        }
    }
    
    // Escape to disconnect
    if (e.code === 'Escape' && e.ctrlKey) {
        e.preventDefault();
        window.tidalSequencer.disconnect();
    }
});