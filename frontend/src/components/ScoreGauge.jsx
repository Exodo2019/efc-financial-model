import { scoreToColor, scoreToLabel } from '../utils/format'

export default function ScoreGauge({ score = 0 }) {
  const { label, color, bg } = scoreToLabel(score)
  const radius = 80
  const stroke = 12
  const cx = 100
  const cy = 100
  const circumference = Math.PI * radius // half circle
  const progress = (score / 100) * circumference
  const mainColor = scoreToColor(score)

  return (
    <div className="flex flex-col items-center">
      <div className="relative">
        <svg width="200" height="120" viewBox="0 0 200 120">
          {/* Background arc */}
          <path
            d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
            fill="none"
            stroke="#1E3A5F"
            strokeWidth={stroke}
            strokeLinecap="round"
          />
          {/* Progress arc */}
          <path
            d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
            fill="none"
            stroke={mainColor}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${progress} ${circumference}`}
            style={{ transition: 'stroke-dasharray 1s ease' }}
          />
          {/* Score text */}
          <text x={cx} y={cy - 8} textAnchor="middle" fill="white" fontSize="36" fontWeight="700">
            {score}
          </text>
          <text x={cx} y={cy + 10} textAnchor="middle" fill="#9ca3af" fontSize="11">
            /100
          </text>
        </svg>
      </div>
      <div className={`gs-badge ${bg} ${color} mt-1 text-sm px-3 py-1`}>{label}</div>
      <div className="text-gray-400 text-xs mt-1">Goldman Sachs Financial Health Score</div>
    </div>
  )
}
