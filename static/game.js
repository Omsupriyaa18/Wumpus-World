// Game State
let gameState = {
    size: 4,
    player: { x: 0, y: 0, arrows: 1, dir: 'right', isAlive: true },
    wumpus: { x: -1, y: -1, isAlive: true },
    gold: { x: -1, y: -1, grabbed: false },
    pits: [],
    board: [],         // 2D array of tile objects
    score: 0,
    playing: false
};

// Emojis
const EMOJI = {
    player: '🤠',
    playerHasGold: '😎',
    wumpus: '👹',
    pit: '🕳️',
    gold: '✨🏆✨',
    dead: '💀',
    deadWumpus: '🩸'
};

// DOM Elements
const boardEl = document.getElementById('game-board');
const gridSizeSelect = document.getElementById('grid-size');
const restartBtn = document.getElementById('restart-btn');
const arrowCountEl = document.getElementById('arrow-count');
const scoreEl = document.getElementById('score');
const envLogEl = document.getElementById('environment-log');
const gameLogEl = document.getElementById('game-log');

// Modal Elements
const modal = document.getElementById('game-modal');
const modalTitle = document.getElementById('modal-title');
const modalMessage = document.getElementById('modal-message');
const modalRestart = document.getElementById('modal-restart');

// Initialize Game
function initGame() {
    gameState.size = parseInt(gridSizeSelect.value);
    gameState.player = { x: 0, y: 0, arrows: 1, dir: 'right', isAlive: true };
    gameState.score = 0;
    gameState.gold.grabbed = false;
    gameState.playing = true;
    
    hideModal();
    logMessage("Game Started!", true);
    
    generateEntities();
    buildBoard();
    updateUI();
}

function getRandomEmptyCoords() {
    let x, y;
    do {
        x = Math.floor(Math.random() * gameState.size);
        y = Math.floor(Math.random() * gameState.size);
    } while ((x === 0 && y === 0) || hasEntity(x, y));
    return { x, y };
}

function hasEntity(x, y) {
    if (gameState.wumpus.x === x && gameState.wumpus.y === y) return true;
    if (gameState.gold.x === x && gameState.gold.y === y) return true;
    for (let p of gameState.pits) {
        if (p.x === x && p.y === y) return true;
    }
    return false;
}

function generateEntities() {
    // Wumpus
    gameState.wumpus = { ...getRandomEmptyCoords(), isAlive: true };
    
    // Gold
    gameState.gold = { ...getRandomEmptyCoords(), grabbed: false };
    
    // Pits (approx 15% of grid)
    let numPits = Math.floor((gameState.size * gameState.size) * 0.15);
    gameState.pits = [];
    for (let i = 0; i < numPits; i++) {
        let coords = getRandomEmptyCoords();
        // Prevent pit at 0,1 or 1,0 to make game winnable (simple heuristic)
        if ((coords.x === 1 && coords.y === 0) || (coords.x === 0 && coords.y === 1)) {
           continue; 
        }
        gameState.pits.push(coords);
    }
}

function buildBoard() {
    gameState.board = [];
    boardEl.innerHTML = '';
    boardEl.style.gridTemplateColumns = `repeat(${gameState.size}, 1fr)`;
    
    let containerSize = Math.min(600, window.innerWidth - 100);
    if(containerSize < 300) containerSize = 300;
    let cellSize = Math.floor((containerSize - (gameState.size * 8)) / gameState.size);
    if(cellSize > 80) cellSize = 80;
    if(cellSize < 40) cellSize = 40;

    for (let y = gameState.size - 1; y >= 0; y--) {
        let row = [];
        for (let x = 0; x < gameState.size; x++) {
            let cellData = {
                x, y,
                revealed: false,
                hasStench: isAdjacent(x, y, gameState.wumpus.x, gameState.wumpus.y),
                hasBreeze: gameState.pits.some(p => isAdjacent(x, y, p.x, p.y)),
                hasGlitter: (gameState.gold.x === x && gameState.gold.y === y)
            };
            row.push(cellData);
            
            let cellEl = document.createElement('div');
            cellEl.className = 'cell';
            cellEl.id = `cell-${x}-${y}`;
            cellEl.style.width = `${cellSize}px`;
            cellEl.style.height = `${cellSize}px`;
            cellEl.addEventListener('click', () => {
                // Click to move if adjacent
                if (isAdjacent(x, y, gameState.player.x, gameState.player.y)) {
                    attemptMove(x, y);
                }
            });
            boardEl.appendChild(cellEl);
        }
        gameState.board[y] = row;
    }
    
    // Reveal start cell
    revealCell(0, 0);
}

