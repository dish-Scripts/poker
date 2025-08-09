//----- DOM ELEMENTS -----//
const player1ChipsEl = document.getElementById('player-1-chips');
const player2ChipsEl = document.getElementById('player-2-chips');
const player1CardsEl = document.getElementById('player-1-cards');
const player2CardsEl = document.getElementById('player-2-cards');
const player1StatusEl = document.getElementById('player-1-status');
const player2StatusEl = document.getElementById('player-2-status');
const communityCardsEl = document.getElementById('community-cards');
const potAmountEl = document.getElementById('pot-amount');
const messageBox = document.getElementById('message-box');
const foldButton = document.getElementById('fold-button');
const callButton = document.getElementById('call-button');
const betButton = document.getElementById('bet-button');
const betSlider = document.getElementById('bet-slider');
const betAmountDisplay = document.getElementById('bet-amount-display');
const newGameButton = document.getElementById('new-game-button');

//----- GAME STATE -----//
let deck = [];
let players = [];
let communityCards = [];
let pot = 0;
let currentPlayerIndex = 0;
let currentBet = 0;
let gamePhase = ''; // 'pre-flop', 'flop', 'turn', 'river', 'showdown'
const STARTING_CHIPS = 1000;
const SMALL_BLIND = 10;
const BIG_BLIND = 20;

