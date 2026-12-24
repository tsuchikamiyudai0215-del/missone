// ① ユーザアイコン(ステップ1)
//
// 使い方: <UserIcon user={currentUser} />
// サイズを変えたいとき(送金宛先一覧など): <UserIcon user={user} size="sm" />

import { useState } from 'react';
import './UserIcon.css';

export default function UserIcon({ user, size = 'md' }) {
  const [failedSrc, setFailedSrc] = useState(null);

  const name = user?.name?.trim() || '';
  const initial = name ? name.charAt(0) : '?';
  const showImage = Boolean(user?.icon) && failedSrc !== user.icon;
  const className = size === 'md' ? 'user-icon' : `user-icon user-icon-${size}`;

  return (
    <span className={className}>
      {showImage ? (
        <img
          className="user-icon-image"
          src={user.icon}
          alt={`${name || 'ユーザー'}のアイコン`}
          onError={() => setFailedSrc(user.icon)}
        />
      ) : (
        <span
          className="user-icon-initial"
          role="img"
          aria-label={`${name || 'ユーザー'}のアイコン`}
        >
          {initial}
        </span>
      )}
    </span>
  );
}

