import React from 'react';
import { FaHeart } from 'react-icons/fa';

/**
 * LikeButton component displays a heart icon with the current like count.
 * Clicking the button invokes the provided onLike callback.
 */
const LikeButton = ({ likes = 0, onLike }) => {
  const handleClick = () => {
    if (onLike) onLike();
  };

  return (
    <button
      onClick={handleClick}
      className="flex items-center space-x-1 text-red-600 hover:text-red-800 transition-colors"
      style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}
    >
      <FaHeart size={20} />
      <span className="font-medium">{likes}</span>
    </button>
  );
};

export default LikeButton;
