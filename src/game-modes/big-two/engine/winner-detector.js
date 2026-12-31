/**
 * BIG TWO CLUB — Winner Detector (winner-detector.js)
 * First player to empty all 13 cards wins immediately.
 */

export class WinnerDetector {
  detect(handManager, playersBySeat) {
    const counts = handManager.getPublicCardCounts();
    let winnerSeat = null;

    for (const [seatKey, count] of Object.entries(counts)) {
      if (count === 0) {
        winnerSeat = Number(seatKey);
        break;
      }
    }

    if (winnerSeat === null) {
      return { hasWinner: false, winnerSeat: null, winner: null, standings: [] };
    }

    const standings = Object.entries(counts)
      .map(([seatKey, remainingCards]) => {
        const seat = Number(seatKey);
        const player = playersBySeat[seat] || {};
        return {
          seatNumber: seat,
          playerName: player.playerName || `Seat ${seat}`,
          isAI: Boolean(player.isAI),
          remainingCards,
        };
      })
      .sort((a, b) => a.remainingCards - b.remainingCards || a.seatNumber - b.seatNumber);

    return {
      hasWinner: true,
      winnerSeat,
      winner: standings[0],
      standings,
    };
  }
}
