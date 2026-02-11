import { ActionFormData } from "@minecraft/server-ui";
import { world } from "@minecraft/server";
import { ChessBoard } from "../ChessBoard";
const chessToolName = "chess:chess_tool";
export class ChessTool {
    constructor() {
        this.chessBoard = new ChessBoard();
        world.afterEvents.itemUse.subscribe((args) => {
            world.sendMessage("item use on event: " + args.itemStack.typeId);
            if (args.itemStack.typeId === chessToolName) {
                this.OnItemUseAfterEvent(args);
            }
        });
    }
    OnItemUseAfterEvent(args) {
        const blockHit = args.source.getBlockFromViewDirection({ maxDistance: 10 });
        if (blockHit && blockHit.block) {
            this.openMenu(args.source, blockHit.block);
        }
    }
    openMenu(player, block) {
        const form = new ActionFormData().title("Chess Creator").body("Would you like to play multiplayer or vs AI?");
        form.button("Multiplayer");
        form.button("AI - Easy");
        form.show(player).then((response) => {
            const responseSelection = response.selection;
            if (responseSelection === undefined) {
                return;
            }
            const withAI = responseSelection == 1;
            this.chessBoard.setupBoard(withAI, block);
        });
    }
}

//# sourceMappingURL=../../../_chessDebug/items/ChessTool.js.map
