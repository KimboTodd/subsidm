import { memo, type FC } from 'react'
import ReactMarkdown, { type Options } from 'react-markdown'

interface MemoizedReactMarkdownProps extends Options {
  className?: string
}

const MarkdownRenderer: FC<MemoizedReactMarkdownProps> = ({
  className,
  ...props
}) => (
    <div className={className}>
      <ReactMarkdown {...props} />
    </div>
  )

MarkdownRenderer.displayName = 'MemoizedReactMarkdown'

export const MemoizedReactMarkdown: FC<MemoizedReactMarkdownProps> = memo(
  MarkdownRenderer,
  (prevProps, nextProps) =>
    prevProps.children === nextProps.children &&
    prevProps.className === nextProps.className
)