//----- CARD CONSTANTS -----//
const SUITS = ['♥', '♦', '♣', '♠'];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const RANK_VALUES = { '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10, 'J': 11, 'Q': 12, 'K': 13, 'A': 14 };

//----- EVENT LISTENERS -----//
newGameButton.addEventListener('click', startNewGame);
foldButton.addEventListener('click', () => handlePlayerAction('fold'));
callButton.addEventListener('click', () => handlePlayerAction('call'));
betButton.addEventListener('click', () => handlePlayerAction('bet'));
betSlider.addEventListener('input', (e) => {
    betAmountDisplay.textContent = `$${e.target.value}`;
});

//----- FUNCTIONS -----//

function createDeck() {
    deck = [];
    for (const suit of SUITS) {
        for (const rank of RANKS) {
            deck.push({ suit, rank, value: RANK_VALUES[rank] });
        }
    }
}

function shuffleDeck() {
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
}

function startNewGame() {
    players = [
        { id: 1, name: 'Player', chips: STARTING_CHIPS, hand: [], currentBet: 0, hasActed: false, isAllIn: false, status: 'active' },
        { id: 2, name: 'AI Opponent', chips: STARTING_CHIPS, hand: [], currentBet: 0, hasActed: false, isAllIn: false, status: 'active' }
    ];
    // For simplicity, player 1 is always the small blind to start
    currentPlayerIndex = 0;
    startNewRound();
}

function startNewRound() {
    createDeck();
    shuffleDeck();
    communityCards = [];
    pot = 0;
    currentBet = BIG_BLIND;
    gamePhase = 'pre-flop';

    players.forEach(p => {
        p.hand = [];
        p.currentBet = 0;
        p.hasActed = false;
        p.status = 'active';
        p.isAllIn = false;
    });

    // Blinds
    players[0].chips -= SMALL_BLIND;
    players[0].currentBet = SMALL_BLIND;
    players[1].chips -= BIG_BLIND;
    players[1].currentBet = BIG_BLIND;
    pot = SMALL_BLIND + BIG_BLIND;
    
    // Deal cards
    dealCards(2);

    updateUI();
    startBettingRound();
}


function dealCards(count) {
    for (let i = 0; i < count; i++) {
        for (const player of players) {
            if (player.status !== 'folded') {
                player.hand.push(deck.pop());
            }
        }
    }
}

function updateUI() {
    // Player 1 (Human)
    player1ChipsEl.textContent = players[0].chips;
    player1CardsEl.innerHTML = players[0].hand.map(card => createCardHTML(card)).join('');
    player1StatusEl.textContent = players[0].status === 'active' ? '' : players[0].status;

    // Player 2 (AI)
    player2ChipsEl.textContent = players[1].chips;
    // Hide AI cards unless it's showdown
    if (gamePhase === 'showdown') {
       player2CardsEl.innerHTML = players[1].hand.map(card => createCardHTML(card)).join('');
    } else {
       player2CardsEl.innerHTML = players[1].hand.map(() => createCardHTML(null, true)).join('');
    }
    player2StatusEl.textContent = players[1].status === 'active' ? '' : players[1].status;
    
    // Community cards
    communityCardsEl.innerHTML = communityCards.map(card => createCardHTML(card)).join('');
    
    // Pot
    potAmountEl.textContent = pot;

    // Controls
    const player = players[0];
    const canBet = player.chips > currentBet - player.currentBet;
    foldButton.disabled = !canBet;
    callButton.disabled = !canBet;
    betButton.disabled = !canBet;
    callButton.textContent = currentBet > player.currentBet ? `Call $${currentBet - player.currentBet}` : 'Check';

    betSlider.min = Math.min(BIG_BLIND * 2, player.chips);
    betSlider.max = player.chips;
    betSlider.value = betSlider.min;
    betAmountDisplay.textContent = `$${betSlider.value}`;
}


function createCardHTML(card, isFaceDown = false) {
    if (isFaceDown) {
        return '<div class="card back"></div>';
    }
    const colorClass = (card.suit === '♥' || card.suit === '♦') ? 'red' : 'black';
    return `<div class="card ${colorClass}">${card.rank}<br>${card.suit}</div>`;
}

function startBettingRound() {
    players.forEach(p => p.hasActed = false);
    currentPlayerIndex = 0; // In 2-player, SB (player 1) is always first to act pre-flop
    promptNextAction();
}

function promptNextAction() {
    if (bettingRoundOver()) {
        proceedToNextPhase();
        return;
    }
    const currentPlayer = players[currentPlayerIndex];
    if (currentPlayer.status !== 'active' || currentPlayer.isAllIn) {
        moveToNextPlayer();
        promptNextAction();
        return;
    }
    
    if (currentPlayer.id === 1) { // Human player's turn
        messageBox.textContent = "Your turn to act.";
        // UI is already enabled, just wait for user input
    } else { // AI's turn
        messageBox.textContent = "AI is thinking...";
        setTimeout(getAIAction, 1000);
    }
}

function bettingRoundOver() {
    const activePlayers = players.filter(p => p.status === 'active' && !p.isAllIn);
    if (activePlayers.length < 2) return true;
    
    const allHaveActed = players.every(p => p.status !== 'active' || p.hasActed);
    if (!allHaveActed) return false;

    const highestBet = Math.max(...players.map(p => p.currentBet));
    return players.every(p => p.status !== 'active' || p.isAllIn || p.currentBet === highestBet);
}

function handlePlayerAction(action) {
    const player = players[0];
    const betAmount = parseInt(betSlider.value);
    
    switch (action) {
        case 'fold':
            player.status = 'folded';
            break;
        case 'call':
            const callAmount = currentBet - player.currentBet;
            player.chips -= callAmount;
            player.currentBet += callAmount;
            pot += callAmount;
            break;
        case 'bet':
            const raiseAmount = betAmount - player.currentBet;
            if (raiseAmount > player.chips) {
                 messageBox.textContent = "Not enough chips!";
                 return;
            }
            player.chips -= raiseAmount;
            player.currentBet += raiseAmount;
            pot += raiseAmount;
            currentBet = player.currentBet;
            // Other players need to act again
            players.forEach(p => { if(p.id !== player.id) p.hasActed = false; });
            break;
    }
    player.hasActed = true;
    updateUI();
    moveToNextPlayer();
    promptNextAction();
}

function moveToNextPlayer() {
    currentPlayerIndex = (currentPlayerIndex + 1) % players.length;
}

function proceedToNextPhase() {
    players.forEach(p => {
        p.currentBet = 0;
    });
    currentBet = 0;

    const activePlayers = players.filter(p => p.status === 'active');
    if (activePlayers.length === 1) {
        endRound(activePlayers[0]);
        return;
    }

    switch (gamePhase) {
        case 'pre-flop':
            gamePhase = 'flop';
            communityCards.push(deck.pop(), deck.pop(), deck.pop());
            break;
        case 'flop':
            gamePhase = 'turn';
            communityCards.push(deck.pop());
            break;
        case 'turn':
            gamePhase = 'river';
            communityCards.push(deck.pop());
            break;
        case 'river':
            gamePhase = 'showdown';
            determineWinner();
            return;
    }
    updateUI();
    startBettingRound();
}

function endRound(winner) {
    messageBox.textContent = `${winner.name} wins $${pot}!`;
    winner.chips += pot;
    setTimeout(startNewRound, 3000);
}

//----- AI LOGIC -----//
function getAIAction() {
    const ai = players[1];
    const callAmount = currentBet - ai.currentBet;
    const analysis = analyzeAIsHand(ai, communityCards);

    // Confidence score based on hand strength and draws
    let confidence = analysis.rank;
    if (analysis.hasFlushDraw) confidence += 2;
    if (analysis.hasStraightDraw) confidence += 1.5;

    // --- Decision Making ---
    
    // If facing a bet
    if (callAmount > 0) {
        const potOdds = callAmount / (pot + callAmount);
        
        // High confidence: likely to raise
        if (confidence > 4) {
            const raiseAmount = Math.min(ai.chips, Math.floor(pot * 0.75));
            aiBet(raiseAmount);
        }
        // Medium confidence: consider calling based on pot odds
        else if (confidence > 1.5) {
            if (potOdds < 0.35) { // Call if it's less than 35% of the pot
                aiCall(callAmount);
            } else {
                aiFold();
            }
        }
        // Low confidence: fold unless bluffing or pot odds are great
        else {
             // Small chance to call a small bet as a bluff
            if (potOdds < 0.15 && Math.random() < 0.2) {
                aiCall(callAmount);
            } else {
                aiFold();
            }
        }
    }
    // If not facing a bet (option to check or bet)
    else {
        // High confidence: make a value bet
        if (confidence > 3) {
            const betAmount = Math.min(ai.chips, Math.floor(pot * 0.6));
            aiBet(betAmount > BIG_BLIND ? betAmount : BIG_BLIND);
        }
        // Medium confidence or a bluff attempt: make a smaller bet
        else if (confidence > 1 || (gamePhase !== 'river' && Math.random() < 0.2)) {
            const betAmount = Math.min(ai.chips, Math.floor(pot * 0.4));
             aiBet(betAmount > BIG_BLIND ? betAmount : BIG_BLIND);
        }
        // Low confidence: just check
        else {
            aiCall(0); // 'aiCall(0)' is equivalent to checking
        }
    }

    ai.hasActed = true;
    updateUI();
    moveToNextPlayer();
    promptNextAction();
}

function analyzeAIsHand(player, community) {
    const allCards = [...player.hand, ...community];
    if (allCards.length < 5) {
        return { rank: evaluateHand(player.hand).rank, hasFlushDraw: false, hasStraightDraw: false };
    }

    const evalResult = evaluateHand(allCards);
    
    // Check for Flush Draw
    const suits = allCards.reduce((acc, card) => {
        acc[card.suit] = (acc[card.suit] || 0) + 1;
        return acc;
    }, {});
    const hasFlushDraw = Object.values(suits).some(count => count === 4);

    // Check for Straight Draw
    const uniqueValues = [...new Set(allCards.map(c => c.value))].sort((a, b) => a - b);
    let hasStraightDraw = false;
    for (let i = 0; i <= uniqueValues.length - 4; i++) {
        const window = uniqueValues.slice(i, i + 4);
        if (window[3] - window[0] === 3 || window[3] - window[0] === 4) { // Checks for open-ended and gutshot
             hasStraightDraw = true;
             break;
        }
    }
     // Special check for A-2-3-4
    if ([14, 2, 3, 4].every(v => uniqueValues.includes(v))) hasStraightDraw = true;


    return {
        rank: evalResult.rank,
        value: evalResult.value,
        hasFlushDraw: hasFlushDraw,
        hasStraightDraw: hasStraightDraw
    };
}

function aiFold() {
    players[1].status = 'folded';
}

function aiCall(callAmount) {
     if(callAmount > players[1].chips) callAmount = players[1].chips;
     players[1].chips -= callAmount;
     players[1].currentBet += callAmount;
     pot += callAmount;
}

function aiBet(betAmount) {
     if(betAmount > players[1].chips) betAmount = players[1].chips;
     const raiseAmount = betAmount - players[1].currentBet;
     players[1].chips -= raiseAmount;
     players[1].currentBet += raiseAmount;
     pot += raiseAmount;
     currentBet = players[1].currentBet;
     players.forEach(p => { if(p.id !== players[1].id) p.hasActed = false; });
}


//----- HAND EVALUATION -----//
function determineWinner() {
    gamePhase = 'showdown';
    updateUI(); // Show AI cards

    let bestHandRank = -1;
    let winners = [];

    for (const player of players) {
        if (player.status !== 'folded') {
            const fullHand = [...player.hand, ...communityCards];
            const evalResult = evaluateHand(fullHand);
            player.bestHand = evalResult;
            
            if (evalResult.rank > bestHandRank) {
                bestHandRank = evalResult.rank;
                winners = [player];
            } else if (evalResult.rank === bestHandRank) {
                // Handle ties with high cards
                // This is a simplified tie-breaker. A full implementation is more complex.
                if (evalResult.value > winners[0].bestHand.value) {
                    winners = [player];
                } else if (evalResult.value === winners[0].bestHand.value) {
                    winners.push(player);
                }
            }
        }
    }

    const potShare = Math.floor(pot / winners.length);
    let message = '';
    if (winners.length > 1) {
        message = `Split pot! ${winners.map(w => w.name).join(' and ')} win with a ${winners[0].bestHand.name}.`;
    } else {
        message = `${winners[0].name} wins $${pot} with a ${winners[0].bestHand.name}!`;
    }

    winners.forEach(w => w.chips += potShare);
    messageBox.textContent = message;

    setTimeout(startNewRound, 5000);
}


function evaluateHand(cards) {
    const counts = cards.reduce((acc, card) => {
        acc[card.value] = (acc[card.value] || 0) + 1;
        return acc;
    }, {});

    const suits = cards.reduce((acc, card) => {
        acc[card.suit] = (acc[card.suit] || 0) + 1;
        return acc;
    }, {});

    const sortedCards = [...cards].sort((a, b) => b.value - a.value);
    const values = sortedCards.map(c => c.value);
    const uniqueValues = [...new Set(values)];

    const isFlush = Object.values(suits).some(count => count >= 5);
    const flushSuit = isFlush ? Object.keys(suits).find(s => suits[s] >= 5) : null;

    const straightCards = findStraight(uniqueValues);
    const isStraight = straightCards.length > 0;
    
    // Straight Flush
    if (isFlush && isStraight) {
        const flushCards = sortedCards.filter(c => c.suit === flushSuit);
        const flushValues = [...new Set(flushCards.map(c => c.value))];
        const straightFlushCards = findStraight(flushValues);
        if (straightFlushCards.length > 0) {
            return { name: 'Straight Flush', rank: 8, value: straightFlushCards[0] };
        }
    }

    const valueCounts = Object.values(counts);
    const isFourOfAKind = valueCounts.includes(4);
    const isThreeOfAKind = valueCounts.includes(3);
    const pairs = valueCounts.filter(c => c === 2).length;
    
    // Four of a Kind
    if (isFourOfAKind) {
        const fourValue = parseInt(Object.keys(counts).find(k => counts[k] === 4));
        return { name: 'Four of a Kind', rank: 7, value: fourValue };
    }

    // Full House
    if (isThreeOfAKind && pairs >= 1) {
        const threeValue = parseInt(Object.keys(counts).find(k => counts[k] === 3));
        return { name: 'Full House', rank: 6, value: threeValue };
    }

    // Flush
    if (isFlush) {
        const flushCards = sortedCards.filter(c => c.suit === flushSuit);
        return { name: 'Flush', rank: 5, value: flushCards[0].value };
    }

    // Straight
    if (isStraight) {
        return { name: 'Straight', rank: 4, value: straightCards[0] };
    }

    // Three of a Kind
    if (isThreeOfAKind) {
        const threeValue = parseInt(Object.keys(counts).find(k => counts[k] === 3));
        return { name: 'Three of a Kind', rank: 3, value: threeValue };
    }

    // Two Pair
    if (pairs >= 2) {
        const pairValues = Object.keys(counts).filter(k => counts[k] === 2).map(v => parseInt(v));
        return { name: 'Two Pair', rank: 2, value: Math.max(...pairValues) };
    }

    // One Pair
    if (pairs === 1) {
        const pairValue = parseInt(Object.keys(counts).find(k => counts[k] === 2));
        return { name: 'One Pair', rank: 1, value: pairValue };
    }

    // High Card
    return { name: 'High Card', rank: 0, value: values[0] };
}

function findStraight(uniqueValues) {
    // Also handles A-2-3-4-5 straight
    if(uniqueValues.includes(14)) uniqueValues.push(1); // Add Ace as 1
    
    for (let i = 0; i <= uniqueValues.length - 5; i++) {
        const window = uniqueValues.slice(i, i + 5);
        if (window[0] - window[4] === 4) {
            return window;
        }
    }
    return [];
}


//----- INITIALIZE -----//
startNewGame();
