import React from 'react';

interface PresenceDotProps {
  isOnline: boolean;
  /** Size in pixels (default: 10). */
  size?: number;
  className?: string;
}

/**
 * Green/grey dot indicating live online status.
 * Used across post cards, headers, DMs, and friend lists.
 */
const PresenceDot: React.FC<PresenceDotProps> = ({
  isOnline,
  size = 10,
  className = '',
}) => (
  <span
    className={`inline-block rounded-full shrink-0 ${className}`}
    style={{
      width: size,
      height: size,
      backgroundColor: isOnline ? '#22c55e' : '#9ca3af',
      boxShadow: isOnline ? '0 0 6px rgba(34,197,94,0.6)' : 'none',
      transition: 'background-color 0.3s ease, box-shadow 0.3s ease',
    }}
    aria-label={isOnline ? 'Online' : 'Offline'}
    title={isOnline ? 'Online now' : 'Offline'}
  />
);

export default PresenceDot;
