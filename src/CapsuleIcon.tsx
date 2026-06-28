type CapsuleIconProps = {
  variant?: 'mini' | 'full'
  className?: string
}

/**
 * 扭蛋机里的胶囊/蛋形，纯内联 SVG。
 * - mini：球罩里漂浮的小蛋，整体绘制，无裂开需求。
 * - full：出蛋口的大蛋，分上下两半（.capsule-shell-top / .capsule-shell-bottom），
 *   cracking 阶段由 CSS 分别驱动两半弹飞/下沉。
 */
export function CapsuleIcon({ variant = 'full', className }: CapsuleIconProps) {
  if (variant === 'mini') {
    return (
      <svg viewBox="0 0 64 80" className={className} aria-hidden="true">
        <path
          d="M32 2C18 2 6 22 6 42c0 20 12 34 26 34s26-14 26-34C58 22 46 2 32 2z"
          fill="#14b8a6"
          opacity="0.85"
        />
        <path d="M32 2C24 2 16 14 12 28c8-6 32-6 40 0C48 14 40 2 32 2z" fill="#ffffff" opacity="0.45" />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      {/* 上半壳（暖色透明感） */}
      <g className="capsule-shell-top">
        <path
          d="M60 6C36 6 14 30 14 56h92C106 30 84 6 60 6z"
          fill="#fef3c7"
          stroke="#f97316"
          strokeWidth="2"
        />
        <path d="M60 6C46 6 30 20 22 38c14-8 62-8 76 0C90 20 74 6 60 6z" fill="#ffffff" opacity="0.5" />
      </g>
      {/* 下半壳（实色 teal） */}
      <g className="capsule-shell-bottom">
        <path d="M14 56c0 26 22 46 46 46s46-20 46-46H14z" fill="#0f766e" stroke="#0f766e" strokeWidth="2" />
      </g>
    </svg>
  )
}

export default CapsuleIcon