function isAdjacent(x1, y1, x2, y2) {
    let dx = Math.abs(x1 - x2);
    let dy = Math.abs(y1 - y2);
    return (dx === 1 && dy === 0) || (dx === 0 && dy === 1);
}

function revealCell(x, y) {
    if(!gameState.board[y] || !gameState.board[y][x]) return;
    gameState.board[y][x].revealed = true;
}

function attemptMove(targetX, targetY) {
    if (!gameState.playing) return;
    if (targetX < 0 || targetX >= gameState.size || targetY < 0 || targetY >= gameState.size) {
        logMessage("Bumped into a wall!");
        return;
    }
    
    gameState.score -= 1; // Cost of moving
    gameState.player.x = targetX;
    gameState.player.y = targetY;
    
    revealCell(targetX, targetY);
    updateUI();
    checkCellInteractions();
}

function checkCellInteractions() {
    let px = gameState.player.x;
    let py = gameState.player.y;
    
    // Check Wumpus
    if (gameState.wumpus.isAlive && px === gameState.wumpus.x && py === gameState.wumpus.y) {
        gameState.score -= 1000;
        gameOver(false, "You were eaten by the Wumpus! 👹");
        return;
    }
    
    // Check Pit
    for (let p of gameState.pits) {
        if (p.x === px && p.y === py) {
            gameState.score -= 1000;
            gameOver(false, "You fell into a bottomless pit! 🕳️");
            return;
        }
    }
    
    // Check Win (Climb out at 0,0 with gold)
    if (px === 0 && py === 0 && gameState.gold.grabbed) {
         gameState.score += 1000;
         gameOver(true, "You escaped the cave with the Gold! ✨🏆✨");
         return;
    }
}

function moveDirection(dir) {
    let { x, y } = gameState.player;
    if (dir === 'up') attemptMove(x, y + 1);
    else if (dir === 'down') attemptMove(x, y - 1);
    else if (dir === 'left') attemptMove(x - 1, y);
    else if (dir === 'right') attemptMove(x + 1, y);
}

function shoot() {
    if (!gameState.playing || gameState.player.arrows <= 0) {
        logMessage("No arrows left!");
        return;
    }
    
    gameState.player.arrows -= 1;
    gameState.score -= 10;
    
    // Shoots in the direction of Wumpus if aligned
    let px = gameState.player.x, py = gameState.player.y;
    let wx = gameState.wumpus.x, wy = gameState.wumpus.y;
    
    let hit = false;
    if (gameState.wumpus.isAlive && (px === wx || py === wy)) {
       hit = true;
    }
    
    if (hit) {
        gameState.wumpus.isAlive = false;
        logMessage("AAAAAAARGH! You killed the Wumpus! 🩸");
        // Remove stench
        for(let y=0; y<gameState.size; y++) {
            for(let x=0; x<gameState.size; x++) {
               gameState.board[y][x].hasStench = false; 
            }
        }
    } else {
        logMessage("You missed the shot. *twang*");
    }
    updateUI();
}

function grab() {
    if (!gameState.playing) return;
    
    if (!gameState.gold.grabbed && gameState.player.x === gameState.gold.x && gameState.player.y === gameState.gold.y) {
        gameState.gold.grabbed = true;
        gameState.board[gameState.gold.y][gameState.gold.x].hasGlitter = false;
        logMessage("You grabbed the Gold! ✨🏆✨ Now escape to (0,0)!");
        updateUI();
    } else {
        logMessage("Nothing to grab here.");
    }
}

