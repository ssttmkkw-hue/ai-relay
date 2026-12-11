export default function Avatar({ member, size = 40 }) {
  return (
    <div
      className="avatar"
      style={{ width: size, height: size, background: member.color, fontSize: size * 0.45 }}
      aria-hidden="true"
    >
      {member.glyph}
    </div>
  )
}
