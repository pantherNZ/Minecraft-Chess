import type { Block, Entity, Player, Vector3 } from "@minecraft/server";
import { TicksPerSecond, Vector, system, world } from "@minecraft/server";

enum ChessPieceType {
  EMPTY,
  PAWN,
  BISHOP,
  KNIGHT,
  ROOK,
  QUEEN,
  KING,
}

interface BoardPos {
  x: number;
  y: number;
}

interface MoveType {
  from: BoardPos;
  to: BoardPos;
}

export class ChessBoard {
  pieceLookup: string[] = ["INVALID", "pawn", "bishop", "knight", "rook", "queen", "king"];

  boardLayoutWhite: number[][] = [
    [4, 3, 2, 5, 6, 2, 3, 4],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0],
  ];

  boardLayoutBlack: number[][] = [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [4, 3, 2, 6, 5, 2, 3, 4],
  ];

  boardData: number[][] = new Array(8).fill(0).map(() => new Array(8).fill(0));
  pieces: (Entity | undefined)[][] = new Array(8).fill(undefined).map(() => new Array(8).fill(undefined));
  board: Entity | undefined = undefined;
  highlightedMoves: Map<Entity, MoveType> = new Map();
  whiteTurn: boolean = true;
  gameOver: boolean = false;
  inCheck: boolean = false;
  withAI: boolean = false;
  boardScale: number = 1.0;
  overworld = world.getDimension("overworld");
  kingLocations: BoardPos[] = new Array(2);

  constructor() {}

  globalCleanup() {
    const chessEntities = ["chess:chessboard", "chess:chesspiece", "chess:tilehighlight"];
    for (const entityType of chessEntities) {
      for (const entity of world.getDimension("overworld").getEntities({ type: entityType })) {
        entity.remove();
      }
    }
  }

  getBoardPos(piecePos: BoardPos): Vector3 {
    const offset = { x: this.boardScale * piecePos.x, y: 0, z: this.boardScale * piecePos.y };
    return Vector.add(this.board!.location, offset);
  }

  setupBoard(block: Block, scale: number) {
    this.boardScale = scale;
    this.board = this.overworld.spawnEntity("chess:chessboard", block.above()!.location);
    this.board.getComponent("minecraft:scale")!.value = scale;

    for (var x = 0; x < 8; ++x) {
      for (var y = 0; y < 8; ++y) {
        // Spawn white piece
        if (this.boardLayoutWhite[y][x] !== 0) {
          this.pieces[x][y] = this.overworld.spawnEntity("chess:chesspiece", this.getBoardPos({ x: x, y: y }));
          this.pieces[x][y]!.triggerEvent("chesspiecewhite");
          this.pieces[x][y]!.setRotation({ x: 0, y: 90 });
          this.boardData[x][y] = this.boardLayoutWhite[y][x] | 8;

          if (this.boardLayoutWhite[y][x] == ChessPieceType.KING) {
            this.kingLocations[1] = { x: x, y: y };
          }
        }

        // Spawn black piece
        if (this.boardLayoutBlack[y][x] !== 0) {
          this.pieces[x][y] = this.overworld.spawnEntity("chess:chesspiece", this.getBoardPos({ x: x, y: y }));
          this.boardData[x][y] = this.boardLayoutBlack[y][x];
          this.pieces[x][y]!.setRotation({ x: 0, y: -90 });

          if (this.boardLayoutBlack[y][x] == ChessPieceType.KING) {
            this.kingLocations[0] = { x: x, y: y };
          }
        }

        // Call event to set the correct geometry (0 is empty, 1 is pawn which is default, > 1 uses string mapping)
        const pieceIndex = Math.max(this.boardLayoutBlack[y][x], this.boardLayoutWhite[y][x]);
        if (pieceIndex > 1) {
          this.pieces[x][y]!.triggerEvent(this.pieceLookup[pieceIndex]);
        }

        if (pieceIndex > 0) {
          this.pieces[x][y]!.getComponent("minecraft:scale")!.value = scale;
        }
      }
    }
  }

  modifyScale(scale: number) {
    this.boardScale = scale;

    if (this.board) {
      this.board!.getComponent("minecraft:scale")!.value = scale;
    }

    for (var x = 0; x < 8; ++x) {
      for (var y = 0; y < 8; ++y) {
        if (this.pieces[x][y]) {
          this.pieces[x][y]!.getComponent("minecraft:scale")!.value = scale;
          this.pieces[x][y]!.teleport(this.getBoardPos({ x: x, y: y }));
        }
      }
    }

    for (const [entity, move] of this.highlightedMoves) {
      entity.getComponent("minecraft:scale")!.value = scale;
      entity.teleport(this.getBoardPos(move.to));
    }
  }

  resign(player: Player) {}

  // Returns true if game is still active, false means game over
  selectPiece(piece: Entity) {
    // Find piece type from data
    for (var x = 0; x < 8; ++x) {
      for (var y = 0; y < 8; ++y) {
        if (piece === this.pieces[x][y]) {
          const piecePos = { x: x, y: y };
          // Not our turn (we might be attacking though)
          if ((this.getTeam(piecePos) == 1) !== this.whiteTurn) {
            for (const [_, move] of this.highlightedMoves) {
              if (move.to.x === piecePos.x && move.to.y === piecePos.y) {
                return this.selectMove(move);
              }
            }
            break;
          }

          this.showPossibleMoves(this.boardData[x][y], { x: x, y: y });
          break;
        }
      }
    }

    return true;
  }

  // Returns true if game is still active, false means game over
  selectMoveFromHighlight(moveHighlight: Entity) {
    for (const [entity, move] of this.highlightedMoves) {
      if (entity === moveHighlight) {
        return this.selectMove(move);
      }
    }
    return true;
  }

  // Returns true if game is still active, false means game over
  selectMove(move: MoveType) {
    // If an attack, remove the taken piece
    this.pieces[move.to.x][move.to.y]?.remove();

    // Move piece
    this.pieces[move.from.x][move.from.y]!.teleport(this.getBoardPos(move.to));

    // Swap pieces
    this.pieces[move.to.x][move.to.y] = this.pieces[move.from.x][move.from.y];
    this.pieces[move.from.x][move.from.y] = undefined;

    // Swap data
    this.boardData[move.to.x][move.to.y] = this.boardData[move.from.x][move.from.y];
    this.boardData[move.from.x][move.from.y] = 0;

    // Calculate if this move has resulted in a check
    this.inCheck = this.processKingCheck(!this.whiteTurn, move);

    for (const player of this.overworld.getPlayers()) {
      player.onScreenDisplay.setTitle(`${this.whiteTurn ? "Black" : "White"}'s turn`, {
        fadeInDuration: 0.5,
        fadeOutDuration: 3.0,
        stayDuration: 2 * TicksPerSecond,
        subtitle: this.inCheck ? "Check!" : undefined,
      });
    }

    this.whiteTurn = !this.whiteTurn;
    this.removeHighlights();
    return true;
  }

  // Returns true if the King is in check due to a move being performed
  processKingCheck(kingTeamWhite: boolean, move: MoveType): boolean {
    // Check if this move directly put the enemy king in check
    this.showPossibleMoves(this.boardData[move.to.x][move.to.y], move.to);
    for (const newMove of this.highlightedMoves.values()) {
      if (newMove.to === this.kingLocations[kingTeamWhite ? 1 : 0]) {
        return true;
      }
    }

    // OR check any new 'discovered' moves have now put the king in check
    for (const newMove of this.getAllPossibleMoves(!kingTeamWhite).values()) {
      if (newMove.to === this.kingLocations[kingTeamWhite ? 1 : 0]) {
        return true;
      }
    }

    return false;
  }

  // Handle highlighting possible moves ----
  removeHighlights() {
    for (const [highlight, pos] of this.highlightedMoves) {
      highlight.remove();
    }
    this.highlightedMoves.clear();
  }

  showPossibleMoves(pieceData: number, piecePos: BoardPos) {
    this.removeHighlights();

    var moves = new Array();
    this.getPossibleMoves(pieceData, piecePos, moves);

    moves.forEach((move) => {
      this.createHighlight("chess:tilehighlight", move);
    });
  }

  createHighlight(type: string, move: MoveType) {
    const newHighlight = this.overworld.spawnEntity(type, this.getBoardPos(move.to));
    newHighlight.getComponent("minecraft:scale")!.value = this.boardScale;
    this.highlightedMoves.set(newHighlight, move);
  }
  // Highlighting code end ------

  getAllPossibleMoves(whiteTurn: boolean): MoveType[] {
    var moves: MoveType[] = new Array();

    for (var x = 0; x < 8; ++x) {
      for (var y = 0; y < 8; ++y) {
        const pos: BoardPos = { x: x, y: y };
        if (!this.isEmptyTile(pos) && this.getTeam(pos) === (whiteTurn ? 1 : 0)) {
          this.getPossibleMoves(this.boardData[pos.x][pos.y], pos, moves);
        }
      }
    }

    return moves;
  }

  getPossibleMoves(pieceData: number, piecePos: BoardPos, moves: MoveType[]) {
    // Moves based on piece type
    const pieceType = pieceData & ~8;
    switch (pieceType as ChessPieceType) {
      case ChessPieceType.EMPTY:
        break;
      case ChessPieceType.PAWN:
        this.pawnMoves(piecePos, moves);
        break;
      case ChessPieceType.BISHOP:
        this.diagonalMoves(piecePos, moves);
        break;
      case ChessPieceType.KNIGHT:
        this.knightMoves(piecePos, moves);
        break;
      case ChessPieceType.ROOK:
        this.horizontalMoves(piecePos, moves);
        break;
      case ChessPieceType.QUEEN:
        this.horizontalMoves(piecePos, moves);
        this.diagonalMoves(piecePos, moves);
        break;
      case ChessPieceType.KING:
        this.horizontalMoves(piecePos, moves, 1);
        this.diagonalMoves(piecePos, moves, 1);
        break;
    }
  }

  // -1 = empty, 0 = black, 1 = white
  getTeam(pos: BoardPos) {
    const x = pos.x;
    const y = pos.y;
    if (x < 0 || y < 0 || x >= 8 || y >= 8) {
      return -1;
    }
    if (this.boardData[x][y] == 0) {
      return -1;
    }
    const pieceTeam = (this.boardData[x][y] & 8) != 0;
    return pieceTeam ? 1 : 0;
  }

  isEmptyTile(pos: BoardPos) {
    const x = pos.x;
    const y = pos.y;
    if (x < 0 || y < 0 || x >= 8 || y >= 8) {
      return false;
    }
    return this.boardData[x][y] == 0;
  }

  pawnMoves(piecePos: BoardPos, moves: MoveType[]) {
    const team = this.getTeam(piecePos);
    const yOffset = team ? 1 : -1;
    // Diagonal attacks
    if (this.getTeam({ x: piecePos.x - 1, y: piecePos.y + yOffset }) == 1 - team) {
      moves.push({ from: piecePos, to: { x: piecePos.x - 1, y: piecePos.y + yOffset } });
    }
    if (this.getTeam({ x: piecePos.x + 1, y: piecePos.y + yOffset }) == 1 - team) {
      moves.push({ from: piecePos, to: { x: piecePos.x + 1, y: piecePos.y + yOffset } });
    }
    // Forward move
    if (this.isEmptyTile({ x: piecePos.x, y: piecePos.y + yOffset })) {
      moves.push({ from: piecePos, to: { x: piecePos.x, y: piecePos.y + yOffset } });
    }
    // Starting 2 step move
    if (piecePos.y === (team == 0 ? 6 : 1) && this.isEmptyTile({ x: piecePos.x, y: piecePos.y + yOffset * 2 })) {
      moves.push({ from: piecePos, to: { x: piecePos.x, y: piecePos.y + yOffset * 2 } });
    }
  }

  knightMoves(piecePos: BoardPos, moves: MoveType[]) {
    const team = this.getTeam(piecePos);
    for (var i = -1; i <= 1; i += 2) {
      this.offsetMove(piecePos, 0, undefined, team, { x: piecePos.x + i, y: piecePos.y + 2 }, moves);
      this.offsetMove(piecePos, 1, undefined, team, { x: piecePos.x + i, y: piecePos.y - 2 }, moves);
      this.offsetMove(piecePos, 2, undefined, team, { x: piecePos.x + 2, y: piecePos.y + i }, moves);
      this.offsetMove(piecePos, 3, undefined, team, { x: piecePos.x - 2, y: piecePos.y + i }, moves);
    }
  }

  horizontalMoves(piecePos: BoardPos, moves: MoveType[], maxDist: number = 8) {
    const team = this.getTeam(piecePos);
    const directions = [true, true, true, true];
    for (var i = 1; i < maxDist; ++i) {
      this.offsetMove(piecePos, 0, directions, team, { x: piecePos.x + i, y: piecePos.y }, moves);
      this.offsetMove(piecePos, 1, directions, team, { x: piecePos.x - i, y: piecePos.y }, moves);
      this.offsetMove(piecePos, 2, directions, team, { x: piecePos.x, y: piecePos.y + i }, moves);
      this.offsetMove(piecePos, 3, directions, team, { x: piecePos.x, y: piecePos.y - 1 }, moves);
    }
  }

  diagonalMoves(piecePos: BoardPos, moves: MoveType[], maxDist: number = 8) {
    const team = this.getTeam(piecePos);
    const directions = [true, true, true, true];
    for (var i = 1; i < maxDist; ++i) {
      this.offsetMove(piecePos, 0, directions, team, { x: piecePos.x + i, y: piecePos.y + i }, moves);
      this.offsetMove(piecePos, 1, directions, team, { x: piecePos.x + i, y: piecePos.y - i }, moves);
      this.offsetMove(piecePos, 2, directions, team, { x: piecePos.x - i, y: piecePos.y + i }, moves);
      this.offsetMove(piecePos, 3, directions, team, { x: piecePos.x - i, y: piecePos.y - i }, moves);
    }
  }

  offsetMove(
    originPos: BoardPos,
    direction: number,
    directions: boolean[] | undefined,
    team: number,
    piecePos: BoardPos,
    moves: MoveType[]
  ) {
    if (directions && directions[direction] === false) {
      return;
    }

    const targetTeam = this.getTeam(piecePos);
    // Empty tile, valid move
    if (this.isEmptyTile(piecePos)) {
      moves.push({ from: originPos, to: piecePos });
    }
    // Team piece
    else if (targetTeam == team) {
      if (directions) {
        directions[direction] = false;
      }
    }
    // Enemy piece
    else if (targetTeam == 1 - team) {
      moves.push({ from: originPos, to: piecePos });
      if (directions) {
        directions[direction] = false;
      }
    }
  }
}
