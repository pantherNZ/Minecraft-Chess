import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import type { Block, Player, ItemUseAfterEvent } from "@minecraft/server";
import { world } from "@minecraft/server";
import { ChessBoard } from "../ChessBoard";

export class ChessTool {
  chessBoard: ChessBoard;
  activeGame: boolean = false;
  boardScale: number = 1.0;
  aiDifficulty: number = 1.0;
  aiStartTeam: number = 1.0;
  toolMaxUseDistance: number = 20;

  constructor() {
    this.chessBoard = new ChessBoard();
    this.chessBoard.globalCleanup();

    world.afterEvents.itemUse.subscribe((args) => {
      if (args.itemStack.typeId === "chess:chess_tool") {
        this.OnItemUseAfterEvent(args);
      }
    });
  }

  OnItemUseAfterEvent(args: ItemUseAfterEvent) {
    const blockHit = args.source.getBlockFromViewDirection({ maxDistance: this.toolMaxUseDistance });

    if (!this.activeGame) {
      if (blockHit && blockHit.block) {
        this.openMenu(args.source as Player, blockHit.block);
      }
    }

    if (this.activeGame) {
      const piecesHit = args.source.getEntitiesFromViewDirection({ maxDistance: this.toolMaxUseDistance });
      for (const piece of piecesHit) {
        if (piece.entity.matches({ type: "chess:chesspiece" })) {
          this.activeGame = this.chessBoard.selectPiece(piece.entity);
          return;
        } else if (piece.entity.matches({ type: "chess:tilehighlight" })) {
          this.activeGame = this.chessBoard.selectMoveFromHighlight(piece.entity);
          return;
        }
      }

      if ((blockHit && blockHit.block) || this.activeGame) {
        this.openMenu(args.source as Player, blockHit?.block);
      }
    }
  }

  openMenu(player: Player, block: Block | undefined) {
    const form = new ActionFormData().title("Chess Creator");

    if (block) {
      form.button("New Game");
    }

    if (this.activeGame) {
      form.button("Resign");
      form.button("Clear Game");
    }

    form.button("Settings");

    form.show(player).then((response) => {
      var responseSelection = response.selection;
      if (responseSelection === undefined) {
        return;
      }

      if (!block) {
        responseSelection++;
      }

      if (!this.activeGame && responseSelection >= 1) {
        responseSelection += 2;
      }

      switch (responseSelection) {
        case 0:
          this.openPlayMenu(player, block!);
          break;
        case 1:
          this.chessBoard.resign(player);
          this.activeGame = false;
          break;
        case 2:
          this.chessBoard.globalCleanup();
          this.chessBoard = new ChessBoard();
          this.activeGame = false;
          break;
        case 3:
          this.openSettingsMenu(player, block);
          break;
      }
    });
  }

  openPlayMenu(player: Player, block: Block) {
    const form = new ActionFormData().title("Chess Creator").body("Would you like to play multiplayer or vs AI?");
    form.button("Multiplayer");
    form.button("AI");

    form.show(player).then((response) => {
      if (response && response.selection) {
        //const withAI = responseSelection == 1;
        try {
          this.chessBoard.setupBoard(block, this.boardScale);
          this.activeGame = true;
        } catch (error) {
          player.sendMessage("Board setup failed: " + error);
        }
      }
    });
  }

  openSettingsMenu(player: Player, block: Block | undefined) {
    const modalForm = new ModalFormData().title("Chess Creator Settings");

    modalForm.slider("Scale", 1, 10, 0.2, this.boardScale);
    modalForm.slider("AI Difficulty ELO", 100, 800, 100, this.aiDifficulty);
    modalForm.dropdown("AI Team", ["Black", "White", "Random"], this.aiStartTeam);

    modalForm
      .show(player)
      .then((formResponse) => {
        if (formResponse && formResponse.formValues) {
          this.boardScale = (formResponse.formValues as number[])[0];
          this.aiDifficulty = (formResponse.formValues as number[])[1];
          this.aiStartTeam = (formResponse.formValues as number[])[2];
          this.openMenu(player, block);

          if (this.activeGame) {
            this.chessBoard.modifyScale(this.boardScale);
          }
        }
      })
      .catch((error: Error) => {
        player.sendMessage("Failed to show settings: " + error);
        return -1;
      });
  }
}
