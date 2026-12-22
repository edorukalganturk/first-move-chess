import { useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../ui/Language';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { Chess } from 'chess.js';
import type { Piece, PieceSymbol, Square } from 'chess.js';
import { ChessPiece } from './ChessPiece';

export interface ChessBoardProps {
  fen: string;
  onMove?: (from: Square, to: Square) => void;
  interactive?: boolean;
  lastMove?: { from: Square; to: Square } | null;
  hintSquare?: Square | null;
  flipped?: boolean;
  compact?: boolean;
  renderPiece?: (piece: Piece) => ReactNode;
}

const pieceNames: Record<PieceSymbol, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

export function ChessBoard({
  fen,
  onMove,
  interactive = false,
  lastMove = null,
  hintSquare = null,
  flipped = false,
  compact = false,
  renderPiece = (piece) => <ChessPiece type={piece.type} color={piece.color} />,
}: ChessBoardProps) {
  const chess = useMemo(() => new Chess(fen), [fen]);
  const [selected, setSelected] = useState<Square | null>(null);
  const { language, t } = useLanguage();
  const board = useRef<HTMLDivElement>(null);
  const gesture = useRef<{
    id: number;
    from: Square;
    x: number;
    y: number;
    moving: boolean;
  } | null>(null);
  const suppressClick = useRef(false);
  const [drag, setDrag] = useState<{
    from: Square;
    x: number;
    y: number;
    size: number;
    over: Square | null;
  } | null>(null);
  const files = flipped ? 'hgfedcba' : 'abcdefgh';
  const ranks = flipped ? '12345678' : '87654321';
  const legalMoves = useMemo(
    () => (selected ? chess.moves({ square: selected, verbose: true }) : []),
    [chess, selected],
  );
  const destinations = new Set(legalMoves.map((move) => move.to));

  useEffect(() => {
    setSelected(null);
    gesture.current = null;
    setDrag(null);
  }, [fen, interactive, flipped]);

  function point(event: ReactPointerEvent) {
    const rect = board.current!.getBoundingClientRect();
    const x = event.clientX - rect.left,
      y = event.clientY - rect.top;
    const over =
      x >= 0 && y >= 0 && x < rect.width && y < rect.height
        ? (`${files[Math.floor(x / (rect.width / 8))]}${ranks[Math.floor(y / (rect.height / 8))]}` as Square)
        : null;
    const toLayout = board.current!.offsetWidth / rect.width;
    return { x: x * toLayout, y: y * toLayout, size: (rect.width / 8) * toLayout, over };
  }

  function beginDrag(event: ReactPointerEvent<HTMLButtonElement>, from: Square) {
    suppressClick.current = false;
    if (
      !interactive ||
      !event.isPrimary ||
      event.button !== 0 ||
      chess.get(from)?.color !== chess.turn()
    )
      return;
    gesture.current = {
      id: event.pointerId,
      from,
      x: event.clientX,
      y: event.clientY,
      moving: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: ReactPointerEvent<HTMLButtonElement>) {
    const current = gesture.current;
    if (!current || current.id !== event.pointerId) return;
    if (!current.moving && Math.hypot(event.clientX - current.x, event.clientY - current.y) < 6)
      return;
    current.moving = true;
    setSelected(current.from);
    setDrag({ from: current.from, ...point(event) });
  }

  function endDrag(event: ReactPointerEvent<HTMLButtonElement>, cancelled = false) {
    const current = gesture.current;
    if (!current || current.id !== event.pointerId) return;
    gesture.current = null;
    setDrag(null);
    if (current.moving) {
      suppressClick.current = true;
      setSelected(null);
      const { over } = point(event);
      if (!cancelled && interactive && over && over !== current.from) onMove?.(current.from, over);
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
  }

  function selectSquare(square: Square) {
    if (!interactive) return;
    const piece = chess.get(square);
    if (square === selected) {
      setSelected(null);
      return;
    }
    if (piece?.color === chess.turn()) {
      setSelected(square);
      return;
    }
    if (selected) {
      // Report attempted moves too: the lesson can respond with a helpful hint.
      onMove?.(selected, square);
      if (destinations.has(square)) setSelected(null);
    }
  }

  return (
    <div className={`board-wrap${compact ? ' compact' : ''}`}>
      <div
        className="chessboard"
        ref={board}
        aria-label={`${t('Chessboard.')} ${t('{side} to move', { side: t(chess.turn() === 'w' ? 'White' : 'Black') })}.`}
      >
        {[...ranks].flatMap((rank, row) =>
          [...files].map((file, column) => {
            const square = `${file}${rank}` as Square;
            const piece = chess.get(square);
            const isLegal = destinations.has(square);
            const squareColor =
              (file.charCodeAt(0) - 97 + Number(rank)) % 2 === 0 ? 'light' : 'dark';
            const description = piece
              ? language === 'en'
                ? `${piece.color === 'w' ? 'white' : 'black'} ${pieceNames[piece.type]}`
                : `${t(pieceNames[piece.type])} · ${t(piece.color === 'w' ? 'White' : 'Black')}`
              : t('empty');
            const className = [
              'square',
              squareColor,
              selected === square && 'selected',
              (lastMove?.from === square || lastMove?.to === square) && 'last-move',
              hintSquare === square && 'hinted',
              drag?.from === square && 'drag-source',
              drag?.over === square && 'drag-over',
              interactive && piece?.color === chess.turn() && 'draggable-piece',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <button
                key={square}
                type="button"
                className={className}
                data-square={square}
                aria-label={`${square} ${description}`}
                aria-pressed={selected === square}
                disabled={!interactive}
                onPointerDown={(event) => beginDrag(event, square)}
                onPointerMove={moveDrag}
                onPointerUp={(event) => endDrag(event)}
                onPointerCancel={(event) => endDrag(event, true)}
                onLostPointerCapture={() => {
                  gesture.current = null;
                  setDrag(null);
                }}
                onDragStart={(event) => event.preventDefault()}
                onClick={() => {
                  if (suppressClick.current) {
                    suppressClick.current = false;
                    return;
                  }
                  selectSquare(square);
                }}
              >
                {!compact && column === 0 && (
                  <span className="coordinate rank" aria-hidden="true">
                    {rank}
                  </span>
                )}
                {!compact && row === 7 && (
                  <span className="coordinate file" aria-hidden="true">
                    {file}
                  </span>
                )}
                {piece && renderPiece(piece)}
                {isLegal && (
                  <span className={piece ? 'legal-capture' : 'legal-dot'} aria-hidden="true" />
                )}
              </button>
            );
          }),
        )}
      </div>
      {drag && chess.get(drag.from) && (
        <div
          className="dragged-piece"
          aria-hidden="true"
          style={{ left: drag.x, top: drag.y, width: drag.size, height: drag.size }}
        >
          {renderPiece(chess.get(drag.from)!)}
        </div>
      )}
    </div>
  );
}
