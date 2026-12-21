import { Link } from 'react-router-dom'
import { Tag } from 'lucide-react'
import './UnlabeledNotice.css'

// "N print books need a shelf label", linking to Label Review. Hidden at zero.
export default function UnlabeledNotice({ count, showLink = null, className = '' }) {
  if (!count) return null
  return <p className={`unlabeled-notice ${className}`.trim()} role="status">
    <Tag size={16} aria-hidden="true" />
    <span><strong>{count} print book{count === 1 ? '' : 's'}</strong> need{count === 1 ? 's' : ''} a shelf label.</span>
    <Link to="/shelf/labels/review">Label {count === 1 ? 'it' : 'them'} →</Link>
    {showLink && <Link to={showLink}>Show {count === 1 ? 'it' : 'them'}</Link>}
  </p>
}
