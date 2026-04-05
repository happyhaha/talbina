interface ActivityCardProps {
  name: string
  icon: string
  onClick: () => void
}

export function ActivityCard({ name, icon, onClick }: ActivityCardProps) {
  return (
    <button className="activity-card" onClick={onClick}>
      <span className="activity-card__icon">{icon}</span>
      <span className="activity-card__name">{name}</span>
    </button>
  )
}
