"use client";

const SIZES: [string, string, string][] = [
  ["13 – 14", "约 15", "纤细 · 女生小手"],
  ["14 – 15", "约 16", "偏细 · 女生"],
  ["15 – 16", "约 17", "标准 · 多数女生"],
  ["16 – 17", "约 18", "偏大女生 · 男生小手"],
  ["17 – 18", "约 19", "标准 · 男生"],
  ["18 – 20", "约 21", "大手 · 男生偏大"],
];

export function WristGuide({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-mask" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 380 }}>
        <h2>如 何 测 量 手 围</h2>
        <div className="sub">WRIST SIZE GUIDE</div>

        <svg viewBox="0 0 300 120" className="wrist-illus" aria-hidden>
          <ellipse cx="150" cy="60" rx="58" ry="44" fill="none" stroke="#c9bfa8" strokeWidth="14" />
          <ellipse cx="150" cy="60" rx="58" ry="44" fill="none" stroke="#44584a" strokeWidth="2.5" strokeDasharray="5 5" />
          <path d="M150 14 L150 6 M205 60 L214 60 M150 106 L150 114 M92 60 L84 60" stroke="#9a8f7d" strokeWidth="2" />
          <text x="150" y="64" textAnchor="middle" fontSize="13" fill="#6f685a" style={{ fontFamily: "inherit" }}>
            绕腕骨下方一圈
          </text>
        </svg>

        <div className="guide-steps">
          <div className="guide-step">
            <b>软尺法</b>：软尺贴着皮肤、绕手腕骨头下方最细处一圈，读数即手围。
          </div>
          <div className="guide-step">
            <b>纸条法</b>：用纸条绕一圈做记号，摊平后用直尺量记号之间的长度。
          </div>
        </div>

        <table className="size-table">
          <thead>
            <tr>
              <th>手围 (cm)</th>
              <th>建议成品周长</th>
              <th>适合</th>
            </tr>
          </thead>
          <tbody>
            {SIZES.map(([w, c, who]) => (
              <tr key={w}>
                <td>{w}</td>
                <td>{c} cm</td>
                <td>{who}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className="guide-tip">
          💡 水晶弹力线建议比手围多留约 1cm 松量（系统已自动计算）；编绳款可抽拉调节，链条款带延长链。
        </p>

        <div className="sheet-actions">
          <button className="btn primary" style={{ flex: 1 }} onClick={onClose}>
            知道了
          </button>
        </div>
      </div>
    </div>
  );
}
