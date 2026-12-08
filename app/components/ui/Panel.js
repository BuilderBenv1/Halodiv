// Chamfered panel wrapper. Keep focusable elements away from the two cut
// corners, since clip-path clips focus rings.
export default function Panel({ as: Tag = 'div', className = '', bodyClassName = '', small = false, accent = false, children, ...rest }) {
  return (
    <Tag className={`panel ${small ? 'panel-sm' : ''} ${accent ? 'panel-accent' : ''} ${className}`} {...rest}>
      <div className={`panel-body ${bodyClassName}`}>{children}</div>
    </Tag>
  )
}