function updateUI() {
    arrowCountEl.innerText = gameState.player.arrows;
    scoreEl.innerText = gameState.score;
    
    for (let y = 0; y < gameState.size; y++) {
        for (let x = 0; x < gameState.size; x++) {
            let cellData = gameState.board[y][x];
            let cellEl = document.getElementById(`cell-${x}-${y}`);
            if(!cellEl) continue;
            
            cellEl.className = 'cell';
            cellEl.innerHTML = '';
            
            if (cellData.revealed || !gameState.playing) {
                cellEl.classList.add('revealed');
                
                if (cellData.hasStench) cellEl.classList.add('stench');
                if (cellData.hasBreeze) cellEl.classList.add('breeze');
                if (cellData.hasGlitter) cellEl.classList.add('glitter');
                
                // Draw Entities
                if (gameState.gold.x === x && gameState.gold.y === y && !gameState.gold.grabbed) {
                    addIcon(cellEl, EMOJI.gold);
                }
                for (let p of gameState.pits) {
                    if (p.x === x && p.y === y) addIcon(cellEl, EMOJI.pit);
                }
                if (gameState.wumpus.x === x && gameState.wumpus.y === y) {
                    if (gameState.wumpus.isAlive) {
                        if (!gameState.playing || cellData.revealed) addIcon(cellEl, EMOJI.wumpus);
                    } else {
                        addIcon(cellEl, EMOJI.deadWumpus);
                    }
                }
            }
            
            // Draw Player
            if (gameState.player.x === x && gameState.player.y === y) {
                cellEl.classList.add('player-here');
                if(gameState.player.isAlive) {
                     addIcon(cellEl, gameState.gold.grabbed ? EMOJI.playerHasGold : EMOJI.player);
                } else {
                     addIcon(cellEl, EMOJI.dead);
                }
            }
        }
    }
    
    updateEnvironmentLog();
}

function addIcon(container, emojiStr) {
    let span = document.createElement('span');
    span.className = 'entity-icon';
    span.innerText = emojiStr;
    container.appendChild(span);
}

function updateEnvironmentLog() {
    let px = gameState.player.x, py = gameState.player.y;
    if(!gameState.board[py]) return;
    let cellData = gameState.board[py][px];
    
    envLogEl.innerHTML = '';
    let messages = [];
    if (cellData.hasStench) messages.push("🤢 You smell a terrible stench!");
    if (cellData.hasBreeze) messages.push("💨 You feel a cold breeze!");
    if (cellData.hasGlitter) messages.push("✨ You see something glittering!");
    
    if (px===0 && py===0 && gameState.gold.grabbed) {
        messages.push("🚪 You are at the exit! Escaping...");
    } else if (px===0 && py===0) {
        messages.push("📍 You are at the cave entrance.");
    }
    
    if (messages.length === 0) {
        messages.push("Silence...");
    }
    
    messages.forEach(msg => {
        let li = document.createElement('li');
        li.innerText = msg;
        envLogEl.appendChild(li);
    });
}

function logMessage(msg, clear=false) {
    if(clear) gameLogEl.innerHTML = '';
    let li = document.createElement('li');
    li.innerText = msg;
    gameLogEl.prepend(li);
    if(gameLogEl.children.length > 6) {
        gameLogEl.removeChild(gameLogEl.lastChild);
    }
}

function gameOver(win, msg) {
    gameState.playing = false;
    gameState.player.isAlive = win;
    updateUI(); 
    
    modalTitle.innerText = win ? 'You Won!' : 'Game Over';
    modalTitle.style.color = win ? 'var(--success)' : 'var(--danger)';
    modalMessage.innerText = msg + `\nFinal Score: ${gameState.score}`;
    modal.classList.remove('hidden');
}

function hideModal() {
    modal.classList.add('hidden');
}

// Event Listeners
document.getElementById('move-up').addEventListener('click', () => moveDirection('up'));
document.getElementById('move-down').addEventListener('click', () => moveDirection('down'));
document.getElementById('move-left').addEventListener('click', () => moveDirection('left'));
document.getElementById('move-right').addEventListener('click', () => moveDirection('right'));

document.getElementById('shoot-btn').addEventListener('click', shoot);
document.getElementById('grab-btn').addEventListener('click', grab);

restartBtn.addEventListener('click', initGame);
modalRestart.addEventListener('click', initGame);

document.addEventListener('keydown', (e) => {
    if(!gameState.playing) return;
    if(['ArrowUp', 'w', 'W'].includes(e.key)) moveDirection('up');
    if(['ArrowDown', 's', 'S'].includes(e.key)) moveDirection('down');
    if(['ArrowLeft', 'a', 'A'].includes(e.key)) moveDirection('left');
    if(['ArrowRight', 'd', 'D'].includes(e.key)) moveDirection('right');
    if(e.key === ' ') { e.preventDefault(); grab(); }
    if(e.key === 'f' || e.key === 'F') { e.preventDefault(); shoot(); }
});

// Start
initGame();
