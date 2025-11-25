import React, { useEffect, useRef, useState } from 'react';

type GameScreen = 'TITLE' | 'INSTRUCTIONS' | 'PLAYING';

interface GameState {
    screen: GameScreen;
    currentLevel: number;
    loopCount: number;
    isLevelComplete: boolean;
}

interface Frame {
    x: number;
    y: number;
    width: number;
    height: number;
    isDucking: boolean;
}

interface Recording {
    frames: Frame[];
    id: number;
}

interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    color: string;
}

interface Level {
    platforms: { x: number; y: number; width: number; height: number }[];
    buttons: { x: number; y: number; width: number; height: number; isPressed: boolean }[];
    doors: { x: number; y: number; width: number; height: number; isOpen: boolean }[];
    winZone: { x: number; y: number; width: number; height: number };
    playerStart: { x: number; y: number };
}

const GRAVITY = 0.6;
const JUMP_FORCE = -12;
const MOVE_SPEED = 5;
const GROUND_Y = 350;
const LOOP_DURATION = 10;

const LEVELS: Level[] = [
    {
        platforms: [
            { x: 300, y: 180, width: 150, height: 20 },
        ],
        buttons: [
            { x: 350, y: 170, width: 40, height: 10, isPressed: false }
        ],
        doors: [
            { x: 650, y: 200, width: 30, height: 210, isOpen: false }
        ],
        winZone: { x: 700, y: 300, width: 80, height: 110 },
        playerStart: { x: 50, y: GROUND_Y }
    },
    {
        platforms: [
            { x: 150, y: 260, width: 100, height: 20 },
            { x: 320, y: 120, width: 100, height: 20 },
            { x: 500, y: 100, width: 100, height: 20 },
        ],
        buttons: [
            { x: 180, y: 250, width: 40, height: 10, isPressed: false },
            { x: 530, y: 90, width: 40, height: 10, isPressed: false }
        ],
        doors: [
            { x: 280, y: 200, width: 30, height: 210, isOpen: false },
            { x: 630, y: 200, width: 30, height: 210, isOpen: false }
        ],
        winZone: { x: 680, y: 300, width: 80, height: 110 },
        playerStart: { x: 50, y: GROUND_Y }
    },
    {
        platforms: [
            { x: 120, y: 280, width: 80, height: 20 },
            { x: 280, y: 180, width: 80, height: 20 },
            { x: 420, y: 80, width: 90, height: 20 },
            { x: 580, y: 140, width: 90, height: 20 },
        ],
        buttons: [
            { x: 140, y: 270, width: 40, height: 10, isPressed: false },
            { x: 300, y: 170, width: 40, height: 10, isPressed: false },
            { x: 440, y: 70, width: 40, height: 10, isPressed: false }
        ],
        doors: [
            { x: 220, y: 200, width: 30, height: 210, isOpen: false },
            { x: 520, y: 200, width: 30, height: 210, isOpen: false },
        ],
        winZone: { x: 680, y: 300, width: 80, height: 110 },
        playerStart: { x: 50, y: GROUND_Y }
    },
    {
        platforms: [
            { x: 100, y: 300, width: 80, height: 20 },
            { x: 220, y: 220, width: 80, height: 20 },
            { x: 340, y: 140, width: 80, height: 20 },
            { x: 460, y: 60, width: 80, height: 20 },
            { x: 600, y: 120, width: 80, height: 20 },
        ],
        buttons: [
            { x: 120, y: 290, width: 40, height: 10, isPressed: false },
            { x: 240, y: 210, width: 40, height: 10, isPressed: false },
            { x: 360, y: 130, width: 40, height: 10, isPressed: false },
            { x: 480, y: 50, width: 40, height: 10, isPressed: false }
        ],
        doors: [
            { x: 180, y: 200, width: 30, height: 210, isOpen: false },
            { x: 410, y: 200, width: 30, height: 210, isOpen: false },
            { x: 650, y: 200, width: 30, height: 210, isOpen: false },
        ],
        winZone: { x: 700, y: 300, width: 80, height: 110 },
        playerStart: { x: 50, y: GROUND_Y }
    }
];

