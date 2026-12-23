import { useEffect, useState } from 'react'
import { Icon } from '@/presentation/components/icon'

interface BookCoverProps {
  src: string | null
  alt: string
  className?: string
  placeholderClassName?: string
  iconClassName?: string
  filledIcon?: boolean
}

export function BookCover({
  src,
  alt,
  className = 'w-10 h-14 object-cover rounded-md shrink-0',
  placeholderClassName = 'w-10 h-14 bg-primary-container/20 rounded-md flex items-center justify-center shrink-0',
  iconClassName = 'text-primary/60 text-xl',
  filledIcon = false,
}: BookCoverProps) {
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [src])

  if (!src || failed) {
    return (
      <div className={placeholderClassName}>
        <Icon name="book" className={iconClassName} filled={filledIcon} />
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => setFailed(true)}
    />
  )
}
