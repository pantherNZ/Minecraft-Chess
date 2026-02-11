import { Vector, world } from "@minecraft/server";
export class ChessBoard {
    constructor() {
        // 0 = EMPTY
        // 1 = PAWN
        // 2 = BISHOP
        // 3 = KNIGHT
        // 4 = ROOK
        // 5 = QUEEN
        // 6 = KING
        this.pieceLookup = [
            "INVALID",
            "chess:pawn",
            "chess:bishop",
            "chess:knight",
            "chess:rook",
            "chess:queen",
            "chess:king",
        ];
        this.boardLayoutWhite = [
            [4, 3, 2, 5, 6, 2, 3, 4],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0],
        ];
        this.boardLayoutBlack = [
            [0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0],
            [1, 1, 1, 1, 1, 1, 1, 1],
            [4, 3, 2, 6, 5, 2, 3, 4],
        ];
        this.board = new Array(8).fill(0).map(() => new Array(8).fill(0));
    }
    setupBoard(withAI, block) {
        const overworld = world.getDimension("overworld");
        const boardSize = 1;
        for (var x = 0; x < 8; ++x) {
            for (var y = 0; y < 8; ++y) {
                const offset = { x: boardSize * x, y: 0, z: boardSize * y };
                if (this.boardLayoutWhite[x][y] !== 0) {
                    const entity = overworld.spawnEntity("chess:pawn", Vector.add(block.above()?.location, offset));
                    world.sendMessage("result: " + (entity === undefined));
                    this.board[x][y] = this.boardLayoutWhite[x][y];
                }
                if (this.boardLayoutBlack[x][y] !== 0) {
                    overworld.spawnEntity("chess:pawn", Vector.add(block.above()?.location, offset));
                    this.board[x][y] = this.boardLayoutBlack[x][y] | 8;
                }
            }
        }
    }
}

//# sourceMappingURL=../../_chessDebug/ChessBoard.js.map