const GameCanvas: React.FC = () => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [gameState, setGameState] = useState<GameState>({
        screen: 'TITLE',
        currentLevel: 0,
        loopCount: 1,
        isLevelComplete: false,
    });

    const [canvasSize, setCanvasSize] = useState({
        width: typeof window !== 'undefined' ? window.innerWidth : 800,
        height: typeof window !== 'undefined' ? window.innerHeight : 600
    });

    const playerRef = useRef({
        x: 50,
        y: GROUND_Y,
        dy: 0,
        width: 40,
        height: 60,
        isJumping: false,
        isDucking: false,
        onGround: true,
    });

    const keysRef = useRef<{ [key: string]: boolean }>({});
    const recordingsRef = useRef<Recording[]>([]);
    const currentRecordingRef = useRef<Frame[]>([]);
    const particlesRef = useRef<Particle[]>([]);
    const currentLevelDataRef = useRef<Level>(LEVELS[0]);

    const frameRef = useRef<number>(0);
    const timeRef = useRef<number>(0);
    const lastTimeRef = useRef<number>(0);

    useEffect(() => {
        const handleResize = () => {
            setCanvasSize({
                width: window.innerWidth,
                height: window.innerHeight
            });
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const loadLevel = (levelIndex: number) => {
            if (levelIndex >= LEVELS.length) {
                setGameState(prev => ({ ...prev, screen: 'TITLE' }));
                return;
            }

            const level = LEVELS[levelIndex];
            currentLevelDataRef.current = JSON.parse(JSON.stringify(level));
            playerRef.current = {
                x: level.playerStart.x,
                y: level.playerStart.y,
                dy: 0,
                width: 40,
                height: 60,
                isJumping: false,
                isDucking: false,
                onGround: true
            };
            recordingsRef.current = [];
            currentRecordingRef.current = [];
            timeRef.current = 0;
            lastTimeRef.current = performance.now();
            setGameState(prev => ({ ...prev, loopCount: 1, isLevelComplete: false }));
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            keysRef.current[e.code] = true;

            if (gameState.screen === 'TITLE') {
                if (e.code === 'Space' || e.code === 'Enter') {
                    setGameState(prev => ({ ...prev, screen: 'INSTRUCTIONS' }));
                }
                return;
            }

            if (gameState.screen === 'INSTRUCTIONS') {
                if (e.code === 'Space' || e.code === 'Enter') {
                    loadLevel(gameState.currentLevel);
                    setGameState(prev => ({ ...prev, screen: 'PLAYING' }));
                    lastTimeRef.current = performance.now();
                }
                return;
            }

            if (gameState.screen === 'PLAYING') {
                if (e.code === 'Space' || e.code === 'ArrowUp') {
                    if (playerRef.current.onGround) {
                        playerRef.current.dy = JUMP_FORCE;
                        playerRef.current.isJumping = true;
                        playerRef.current.onGround = false;
                        createParticles(playerRef.current.x + 20, playerRef.current.y + 60, '#0ff', 10);
                    }
                }
                if (e.code === 'ArrowDown' && !playerRef.current.isDucking) {
                    playerRef.current.isDucking = true;
                    playerRef.current.height = 30;
                    playerRef.current.y += 30;
                }
                if (e.code === 'KeyR') {
                    resetLoop();
                }

                if (gameState.isLevelComplete && (e.code === 'Space' || e.code === 'Enter')) {
                    const nextLevel = gameState.currentLevel + 1;
                    if (nextLevel < LEVELS.length) {
                        setGameState(prev => ({ ...prev, currentLevel: nextLevel }));
                        loadLevel(nextLevel);
                    } else {
                        setGameState(prev => ({ ...prev, screen: 'TITLE', currentLevel: 0 }));
                    }
                }
            }
        };

        const handleKeyUp = (e: KeyboardEvent) => {
            keysRef.current[e.code] = false;

            if (e.code === 'ArrowDown') {
                playerRef.current.isDucking = false;
                playerRef.current.height = 60;
                playerRef.current.y -= 30;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);

        const createParticles = (x: number, y: number, color: string, count: number) => {
            for (let i = 0; i < count; i++) {
                particlesRef.current.push({
                    x,
                    y,
                    vx: (Math.random() - 0.5) * 5,
                    vy: (Math.random() - 0.5) * 5,
                    life: 1.0,
                    color
                });
            }
        };

        const resetLoop = () => {
            if (currentRecordingRef.current.length > 0) {
                recordingsRef.current.push({
                    frames: [...currentRecordingRef.current],
                    id: Date.now()
                });
            }

            const level = currentLevelDataRef.current;
            playerRef.current = {
                x: level.playerStart.x,
                y: level.playerStart.y,
                dy: 0,
                width: 40,
                height: 60,
                isJumping: false,
                isDucking: false,
                onGround: true
            };

            currentRecordingRef.current = [];
            timeRef.current = 0;
            lastTimeRef.current = performance.now();
            setGameState(prev => ({
                ...prev,
                loopCount: prev.loopCount + 1,
            }));
        };

        const checkCollision = (rect1: any, rect2: any) => {
            return (
                rect1.x < rect2.x + rect2.width &&
                rect1.x + rect1.width > rect2.x &&
                rect1.y < rect2.y + rect2.height &&
                rect1.y + rect1.height > rect2.y
            );
        };

        const drawNeonRect = (x: number, y: number, w: number, h: number, color: string, blur: number = 20) => {
            ctx.shadowBlur = blur;
            ctx.shadowColor = color;
            ctx.fillStyle = color;
            ctx.fillRect(x, y, w, h);
            ctx.shadowBlur = 0;
        };

        const drawTitleScreen = () => {
            ctx.fillStyle = '#050510';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.fillStyle = '#0ff';
            ctx.font = 'bold 60px "Courier New"';
            ctx.shadowBlur = 30;
            ctx.shadowColor = '#0ff';
            ctx.textAlign = 'center';
            ctx.fillText('CYBER RUNNER', canvas.width / 2, canvas.height / 2 - 100);
            ctx.shadowBlur = 0;

            ctx.fillStyle = '#f0f';
            ctx.font = 'bold 30px "Courier New"';
            ctx.fillText('LOOP EDITION', canvas.width / 2, canvas.height / 2 - 50);

            const pulse = Math.sin(Date.now() / 300) * 0.3 + 0.7;
            ctx.globalAlpha = pulse;
            ctx.fillStyle = '#fff';
            ctx.font = '24px "Courier New"';
            ctx.fillText('PRESS SPACE TO START', canvas.width / 2, canvas.height / 2 + 50);
            ctx.globalAlpha = 1.0;

            ctx.fillStyle = '#888';
            ctx.font = '16px Arial';
            ctx.fillText('Use your clones to solve puzzles!', canvas.width / 2, canvas.height / 2 + 120);
        };

        const drawInstructions = () => {
            ctx.fillStyle = '#050510';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.fillStyle = '#0ff';
            ctx.font = 'bold 36px "Courier New"';
            ctx.textAlign = 'center';
            ctx.fillText('HOW TO PLAY', canvas.width / 2, 60);

            ctx.fillStyle = '#fff';
            ctx.font = '18px Arial';
            ctx.textAlign = 'left';
            const instructions = [
                '• You have 10 seconds per LOOP',
                '• When time runs out, a GHOST CLONE is created',
                '• Clones replay your past actions',
                '• Use clones to press buttons and create platforms',
                '',
                'CONTROLS:',
                '  ← → : Move Left/Right',
                '  ↑ or SPACE : Jump',
                '  ↓ : Duck',
                '  R : Reset Loop (create clone manually)',
                '',
                'GOAL: Reach the green WIN ZONE!',
            ];

            const startX = canvas.width / 2 - 300;
            let y = 110;
            instructions.forEach(line => {
                if (line.startsWith('CONTROLS:') || line.startsWith('GOAL:')) {
                    ctx.fillStyle = '#0f0';
                    ctx.font = 'bold 18px Arial';
                } else {
                    ctx.fillStyle = '#fff';
                    ctx.font = '18px Arial';
                }
                ctx.fillText(line, startX, y);
                y += 28;
            });

            const pulse = Math.sin(Date.now() / 300) * 0.3 + 0.7;
            ctx.globalAlpha = pulse;
            ctx.fillStyle = '#0ff';
            ctx.font = 'bold 20px "Courier New"';
            ctx.textAlign = 'center';
            ctx.fillText('PRESS SPACE TO BEGIN', canvas.width / 2, canvas.height - 40);
            ctx.globalAlpha = 1.0;
        };

        const gameLoop = (timestamp: number) => {
            if (!lastTimeRef.current) lastTimeRef.current = timestamp;
            const deltaTime = (timestamp - lastTimeRef.current) / 1000;
            lastTimeRef.current = timestamp;

            if (gameState.screen === 'TITLE') {
                drawTitleScreen();
                frameRef.current = requestAnimationFrame(gameLoop);
                return;
            }

            if (gameState.screen === 'INSTRUCTIONS') {
                drawInstructions();
                frameRef.current = requestAnimationFrame(gameLoop);
                return;
            }

            ctx.fillStyle = '#050510';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.strokeStyle = '#330033';
            ctx.lineWidth = 2;
            ctx.beginPath();
            for (let x = 0; x < canvas.width; x += 50) {
                ctx.moveTo(x, 0);
                ctx.lineTo(x, canvas.height);
            }
            for (let y = 0; y < canvas.height; y += 50) {
                ctx.moveTo(0, y);
                ctx.lineTo(canvas.width, y);
            }
            ctx.stroke();

            if (!gameState.isLevelComplete) {
                timeRef.current += deltaTime;
                if (timeRef.current >= LOOP_DURATION) {
                    resetLoop();
                    frameRef.current = requestAnimationFrame(gameLoop);
                    return;
                }

                if (keysRef.current['ArrowLeft']) {
                    playerRef.current.x -= MOVE_SPEED;
                }
                if (keysRef.current['ArrowRight']) {
                    playerRef.current.x += MOVE_SPEED;
                }

                playerRef.current.dy += GRAVITY;
                playerRef.current.y += playerRef.current.dy;

                if (playerRef.current.y + playerRef.current.height >= GROUND_Y + 60) {
                    playerRef.current.y = GROUND_Y + 60 - playerRef.current.height;
                    playerRef.current.dy = 0;
                    playerRef.current.onGround = true;
                    playerRef.current.isJumping = false;
                } else {
                    playerRef.current.onGround = false;
                }

                currentLevelDataRef.current.platforms.forEach(plat => {
                    if (
                        playerRef.current.dy > 0 &&
                        playerRef.current.y + playerRef.current.height >= plat.y &&
                        playerRef.current.y + playerRef.current.height <= plat.y + 20 &&
                        playerRef.current.x + playerRef.current.width > plat.x &&
                        playerRef.current.x < plat.x + plat.width
                    ) {
                        playerRef.current.y = plat.y - playerRef.current.height;
                        playerRef.current.dy = 0;
                        playerRef.current.onGround = true;
                        playerRef.current.isJumping = false;
                    }
                });

                const frameIndex = Math.floor(timeRef.current * 60);
                recordingsRef.current.forEach(rec => {
                    const frame = rec.frames[frameIndex];
                    if (frame) {
                        if (
                            playerRef.current.dy > 0 &&
                            playerRef.current.y + playerRef.current.height >= frame.y &&
                            playerRef.current.y + playerRef.current.height <= frame.y + 20 &&
                            playerRef.current.x + playerRef.current.width > frame.x &&
                            playerRef.current.x < frame.x + frame.width
                        ) {
                            playerRef.current.y = frame.y - playerRef.current.height;
                            playerRef.current.dy = 0;
                            playerRef.current.onGround = true;
                            playerRef.current.isJumping = false;
                        }
                    }
                });

                currentLevelDataRef.current.buttons.forEach((btn) => {
                    btn.isPressed = false;

                    if (checkCollision(playerRef.current, btn)) {
                        btn.isPressed = true;
                    }

                    recordingsRef.current.forEach(rec => {
                        const frame = rec.frames[frameIndex];
                        if (frame && checkCollision(frame, btn)) {
                            btn.isPressed = true;
                        }
                    });
                });

                const allButtonsPressed = currentLevelDataRef.current.buttons.every(btn => btn.isPressed);
                currentLevelDataRef.current.doors.forEach(door => {
                    door.isOpen = allButtonsPressed;
                });

                currentLevelDataRef.current.doors.forEach(door => {
                    if (!door.isOpen) {
                        if (checkCollision(playerRef.current, door)) {
                            playerRef.current.x -= MOVE_SPEED;
                        }
                    }
                });

                if (checkCollision(playerRef.current, currentLevelDataRef.current.winZone)) {
                    setGameState(prev => ({ ...prev, isLevelComplete: true }));
                }

                currentRecordingRef.current.push({
                    x: playerRef.current.x,
                    y: playerRef.current.y,
                    width: playerRef.current.width,
                    height: playerRef.current.height,
                    isDucking: playerRef.current.isDucking
                });
            }

            drawNeonRect(0, GROUND_Y + 60, canvas.width, 4, '#f0f', 15);

            currentLevelDataRef.current.platforms.forEach(plat => {
                drawNeonRect(plat.x, plat.y, plat.width, plat.height, '#a0a', 10);
            });

            currentLevelDataRef.current.buttons.forEach((btn) => {
                const btnColor = btn.isPressed ? '#0f0' : '#f00';
                drawNeonRect(btn.x, btn.y, btn.width, btn.height, btnColor, 15);
            });

            currentLevelDataRef.current.doors.forEach((door) => {
                if (!door.isOpen) {
                    drawNeonRect(door.x, door.y, door.width, door.height, '#f00', 20);
                } else {
                    ctx.strokeStyle = '#0f0';
                    ctx.lineWidth = 3;
                    ctx.strokeRect(door.x, door.y, door.width, door.height);
                }
            });

            ctx.fillStyle = 'rgba(0, 255, 0, 0.2)';
            ctx.fillRect(
                currentLevelDataRef.current.winZone.x,
                currentLevelDataRef.current.winZone.y,
                currentLevelDataRef.current.winZone.width,
                currentLevelDataRef.current.winZone.height
            );

            const frameIndex = Math.floor(timeRef.current * 60);
            recordingsRef.current.forEach((rec) => {
                const frame = rec.frames[frameIndex];
                if (frame) {
                    ctx.globalAlpha = 0.5;
                    drawNeonRect(frame.x, frame.y, frame.width, frame.height, '#0ff', 10);
                    ctx.globalAlpha = 1.0;
                }
            });

            drawNeonRect(playerRef.current.x, playerRef.current.y, playerRef.current.width, playerRef.current.height, '#fff', 20);

            particlesRef.current.forEach(p => {
                p.x += p.vx;
                p.y += p.vy;
                p.life -= 0.05;
                ctx.globalAlpha = p.life;
                ctx.fillStyle = p.color;
                ctx.fillRect(p.x, p.y, 4, 4);
                ctx.globalAlpha = 1.0;
            });
            particlesRef.current = particlesRef.current.filter(p => p.life > 0);

            const barWidth = 400;
            const barHeight = 10;
            const progress = timeRef.current / LOOP_DURATION;
            const barX = (canvas.width - barWidth) / 2;
            const barY = 30;

            ctx.fillStyle = '#333';
            ctx.fillRect(barX, barY, barWidth, barHeight);

            ctx.fillStyle = '#0ff';
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#0ff';
            ctx.fillRect(barX, barY, barWidth * (1 - progress), barHeight);
            ctx.shadowBlur = 0;

            ctx.fillStyle = '#fff';
            ctx.font = 'bold 18px "Courier New"';
            ctx.textAlign = 'left';
            ctx.fillText(`LEVEL: ${gameState.currentLevel + 1}/${LEVELS.length}`, 20, 30);
            ctx.fillText(`LOOP: ${gameState.loopCount}`, 20, 55);

            ctx.textAlign = 'right';
            ctx.fillText(`CLONES: ${recordingsRef.current.length}`, canvas.width - 20, 30);

            ctx.font = '14px Arial';
            ctx.fillStyle = '#aaa';
            ctx.textAlign = 'center';
            ctx.fillText("R - RESET LOOP | ARROWS - MOVE/JUMP", canvas.width / 2, canvas.height - 20);

            if (gameState.isLevelComplete) {
                ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
                ctx.fillRect(0, 0, canvas.width, canvas.height);

                ctx.fillStyle = '#0f0';
                ctx.font = 'bold 40px "Courier New"';
                ctx.shadowBlur = 20;
                ctx.shadowColor = '#0f0';
                ctx.textAlign = 'center';
                ctx.fillText('LEVEL COMPLETE!', canvas.width / 2, canvas.height / 2 - 20);
                ctx.shadowBlur = 0;

                ctx.fillStyle = '#fff';
                ctx.font = '20px "Courier New"';
                ctx.fillText(`Loops Used: ${gameState.loopCount}`, canvas.width / 2, canvas.height / 2 + 20);

                const pulse = Math.sin(Date.now() / 300) * 0.3 + 0.7;
                ctx.globalAlpha = pulse;
                ctx.fillStyle = '#0ff';
                const nextText = gameState.currentLevel + 1 < LEVELS.length ? 'PRESS SPACE FOR NEXT LEVEL' : 'PRESS SPACE TO RETURN';
                ctx.fillText(nextText, canvas.width / 2, canvas.height / 2 + 60);
                ctx.globalAlpha = 1.0;
            }

            frameRef.current = requestAnimationFrame(gameLoop);
        };

        frameRef.current = requestAnimationFrame(gameLoop);

        return () => {
            cancelAnimationFrame(frameRef.current);
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('keyup', handleKeyUp);
        };
    }, [gameState.screen, gameState.currentLevel, gameState.isLevelComplete, gameState.loopCount, canvasSize]);

    return (
        <div className="fixed inset-0 bg-black overflow-hidden">
            <canvas
                ref={canvasRef}
                width={canvasSize.width}
                height={canvasSize.height}
                className="block"
            />
        </div>
    );
};

export default GameCanvas;
