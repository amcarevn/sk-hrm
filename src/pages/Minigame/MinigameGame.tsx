import React from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { MINIGAME_HOME, findMinigame } from '../../components/Minigame/games';

/** /dashboard/minigame/:slug → trang của game tương ứng; slug lạ → về trang Minigame. */
const MinigameGame: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const game = findMinigame(slug);
  if (!game) return <Navigate to={MINIGAME_HOME} replace />;
  const { Page } = game;
  return <Page key={game.slug} game={game} />;
};

export default MinigameGame;
