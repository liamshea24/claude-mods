// Runs the bot off the main thread so the page never freezes while it thinks.
import { botMove } from './chess.js';
self.onmessage = e => {
  const { id, fen, level } = e.data;
  let out = null;
  try { out = botMove(fen, level); } catch (err) { out = { error: String(err) }; }
  self.postMessage({ id, ...out });
};
