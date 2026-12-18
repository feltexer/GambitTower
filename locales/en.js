'use strict';

window.towerLocales = {};
window.towerLocales.en = {
  "ui": {
    "hallProps": "Things around the hall",
    "hallCandles": "Candles",
    "hallBook": "Ledger",
    "hallSkull": "Skull",
    "hallNoteTitle": "Notes from the night watch",
    "hallNote": "I keep a candle lit by the door. In darkness the old skull remembers the moon.",
    "hallDimmed": "The candlelight fades.",
    "hallLit": "Warm light returns to the table.",
    "hallMoonEcho": "Moonlight flickers in the skull’s eyes.",
    "hallKnock": "Three hollow knocks come from the skull.",
    "grimmTrial": "Grimm’s Trial",
    "skipTrial": "Skip trial",
    "playGrimm": "Play Grimm",
    "trialComplete": "Trial complete",
    "trialWaiting": "Grimm is replying…",
    "trialForkLine": "Can you check my king and threaten my rook in one move?",
    "trialReplyLine": "Check! I’ll move my king.",
    "trialCaptureLine": "You made me move. Can you finish the fork?",
    "trialSuccessLine": "A neat fork. You’ve won my rook. Now let’s play a full game.",
    "trialHintFork": "Chip: Try the knight. Look for an L-shaped move that attacks both pieces.",
    "trialHintCapture": "Chip: Use the same knight. The rook is still under attack.",
    "trialShowFork": "Chip: Jump to c7. The knight will attack the king on e8 and the rook on a8.",
    "trialShowCapture": "Chip: Jump from c7 to a8 to take the rook.",
    "trialMissFork": "Try again. The same move must give check and attack the rook.",
    "trialMissCapture": "Grimm had to save his king. Use your knight to take the exposed rook.",
    "homeMenu": "Main menu",
    "matchMenu": "Match",
    "homeModes": "Game modes",
    "homeIntro": "Win three games of chess and help Chip reach the crown.",
    "startClimb": "Begin the climb",
    "openFloor": "Enter Floor {floor}",
    "resumeGame": "Resume game",
    "homeOpponentTurn": "Opponent to move",
    "viewResult": "View result",
    "currentFloor": "Current floor",
    "homeLessonsDone": "{done} of {total} lessons completed",
    "duelChoice": "Choose an opponent and difficulty",
    "resumeLesson": "Resume lesson",
    "title": "Gambit Tower",
    "pageTitle": "Gambit Tower — Chess with Chip",
    "chip": "Chip",
    "chipPortrait": "Chip the Chihuahua in a red cloak",
    "openTower": "Open tower map",
    "settings": "Settings",
    "boardView": "Board view",
    "boardPerspective": "Perspective",
    "boardFlat": "Flat (2D)",
    "showCoordinates": "Show board coordinates",
    "language": "Game language",
    "sound": "Sound",
    "volume": "Volume",
    "lessons": "Lessons",
    "vsBot": "Play the bot",
    "exercise": "Puzzle",
    "mastery": "Puzzles solved in this lesson",
    "board": "Chessboard, White at the bottom",
    "youWhite": "You · White",
    "white": "White",
    "black": "Black",
    "empty": "Empty",
    "legal": "Legal move",
    "target": "Target",
    "check": "Check",
    "hint": "Hint",
    "revealHint": "Show move",
    "undo": "Undo move",
    "log": "Move history",
    "capturedPieces": "Captured pieces",
    "noCaptures": "None",
    "materialLead": "Material lead +{points}",
    "material": "Material",
    "materialBalance": "Material balance {points}. Show how it is calculated.",
    "materialExplanation": "The difference between the pieces remaining on the board, measured in pawn values. It is not a prediction of who will win.",
    "captureHistory": "Captured pieces and moves",
    "capturedShort": "Taken {count}",
    "captureDetails": "Open move history",
    "pieceValue": "{piece}: {points}",
    "notationGuide": "Notation guide",
    "moveHistory": "Move window (arrow keys)",
    "resizeHistory": "Resize window (arrow keys)",
    "resetHistory": "Reset window",
    "resign": "Resign",
    "close": "Close",
    "dismissQuote": "Dismiss remark",
    "backToMatch": "Back to game",
    "next": "Next",
    "storageBlocked": "Your browser blocked saving. Progress will be available until you close this page.",
    "invalidSave": "This saved game could not be loaded. A new game has started.",
    "freeMatch": "Free play",
    "floor": "Floor {floor}",
    "floorOf": "Floor {floor} of {total}",
    "resigned": "You resigned",
    "victory": "Victory!",
    "defeat": "Defeat",
    "draw": "Draw",
    "stalemate": "Stalemate. The king is safe, but its side has no legal moves.",
    "repetition": "The same position occurred three times.",
    "fiftyMoves": "Fifty moves without a capture or pawn move.",
    "insufficientMaterial": "There are too few pieces left to give checkmate.",
    "correct": "Correct!",
    "yourTurn": "Your move",
    "theirTurn": "Opponent’s move…",
    "theirCheck": "Opponent in check",
    "ragnarThinking": "Ragnar is thinking…",
    "ragnarInCheck": "Ragnar is in check…",
    "yourCheck": "Check! Your move",
    "searching": "Finding a move…",
    "hintMate": "Look for checkmate in one move. Black needs an escape square or a way to stop the check.",
    "hintPromotion": "Move the pawn to the far rank and choose this piece — {piece}.",
    "hintCastle": "Castle to move the king away from the center and bring the rook closer.",
    "hintAnswerCapture": "Capture a piece to get out of check.",
    "hintEscape": "Look for a move that gets your king out of check.",
    "hintCheck": "Give check. Your opponent has to save their king first.",
    "hintCapture": "Look for a chance to capture a {piece}. Check for a possible recapture.",
    "hintCenter": "Claim the center with a pawn and look at the two squares it would control.",
    "hintDevelop": "Develop a minor piece off the back rank. See which squares it will attack.",
    "hintGeneral": "Look at the squares Black controls before choosing where to move.",
    "result": "Game result",
    "tryAgain": "That move is legal. Try another move that meets the goal.",
    "defendKing": "Check! Choose a piece that can defend your king.",
    "noMoves": "This piece has no legal moves right now.",
    "illegal": "That move is illegal. Choose one of the marked squares.",
    "chooseWhite": "Choose a white piece first.",
    "chooseToSee": "You play White. Select a piece to see its moves.",
    "searchInterrupted": "Search interrupted. A legal move was selected.",
    "promotion": "Promotion",
    "choosePromotion": "What should the pawn become?",
    "towerIntro": "Help Chip reach the crown. Defeat each floor’s guardian to climb higher.",
    "towerWins": "Tower wins · {wins} / {total}",
    "locked": "Locked",
    "cleared": "Cleared",
    "resume": "Resume",
    "duelIntro": "Challenge a guardian or play Rowan at the Copper Oak. Win games in the tower to unlock floors.",
    "opponent": "Opponent",
    "difficulty": "Difficulty",
    "quote": "“{line}”",
    "startMatch": "Start game",
    "newMatch": "New game",
    "replaceMatch": "Starting over replaces your current free game. Your tower progress is saved.",
    "startOver": "Start over",
    "back": "Back",
    "returnTower": "Return to tower",
    "summit": "Tower conquered!",
    "summitMessage": "The little Chihuahua made it to the top of the tower.",
    "unlockedFloor": "The next floor is open — {hall}.",
    "climb": "Climb to floor {floor}",
    "towerMap": "Tower map",
    "rematch": "Rematch",
    "viewBoard": "View board",
    "chooseOpponent": "Choose opponent",
    "firstMove": "Make the first move as White.",
    "moveNumber": "No.",
    "notationKing": "King",
    "notationQueen": "Queen",
    "notationRook": "Rook",
    "notationBishop": "Bishop",
    "notationKnight": "Knight",
    "notationCapture": "Capture",
    "notationCheck": "Check",
    "notationMate": "Checkmate",
    "notationCastle": "Castling",
    "chessLessons": "Chess lessons",
    "courseProgress": "{done} of {total} completed · Two puzzles per lesson. Your game is saved.",
    "lesson": "Lesson {number}",
    "lessonSolved": "Completed",
    "puzzleNumber": "Puzzle {number} of {total}",
    "lessonComplete": "Lesson complete",
    "allSolved": "You solved every puzzle. Chip is ready to climb!",
    "lessonsDone": "{done} of {total} lessons completed.",
    "allLessons": "All lessons",
    "confirmResign": "Resign?",
    "resignDetails": "Resigning ends this game in defeat. Unlocked floors and completed lessons are saved.",
    "keepPlaying": "Keep playing",
    "vsFriend": "Play a friend",
    "friendChoice": "Two players on one device",
    "friendIntro": "Take turns on this device. After each move, the board turns to face the player whose move it is.",
    "friendHints": "Hints for a new game",
    "friendHintsOn": "With hints ({count} each)",
    "friendHintsOff": "Without hints",
    "friendHintCount": "{action} · {count} of your {total} hints left",
    "tavernName": "The Copper Oak",
    "tavernKeeper": "Rowan, the innkeeper",
    "rowan": "Rowan",
    "rowanWelcome": "Pull up a chair. You take White. I’ll pour the cider.",
    "rowanThinking": "Rowan is thinking…",
    "rowanInCheck": "Rowan is in check",
    "rowanWin": "Good game. Another round?",
    "rowanLoss": "Well played! You’ve earned a refill.",
    "tavernProps": "On the tavern table",
    "tavernMug": "Spiced cider",
    "tavernBell": "Service bell",
    "tavernMugSwirl": "Cider swirls in the mug and sends up a curl of steam.",
    "tavernWelcome": "Pull up a chair. The cider’s warm and this table’s yours till the fire goes out.",
    "tavernBellReply": "A refill? A rematch? I’m happy to see to either.",
    "tavernBellStory": "My gran won this bell at chess. The fellow who lost it still stops by for cider.",
    "tavernBellToast": "To good company and knights that stay where you left them.",
    "replaceFriendMatch": "Starting over replaces your current game with a friend. Your tower progress is saved.",
    "boardBlack": "Chessboard, Black at the bottom",
    "playerNumber": "Player {number}",
    "whiteToMove": "White to move",
    "blackToMove": "Black to move",
    "whiteInCheck": "Check! White to move",
    "blackInCheck": "Check! Black to move",
    "whiteWins": "White wins!",
    "blackWins": "Black wins!",
    "friendMate": "Checkmate. The king has no escape.",
    "whiteResigned": "White resigned.",
    "blackResigned": "Black resigned.",
    "whiteResignDetails": "White resigns, and Black wins the game.",
    "blackResignDetails": "Black resigns, and White wins the game.",
    "choosePiece": "Select one of your pieces to see its moves.",
    "friendHintMate": "Look for checkmate in one move. Make sure the other king has no escape square and no way to stop the check.",
    "friendHintCapture": "Look for a chance to capture a {piece}. Check for a possible recapture.",
    "friendHintDevelop": "Develop a minor piece off the back rank. See which squares it will attack.",
    "friendHintGeneral": "Look at the squares your opponent controls before choosing where to move."
  },
  "names": {
    "p": "Pawn",
    "n": "Knight",
    "b": "Bishop",
    "r": "Rook",
    "q": "Queen",
    "k": "King"
  },
  "levels": [
    "Easy",
    "Medium",
    "Hard"
  ],
  "rivals": [
    {
      "name": "Grimm the Raven",
      "hall": "Hall of Feathers",
      "intro": [
        "Hello, pup. Can you reach the pieces?",
        "I’ve studied all your openings. Both of them.",
        "See this tower? You look even smaller from the top."
      ],
      "defeat": "Caw… Very well. The stairs are behind me."
    },
    {
      "name": "Ragnar the Werewolf",
      "hall": "Moonlit Hall",
      "intro": [
        "Sit, cousin. We won’t need our fangs here.",
        "Got a nose for victory? Mine’s for mistakes.",
        "I’ve checkmated whole wolf packs. And you’re all alone."
      ],
      "defeat": "You’ve got a good bite, little one. Go on up."
    },
    {
      "name": "The Bone King",
      "hall": "Throne Room",
      "intro": [
        "Pull up a throne, little one. Let’s begin.",
        "Few visitors make it this far. Fewer still leave.",
        "I ruled for centuries before your first yip. Play."
      ],
      "defeat": "The crown is yours, Chip. I bow my antlers."
    }
  ],
  "lines": [
    {
      "quiet": [
        "Your move. Take your time.",
        "Interesting… What about this?",
        "Pawns can be heroes, too.",
        "You’re braver than you look.",
        "Cozy in here, isn’t it?"
      ],
      "take": [
        "One piece down. Keep your eyes open!",
        "Oops. I’ll have that one."
      ],
      "loss": [
        "What a leap! I missed that.",
        "Nicely taken."
      ],
      "check": [
        "Check! Move your king or defend him."
      ],
      "win": "Shall we try again? I can wait."
    },
    {
      "quiet": [
        "Where’s the plan, pup? All I see are paws.",
        "Do you always take this long?",
        "I caught the scent of that move yesterday.",
        "Bold. Almost sensible.",
        "I hope you know what you’re doing."
      ],
      "take": [
        "Thanks for the gift, pup.",
        "You’re terrible at hiding your toys."
      ],
      "loss": [
        "That was bait. Obviously.",
        "Fine. One point for the ears."
      ],
      "check": [
        "Check. Quit shivering. You’re shaking the board."
      ],
      "win": "Your little walk ends here, pup."
    },
    {
      "quiet": [
        "I’ve calculated the whole game. You may sit and admire it.",
        "Your best move is to bow.",
        "What crime earns a pup the rank of general?",
        "Take your time. Eternity is mine.",
        "I’d explain my plan, but your tail seems to have your attention."
      ],
      "take": [
        "Your pieces pass to a worthier ruler.",
        "My collection grows. How generous of you."
      ],
      "loss": [
        "Accept my mercy with gratitude.",
        "Give a pup a bone and it thinks it’s a wolf."
      ],
      "check": [
        "Check. Time for your king to kneel."
      ],
      "win": "Even in defeat, you can take pride in one thing. You played against me."
    }
  ],
  "lessons": [
    {
      "title": "First steps",
      "puzzles": [
        [
          "You play White. Select the pawn on d2, then select d4. From its starting square, a pawn can move two squares forward.",
          "From now on, this pawn can advance only one square at a time."
        ],
        [
          "A pawn moves straight ahead and captures one square diagonally forward. Capture the black pawn on e5.",
          "The white pawn took the black pawn’s place. That’s a capture."
        ]
      ]
    },
    {
      "title": "Straight ahead",
      "puzzles": [
        [
          "A rook moves straight across any number of empty squares. Go up the a-file and capture the knight.",
          "The rook traveled six squares along the file in one move."
        ],
        [
          "Now move left. Use the rook to capture the pawn on b3.",
          "A rook also moves along a rank until it meets a piece."
        ]
      ]
    },
    {
      "title": "Along the diagonal",
      "puzzles": [
        [
          "A bishop moves diagonally and always stays on squares of the same color. Capture the pawn on g5.",
          "A bishop cannot jump over another piece."
        ],
        [
          "Pin the pawn on d7. Move the bishop to b5 so the pawn shields the king from the bishop’s attack.",
          "The pawn is pinned. Moving it forward would expose its own king to check."
        ]
      ]
    },
    {
      "title": "The knight’s leap",
      "puzzles": [
        [
          "A knight moves in an L shape. Jump two squares forward and one left from g1. The pawns won’t get in the way.",
          "The knight is the only piece that can jump over other pieces."
        ],
        [
          "Turn the L another way. Capture the rook on f5.",
          "Two squares right and one forward. A knight lands on a different-colored square every time it moves."
        ]
      ]
    },
    {
      "title": "Power of the queen",
      "puzzles": [
        [
          "The queen combines the moves of a rook and a bishop. First, go straight and capture the rook on d7.",
          "A queen can cross the whole board in one move."
        ],
        [
          "Now use a diagonal. Move the queen from b2 to capture the black knight.",
          "Even the queen cannot jump over a piece in its path."
        ]
      ]
    },
    {
      "title": "King in check",
      "puzzles": [
        [
          "The rook gives check along the e-file. The king moves one square at a time. Step diagonally left to d2.",
          "You must answer check immediately. A king cannot move onto an attacked square."
        ],
        [
          "A pawn is attacking your king. It has no protection. Capture it with your king.",
          "The threat is gone. Only the two kings remain, so the game is drawn."
        ]
      ]
    },
    {
      "title": "Castling",
      "puzzles": [
        [
          "Castling helps keep your king safe. With neither piece moved and the path clear, move the king two squares toward the rook, to g1.",
          "The rook moved beside the king. You cannot castle out of, through, or into check."
        ],
        [
          "Queenside castling goes left. Check the path and move the king to c1.",
          "The king still moves two squares. The rook moves to d1."
        ]
      ]
    },
    {
      "title": "Pawn tricks",
      "puzzles": [
        [
          "When a pawn reaches the far rank, it promotes to another piece. Move to d8 and choose a queen.",
          "You can choose a queen, rook, bishop, or knight, even if all your pieces are still on the board."
        ],
        [
          "Black just played e7–e5. Capture that pawn en passant as though it stopped on e6.",
          "You can capture en passant only immediately after the neighboring pawn advances two squares."
        ]
      ]
    },
    {
      "title": "The opening",
      "puzzles": [
        [
          "At the start of the game, try to claim the center. Advance the pawn in front of your king two squares to e4.",
          "The pawn attacks d5 and f5 and opens lines for the bishop and queen."
        ],
        [
          "Black replied with e5. Develop the knight from g1 so that it attacks the pawn on e5.",
          "On f3, the knight attacks the center and clears a square for castling."
        ]
      ]
    },
    {
      "title": "The fork",
      "puzzles": [
        [
          "A knight can give check and attack a rook at the same time. Find a square that attacks both e8 and a8.",
          "That’s a fork. The king has to move, leaving the rook for the knight to capture."
        ],
        [
          "Now make a pawn fork. Attack the bishop on c6 and knight on e6 with a single move.",
          "A pawn captures on either forward diagonal. One little piece just created two threats."
        ]
      ]
    },
    {
      "title": "Mate in one",
      "puzzles": [
        [
          "Checkmate is a check with no escape. Move your queen next to the black king, where your own king protects her, and give mate.",
          "Black has no way out of check. You win!"
        ],
        [
          "The black king is trapped behind its own pawns. Use your rook to give mate in one move.",
          "That’s a back-rank mate. Time to climb the tower!"
        ]
      ]
    }
  ]
};
